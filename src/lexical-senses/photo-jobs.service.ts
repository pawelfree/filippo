import { Injectable, Inject } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import { normalize } from '../meaning-catalog/meaning-identity';
import { PhotoRecognitionService, PhotoResponseRetryable } from './photo-recognition.service';
import { enqueueTask } from '../background-tasks/task-outbox';
import { publishPending } from '../background-tasks/publish-pending';

@Injectable()
export class PhotoJobsService  {
  private working = false;
  constructor(@Inject(PrismaService) private readonly db: PrismaService, @Inject(PhotoRecognitionService) private readonly photos: PhotoRecognitionService) {}
  async create(body: { image?: unknown; fileName?: unknown }) {
    const fileName = typeof body.fileName === 'string' ? body.fileName.trim().slice(0, 200) : '';
    const job = await this.db.photoRecognitionJob.create({ data: { fileName: fileName || 'Zdjęcie', status: 'starting' }, select: { id: true } });
    try {
      const responseId = await this.photos.start({ image: body?.image });
      const saved = await this.db.$transaction(async (tx) => {
        const updated = await tx.photoRecognitionJob.updateMany({ where: { id: job.id, status: 'starting' }, data: { responseId, status: 'queued' } });
        if (updated.count) await enqueueTask(tx, 'photo', job.id, 'poll');
        return updated;
      });
      if (!saved.count) return { id: job.id, status: 'failed' };
      await publishPending(this.db);
      return { id: job.id, status: 'queued' };
    } catch {
      await this.db.photoRecognitionJob.updateMany({ where: { id: job.id, status: 'starting' }, data: { status: 'failed', errorMessage: 'Nie udało się przetworzyć zdjęcia.', completedAt: new Date() } });
      return { id: job.id, status: 'failed' };
    }
  }
  async list() {
    const jobs = await this.db.photoRecognitionJob.findMany({ orderBy: { createdAt: 'desc' }, take: 100, select: { id: true, fileName: true, status: true, resultJson: true, errorMessage: true, createdAt: true, completedAt: true } });
    return jobs.map(({ resultJson, ...job }) => ({ ...job, result: resultJson ? JSON.parse(resultJson) : null }));
  }
  async runNext(id?: string) {
    if (this.working) return;
    this.working = true;
    try {
      const now = new Date();
      await this.db.photoRecognitionJob.updateMany({ where: { status: 'starting', createdAt: { lt: new Date(now.getTime() - 120_000) } }, data: { status: 'failed', errorMessage: 'Nie udało się przetworzyć zdjęcia.', completedAt: now } });
      const eligible = { OR: [{ status: 'queued', OR: [{ leaseUntil: null }, { leaseUntil: { lt: now } }] }, { status: 'running', leaseUntil: { lt: now } }] };
      const candidate = await this.db.photoRecognitionJob.findFirst({ where: { ...eligible, ...(id ? { id } : {}) }, orderBy: { createdAt: 'asc' } });
      if (!candidate) return;
      const token = randomUUID();
      const claim = await this.db.photoRecognitionJob.updateMany({ where: { id: candidate.id, ...eligible }, data: { status: 'running', leaseToken: token, leaseUntil: new Date(Date.now() + 10 * 60_000) } });
      if (!claim.count) return;
      try {
        if (!candidate.responseId) throw new Error('Nie udało się przetworzyć zdjęcia.');
        const items = await this.photos.poll(candidate.responseId);
        if (!items) {
          await this.db.photoRecognitionJob.updateMany({ where: { id: candidate.id, status: 'running', leaseToken: token, leaseUntil: { gt: new Date() } }, data: { status: 'queued', leaseToken: null, leaseUntil: null } });
          return;
        }
        const italian = items.filter((item) => item.text.trim() && item.language === 'it').map((item) => item.text.trim());
        const warning = items.some((item) => item.text.trim() && item.language !== 'it') ? 'Nie udało się rozpoznać włoskich odpowiedników części pozycji.' : '';
        const words = [...new Map(italian.map((word) => [normalize(word), word])).values()];
        await this.finish(candidate.id, token, words, items, warning);
      } catch (error) {
        if (error instanceof PhotoResponseRetryable) {
          await this.db.photoRecognitionJob.updateMany({ where: { id: candidate.id, status: 'running', leaseToken: token, leaseUntil: { gt: new Date() } }, data: { status: 'queued', leaseToken: null, leaseUntil: new Date(Date.now() + (error.retryAfterMs ?? 20_000)) } });
          return;
        }
        await this.db.photoRecognitionJob.updateMany({ where: { id: candidate.id, status: 'running', leaseToken: token, leaseUntil: { gt: new Date() } }, data: { status: 'failed', errorMessage: 'Nie udało się przetworzyć zdjęcia.', leaseToken: null, leaseUntil: null, completedAt: new Date() } });
      }
    } catch (error) { console.error('[Photo recognition worker failure]', error instanceof Error ? error.message : 'Nieznany błąd'); }
    finally { this.working = false; }
  }
  private async finish(id: string, token: string, words: string[], items: Array<{ text: string }>, warning: string) {
    for (let attempt = 0; ; attempt += 1) {
      try {
        await this.db.$transaction(async (tx) => {
          const owned = await tx.photoRecognitionJob.updateMany({ where: { id, status: 'running', leaseToken: token, leaseUntil: { gt: new Date() } }, data: { leaseUntil: new Date(Date.now() + 10 * 60_000) } });
          if (!owned.count) return;
          const records = await tx.lexicalSense.findMany({ where: { language: 'it' }, select: { lexicalItem: true } });
          const known = new Set(records.map((row) => normalize(row.lexicalItem)));
          const pending = await tx.lexicalSenseGenerationJob.findMany({ where: { OR: [{ status: { in: ['queued', 'running'] } }, { status: 'ready', proposals: { some: {} } }] }, select: { itemsJson: true } });
          for (const job of pending) for (const value of JSON.parse(job.itemsJson) as string[]) known.add(normalize(value));
          const missing = words.filter((word) => !known.has(normalize(word)));
          for (let i = 0; i < missing.length; i += 30) {
            const meaning = await tx.lexicalSenseGenerationJob.create({ data: { status: 'queued', itemsJson: JSON.stringify(missing.slice(i, i + 30)) } });
            await enqueueTask(tx, 'meaning', meaning.id, 'run');
          }
          await tx.photoRecognitionJob.update({ where: { id }, data: { status: warning ? 'failed' : 'ready', leaseToken: null, leaseUntil: null, completedAt: new Date(), errorMessage: warning || null, resultJson: JSON.stringify({ recognized: items.filter((item) => item.text.trim()).map((item) => item.text), added: missing.length, existing: words.length - missing.length, unrecognized: items.filter((item) => !item.text.trim()).length }) } });
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
        await publishPending(this.db);
        return;
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034' && attempt < 2) continue;
        throw error;
      }
    }
  }
}
