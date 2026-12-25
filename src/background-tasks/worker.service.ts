import { Inject, Injectable, Optional, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { Prisma } from '@prisma/client';
import { MeaningGenerationWorker } from '../meaning-generation/meaning-generation.worker';
import { PhotoJobsService } from '../lexical-senses/photo-jobs.service';
import { CloudTasksPublisher } from './cloud-tasks-publisher';
import { taskSettings } from './task-settings';
import { enqueueTask, TaskExecution, TaskOutboxPublisher } from './task-outbox';
import { CloudExerciseBatchService } from './exercise-batch.service';
import { exerciseValidationRevision } from '../exercise-catalog/validation-revision';
import { parseJson } from '../shared/json';
import { ExerciseGenerationWorker } from '../exercise-generation/exercise-generation.worker';
import { EXERCISE_INPUT, type ExerciseInputPort } from '../exercise-generation-input/exercise-input.port';
import { VerificationJobService } from '../verification/verification-job.service';
import { hasUnverifiedExercises } from '../exercise-catalog/verification-eligibility';
import { STUDY_AVAILABILITY, type StudyAvailabilityPort } from '../study/study-availability.port';
import { randomUUID } from 'node:crypto';


@Injectable()
export class BackgroundTaskWorker {
  private readonly delivery: TaskOutboxPublisher;
  private readonly execution: TaskExecution;
  constructor(@Inject(PrismaService) private readonly db: PrismaService,
    @Inject(MeaningGenerationWorker) private readonly meanings: MeaningGenerationWorker,
    @Inject(PhotoJobsService) private readonly photos: PhotoJobsService,
    @Inject(CloudExerciseBatchService) private readonly exerciseBatches: CloudExerciseBatchService,
    @Inject(ExerciseGenerationWorker) private readonly exercises: ExerciseGenerationWorker,
    @Inject(EXERCISE_INPUT) private readonly input: ExerciseInputPort,
    @Inject(VerificationJobService) private readonly verifications: VerificationJobService,
    @Optional() @Inject(STUDY_AVAILABILITY) private readonly availability?: StudyAvailabilityPort) {
    this.delivery = new TaskOutboxPublisher(db, new CloudTasksPublisher(taskSettings()));
    this.execution = new TaskExecution(db);
  }
  private async scheduleVerificationWhenIdle(tx: Prisma.TransactionClient, currentId: string): Promise<void> {
    const [exercises, batches, scans, active] = await Promise.all([
      tx.exerciseGenerationJob.count({ where: { status: { in: ['queued', 'running', 'waiting'] } } }),
      tx.backgroundExerciseBatch.count({ where: { status: { in: ['queued', 'running', 'waiting'] } } }),
      tx.taskOutbox.count({ where: { id: { not: currentId }, kind: 'exercise-scan', status: { in: ['pending', 'publishing', 'published', 'processing', 'completing'] } } }),
      tx.verificationJob.count({ where: { status: { in: ['queued', 'running', 'stopping'] } } }),
    ]);
    if (exercises || batches || scans || active) return;
    const last = await tx.verificationJob.findFirst({ orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], select: { createdAt: true, status: true } });
    const unverified = await hasUnverifiedExercises(tx, last && ['failed', 'stopped'].includes(last.status) ? last.createdAt : undefined);
    if (!unverified) return;
    const job = await tx.verificationJob.create({ data: { status: 'queued', origin: 'automatic' } });
    await enqueueTask(tx, 'verification', job.id, `step-${job.id}`);
  }

  async execute(id: string): Promise<void> {
    const entry = await this.db.taskOutbox.findUnique({ where: { id } });
    if (!entry || entry.status === 'completed' || entry.status === 'abandoned') return;
    if (!['meaning', 'photo', 'exercise', 'exercise-batch', 'exercise-scan', 'verification'].includes(entry.kind)) throw new ServiceUnavailableException('Nieobsługiwany rodzaj zadania.');
    const token = await this.execution.claim(id, 540_000);
    if (!token) {
      if (entry.availableAt.getTime() > Date.now()) throw new ServiceUnavailableException('Zadanie nie jest jeszcze gotowe.');
      return;
    }
    if (entry.kind === 'meaning') await this.meanings.runNextJob(entry.jobId);
    else if (entry.kind === 'photo') await this.photos.runNext(entry.jobId);
    else if (entry.kind === 'exercise') await this.exercises.runNext(entry.jobId);
    else if (entry.kind === 'exercise-batch') await this.exerciseBatches.run(entry.jobId);
    else if (entry.kind === 'verification') await this.verifications.run(entry.jobId);
    let scanCandidates: Array<{ id: string; error: string | null }> = [];
    const scanWindow = Number(/^scan-(\d+)$/.exec(entry.stage)?.[1] || Math.floor(Date.now() / (30 * 60_000)));
    const manualStart = /^manual-(\d+)$/.exec(entry.stage);
    const scanStartedAt = new Date(manualStart ? Number(manualStart[1]) : scanWindow * 30 * 60_000);
    if (entry.kind === 'exercise-scan') {
      const [batches, jobs] = await Promise.all([
        this.db.backgroundExerciseBatch.findMany({ where: { OR: [{ status: { in: ['queued', 'running', 'waiting'] } }, { status: { in: ['failed', 'partial'] }, createdAt: { gte: scanStartedAt } }] }, select: { lexicalSenseIdsJson: true } }),
        this.db.exerciseGenerationJob.findMany({ where: { status: { in: ['queued', 'running'] } }, select: { lexicalSenseIdsJson: true } }),
      ]);
      const excluded = [...new Set([...batches, ...jobs].flatMap(row => parseJson<string[]>(row.lexicalSenseIdsJson, [])))];
      const senses = await this.db.lexicalSense.findMany({ where: { id: { notIn: excluded }, clozeExercises: { none: { usage: { is: null }, OR: [{ validationRevision: { not: -exerciseValidationRevision } }, { validationRevision: null }] } } }, select: { id: true }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], take: 100 });
      for (const sense of senses) {
        try { await this.input.prepare([sense.id]); scanCandidates.push({ id: sense.id, error: null }); }
        catch { scanCandidates.push({ id: sense.id, error: 'Nieprawidłowe dane znaczenia.' }); }
      }
    }
    for (let attempt = 0; ; attempt++) {
      try {
        await this.execution.complete(id, token, async tx => {
      if (entry.kind === 'verification') return;
      if (entry.kind === 'exercise-scan') {
        const [batches, jobs] = await Promise.all([
          tx.backgroundExerciseBatch.findMany({ where: { OR: [{ status: { in: ['queued', 'running', 'waiting'] } }, { status: { in: ['failed', 'partial'] }, createdAt: { gte: scanStartedAt } }] }, select: { lexicalSenseIdsJson: true } }),
          tx.exerciseGenerationJob.findMany({ where: { status: { in: ['queued', 'running'] } }, select: { lexicalSenseIdsJson: true } }),
        ]);
        const excluded = [...new Set([...batches, ...jobs].flatMap(row => parseJson<string[]>(row.lexicalSenseIdsJson, [])))];
        const senses = await tx.lexicalSense.findMany({ where: { id: { in: scanCandidates.map(item => item.id), notIn: excluded }, clozeExercises: { none: { usage: { is: null }, OR: [{ validationRevision: { not: -exerciseValidationRevision } }, { validationRevision: null }] } } }, select: { id: true }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
        const eligible = new Set(senses.map(sense => sense.id));
        const invalid = scanCandidates.filter(item => eligible.has(item.id) && item.error);
        for (const item of invalid) await tx.backgroundExerciseBatch.create({ data: { lexicalSenseIdsJson: JSON.stringify([item.id]), total: 1, status: 'failed', failuresJson: JSON.stringify({ [item.id]: item.error }) } });
        const valid = scanCandidates.filter(item => eligible.has(item.id) && !item.error);
        for (let i = 0; i < valid.length; i += 10) {
          const ids = valid.slice(i, i + 10).map(sense => sense.id);
          const batch = await tx.backgroundExerciseBatch.create({ data: { lexicalSenseIdsJson: JSON.stringify(ids), total: ids.length, status: 'queued' } });
          await enqueueTask(tx, 'exercise-batch', batch.id, 'run');
        }
        if (scanCandidates.length === 100) await enqueueTask(tx, 'exercise-scan', `continuation:${entry.id}`, entry.stage);
        await this.scheduleVerificationWhenIdle(tx, id);
        return;
      }
      const job = entry.kind === 'meaning'
        ? await tx.lexicalSenseGenerationJob.findUnique({ where: { id: entry.jobId }, select: { status: true, leaseUntil: true, leaseToken: true, createdAt: true } })
        : entry.kind === 'photo'
          ? await tx.photoRecognitionJob.findUnique({ where: { id: entry.jobId }, select: { status: true, leaseUntil: true, leaseToken: true, createdAt: true } })
          : entry.kind === 'exercise'
            ? await tx.exerciseGenerationJob.findUnique({ where: { id: entry.jobId }, select: { status: true, leaseUntil: true, leaseToken: true, createdAt: true } })
            : await tx.backgroundExerciseBatch.findUnique({ where: { id: entry.jobId }, select: { status: true, leaseUntil: true, leaseToken: true, createdAt: true } });
      if (!job || !['queued', 'running', 'waiting'].includes(job.status)) {
        if (entry.kind === 'exercise' || entry.kind === 'exercise-batch') await this.scheduleVerificationWhenIdle(tx, id);
        return;
      }
      // Meaning jobs also use leaseUntil to delay polling, without an owner token.
      const activeLease = job.status === 'running' && !!job.leaseUntil && job.leaseUntil.getTime() > Date.now() && (entry.kind !== 'meaning' || !!job.leaseToken);
      const firstAttempt = await tx.taskOutbox.findFirst({ where: { kind: entry.kind, jobId: entry.jobId, stage: entry.stage }, orderBy: { generation: 'asc' }, select: { createdAt: true } });
      if (!activeLease && !(entry.kind === 'exercise-batch' && job.status === 'queued') && (entry.generation >= 90 || Date.now() - (firstAttempt?.createdAt.getTime() ?? entry.createdAt.getTime()) >= 30 * 60_000)) {
        if (entry.kind === 'meaning') await tx.lexicalSenseGenerationJob.updateMany({ where: { id: entry.jobId, status: { in: ['queued', 'running'] }, OR: [{ leaseToken: null }, { leaseUntil: { lte: new Date() } }] }, data: { status: 'failed', errorCode: 'retry_exhausted', errorMessage: 'Generowanie trwało ponad 30 minut. Możesz ponowić zadanie.', leaseToken: null, leaseUntil: null, completedAt: new Date() } });
        else if (entry.kind === 'photo') await tx.photoRecognitionJob.updateMany({ where: { id: entry.jobId, status: { in: ['queued', 'running'] } }, data: { status: 'failed', errorMessage: 'Nie udało się przetworzyć zdjęcia.', leaseToken: null, leaseUntil: null, completedAt: new Date() } });
        else if (entry.kind === 'exercise') {
          const current = await tx.exerciseGenerationJob.findUnique({ where: { id: entry.jobId }, select: { assignmentId: true } });
          await tx.exerciseGenerationJob.updateMany({ where: { id: entry.jobId, status: { in: ['queued', 'running'] } }, data: { status: 'failed', failuresJson: JSON.stringify({ generation: 'Nie udało się zakończyć generowania.' }), leaseToken: null, leaseUntil: null } });
          if (current?.assignmentId) await tx.clozeAssignment.updateMany({ where: { id: current.assignmentId, status: 'preparing' }, data: { status: 'failed' } });
        } else await tx.backgroundExerciseBatch.updateMany({ where: { id: entry.jobId, status: { in: ['queued', 'running', 'waiting'] } }, data: { status: 'failed', failuresJson: JSON.stringify({ generation: 'Nie udało się zakończyć generowania.' }), leaseToken: null, leaseUntil: null } });
        if (entry.kind === 'exercise' || entry.kind === 'exercise-batch') await this.scheduleVerificationWhenIdle(tx, id);
        return;
      }
      const interval = Math.min(120_000, 15_000 * 2 ** Math.min(entry.generation, 3));
      const next = new Date(Math.max(Date.now() + interval, job.leaseUntil?.getTime() ?? 0));
      const queuedBatch = entry.kind === 'exercise-batch' && job.status === 'queued';
      await enqueueTask(tx, entry.kind as 'meaning' | 'photo' | 'exercise' | 'exercise-batch', entry.jobId, queuedBatch ? `queue-${randomUUID()}` : entry.stage, queuedBatch ? 0 : entry.generation + 1, next);
        });
        break;
      } catch (error) {
        if (attempt < 3 && error instanceof Prisma.PrismaClientKnownRequestError && ['P2034', 'P2002'].includes(error.code)) continue;
        throw error;
      }
    }
    await this.delivery.publishDue();
  }
  async reconcile(): Promise<void> {
    const now = new Date();
    try { await this.availability?.ensureDailyPlan(now); }
    catch { console.error('[Daily plan] Nie udało się przygotować dziennej paczki.'); }
    await this.verifications.recoverInterrupted();
    if (process.env.FILIPPO_DISABLE_BACKGROUND_GENERATION !== '1') {
      const generation = Math.floor(now.getTime() / (30 * 60_000));
      const stage = `scan-${generation}`;
      await this.db.taskOutbox.upsert({ where: { kind_jobId_stage_generation: { kind: 'exercise-scan', jobId: 'global', stage, generation } }, create: { kind: 'exercise-scan', jobId: 'global', stage, generation }, update: {} });
    }
    await this.db.photoRecognitionJob.updateMany({ where: { status: 'starting', createdAt: { lt: new Date(now.getTime() - 120_000) } }, data: { status: 'failed', errorMessage: 'Nie udało się przetworzyć zdjęcia.', completedAt: now } });
    const stale = await this.db.taskOutbox.findMany({ where: { kind: { in: ['meaning', 'photo', 'exercise', 'exercise-batch', 'exercise-scan', 'verification'] }, OR: [
      { status: 'processing', leaseUntil: { lt: now } },
      { status: 'published', availableAt: { lt: new Date(now.getTime() - 10 * 60_000) } },
      { status: 'pending', availableAt: { lte: now }, createdAt: { lt: new Date(now.getTime() - 30 * 60_000) } },
      { status: 'publishing', leaseUntil: { lt: now }, createdAt: { lt: new Date(now.getTime() - 30 * 60_000) } },
    ] }, take: 100 });
    for (const row of stale) await this.db.$transaction(async tx => {
      const abandoned = await tx.taskOutbox.updateMany({ where: { id: row.id, status: row.status, updatedAt: row.updatedAt }, data: { status: 'abandoned', leaseToken: null, leaseUntil: null } });
      if (abandoned.count) {
        if (row.kind === 'exercise-scan') await enqueueTask(tx, 'exercise-scan', `recovery:${row.id}`, row.stage);
        else {
          const other = await tx.taskOutbox.count({ where: { kind: row.kind, jobId: row.jobId, status: { in: ['pending', 'publishing', 'published', 'processing', 'completing'] } } });
          if (other) return;
          const job = row.kind === 'meaning' ? await tx.lexicalSenseGenerationJob.findUnique({ where: { id: row.jobId }, select: { createdAt: true, leaseUntil: true } })
            : row.kind === 'photo' ? await tx.photoRecognitionJob.findUnique({ where: { id: row.jobId }, select: { createdAt: true, leaseUntil: true } })
            : row.kind === 'exercise' ? await tx.exerciseGenerationJob.findUnique({ where: { id: row.jobId }, select: { createdAt: true, leaseUntil: true } })
            : row.kind === 'exercise-batch' ? await tx.backgroundExerciseBatch.findUnique({ where: { id: row.jobId }, select: { createdAt: true, leaseUntil: true } })
            : await tx.verificationJob.findUnique({ where: { id: row.jobId }, select: { createdAt: true, leaseUntil: true } });
          if (!job) return;
          const firstAttempt = await tx.taskOutbox.findFirst({ where: { kind: row.kind, jobId: row.jobId, stage: row.stage }, orderBy: { generation: 'asc' }, select: { createdAt: true } });
          const expired = row.generation >= 90 || now.getTime() - (firstAttempt?.createdAt.getTime() ?? row.createdAt.getTime()) >= 30 * 60_000;
          if (expired && (!job.leaseUntil || job.leaseUntil <= now)) {
            if (row.kind === 'meaning') await tx.lexicalSenseGenerationJob.updateMany({ where: { id: row.jobId, status: { in: ['queued', 'running'] }, OR: [{ leaseUntil: null }, { leaseUntil: { lte: now } }] }, data: { status: 'failed', errorCode: 'delivery_failed', errorMessage: 'Nie udało się uruchomić zadania.', leaseToken: null, leaseUntil: null, completedAt: now } });
            else if (row.kind === 'photo') await tx.photoRecognitionJob.updateMany({ where: { id: row.jobId, status: { in: ['queued', 'running'] }, OR: [{ leaseUntil: null }, { leaseUntil: { lte: now } }] }, data: { status: 'failed', errorMessage: 'Nie udało się przetworzyć zdjęcia.', leaseToken: null, leaseUntil: null, completedAt: now } });
            else if (row.kind === 'exercise') {
              const current = await tx.exerciseGenerationJob.findUnique({ where: { id: row.jobId }, select: { assignmentId: true } });
              const failed = await tx.exerciseGenerationJob.updateMany({ where: { id: row.jobId, status: { in: ['queued', 'running'] }, OR: [{ leaseUntil: null }, { leaseUntil: { lte: now } }] }, data: { status: 'failed', failuresJson: JSON.stringify({ generation: 'Nie udało się uruchomić zadania.' }), leaseToken: null, leaseUntil: null } });
              if (failed.count && current?.assignmentId) await tx.clozeAssignment.updateMany({ where: { id: current.assignmentId, status: 'preparing' }, data: { status: 'failed' } });
            } else if (row.kind === 'exercise-batch') await tx.backgroundExerciseBatch.updateMany({ where: { id: row.jobId, status: { in: ['queued', 'running', 'waiting'] }, OR: [{ leaseUntil: null }, { leaseUntil: { lte: now } }] }, data: { status: 'failed', failuresJson: JSON.stringify({ generation: 'Nie udało się uruchomić zadania.' }), leaseToken: null, leaseUntil: null } });
            else await tx.verificationJob.updateMany({ where: { id: row.jobId, status: 'queued' }, data: { status: 'failed', error: 'Nie udało się uruchomić weryfikacji.', completedAt: now } });
            return;
          }
          await enqueueTask(tx, row.kind as 'meaning' | 'photo' | 'exercise' | 'exercise-batch' | 'verification', row.jobId, row.stage, row.generation + 1, new Date(Math.max(now.getTime(), job.leaseUntil?.getTime() ?? 0)));
        }
      }
    });
    const [meanings, photos, exercises, batches, verifications] = await Promise.all([
      this.db.lexicalSenseGenerationJob.findMany({ where: { status: { in: ['queued', 'running'] } }, select: { id: true, leaseUntil: true }, take: 100 }),
      this.db.photoRecognitionJob.findMany({ where: { status: { in: ['queued', 'running'] } }, select: { id: true, leaseUntil: true }, take: 100 }),
      this.db.exerciseGenerationJob.findMany({ where: { status: { in: ['queued', 'running'] }, assignmentId: { not: null } }, select: { id: true, leaseUntil: true }, take: 100 }),
      this.db.backgroundExerciseBatch.findMany({ where: { status: { in: ['queued', 'running', 'waiting'] } }, select: { id: true, leaseUntil: true }, take: 100 }),
      this.db.verificationJob.findMany({ where: { status: 'queued' }, select: { id: true, leaseUntil: true }, take: 100 }),
    ]);
    const candidates = [
      ...meanings.map(job => ({ ...job, kind: 'meaning' as const })),
      ...photos.map(job => ({ ...job, kind: 'photo' as const })),
      ...exercises.map(job => ({ ...job, kind: 'exercise' as const })),
      ...batches.map(job => ({ ...job, kind: 'exercise-batch' as const })),
      ...verifications.map(job => ({ ...job, kind: 'verification' as const })),
    ];
    if (candidates.length) {
      const active = await this.db.taskOutbox.findMany({ where: { jobId: { in: candidates.map(job => job.id) }, status: { in: ['pending', 'publishing', 'published', 'processing', 'completing'] } }, select: { kind: true, jobId: true } });
      const present = new Set(active.map(row => `${row.kind}\0${row.jobId}`));
      const stage = `recover-${Math.floor(now.getTime() / (5 * 60_000))}`;
      for (const job of candidates) if (!present.has(`${job.kind}\0${job.id}`)) await this.db.taskOutbox.upsert({
        where: { kind_jobId_stage_generation: { kind: job.kind, jobId: job.id, stage, generation: 0 } },
        create: { kind: job.kind, jobId: job.id, stage, availableAt: new Date(Math.max(now.getTime(), job.leaseUntil?.getTime() ?? 0)) }, update: {},
      });
    }
    await this.delivery.publishDue();
  }
}
