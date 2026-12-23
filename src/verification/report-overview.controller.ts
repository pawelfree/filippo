import { Controller, Get, Inject, NotFoundException, Param } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

const active = ['starting', 'queued', 'running', 'waiting', 'stopping'];
const cutoff = () => new Date(Date.now() - 72 * 60 * 60 * 1000);
const counts = (groups: Array<{ status: string; _count: { _all: number } }>) => ({
  active: groups.filter(group => active.includes(group.status)).reduce((sum, group) => sum + group._count._all, 0),
  errors: groups.filter(group => ['failed', 'partial'].includes(group.status)).reduce((sum, group) => sum + group._count._all, 0),
});

@Controller('api/administration/report-overview')
export class ReportOverviewController {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}

  @Get('meaning-jobs')
  meaningJobs() {
    return this.db.lexicalSenseGenerationJob.findMany({ where: { createdAt: { gte: cutoff() } }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], select: { id: true, retryOfId: true, status: true, createdAt: true } });
  }

  @Get('photo-jobs')
  photoJobs() {
    return this.db.photoRecognitionJob.findMany({ where: { createdAt: { gte: cutoff() } }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], select: { id: true, status: true, createdAt: true } });
  }

  @Get('exercise-jobs')
  async exerciseJobs() {
    // Qualify raw SQL explicitly: Prisma's schema URL parameter does not set search_path.
    const schema = new URL(process.env.DATABASE_URL!).searchParams.get('schema') || 'public';
    const table = (name: string) => Prisma.raw(`"${schema.replace(/"/g, '""')}"."${name}"`);
    const since = cutoff();
    return this.db.$queryRaw(Prisma.sql`
      SELECT id, status, "createdAt", 'exercise' AS source FROM ${table('ExerciseGenerationJob')}
      WHERE "createdAt" >= ${since} AND status <> 'archived_failed'
      UNION ALL
      SELECT id, CASE WHEN status = 'failed' AND processed = total AND EXISTS
        (SELECT 1 FROM jsonb_object_keys("failuresJson"::jsonb) AS key WHERE key ~ ':\\d+$')
        THEN 'partial' ELSE status END AS status, "createdAt", 'batch' AS source
      FROM ${table('BackgroundExerciseBatch')} WHERE "createdAt" >= ${since}
      ORDER BY "createdAt" DESC, id DESC`);
  }

  @Get(':source/:id')
  async detail(@Param('source') source: string, @Param('id') id: string) {
    if (source === 'meaning') {
      const job = await this.db.lexicalSenseGenerationJob.findUnique({ where: { id }, select: { itemsJson: true, errorMessage: true } });
      if (!job) throw new NotFoundException();
      return { items: JSON.parse(job.itemsJson), message: job.errorMessage || '' };
    }
    if (source === 'photo') {
      const job = await this.db.photoRecognitionJob.findUnique({ where: { id }, select: { fileName: true, resultJson: true, errorMessage: true } });
      if (!job) throw new NotFoundException();
      const result = job.resultJson ? JSON.parse(job.resultJson) : null;
      const message = [job.fileName ? `Zdjęcie: ${job.fileName}.` : '', result ? `Rozpoznano: ${result.recognized.length}; nowe: ${result.added}; istniejące: ${result.existing}; nieczytelne: ${result.unrecognized}.` : '', job.errorMessage].filter(Boolean).join(' ');
      return { items: result?.recognized || [], message };
    }
    if (source === 'exercise' || source === 'batch') {
      const select = { lexicalSenseIdsJson: true, failuresJson: true, processed: true, total: true, status: true } as const;
      const job = source === 'exercise' ? await this.db.exerciseGenerationJob.findUnique({ where: { id }, select }) : await this.db.backgroundExerciseBatch.findUnique({ where: { id }, select });
      if (!job) throw new NotFoundException();
      const ids: string[] = JSON.parse(job.lexicalSenseIdsJson);
      const senses = await this.db.lexicalSense.findMany({ where: { id: { in: ids } }, select: { id: true, lexicalItem: true, definition: true } });
      const labels = new Map(senses.map(sense => [sense.id, `${sense.lexicalItem} — ${sense.definition}`]));
      return { items: ids.map(id => labels.get(id) || id), failures: JSON.parse(job.failuresJson), failureLabels: Object.fromEntries(ids.filter(id => labels.has(id)).map(id => [id, labels.get(id)])), generation: { processed: job.processed, total: job.total }, status: job.status };
    }
    throw new NotFoundException();
  }

  @Get()
  async overview() {
    const since = cutoff();
    const where = { OR: [{ createdAt: { gte: since } }, { status: { in: active } }] };
    const options = { by: ['status'] as ['status'], where, _count: { _all: true as const } };
    const results = await Promise.allSettled([
      this.db.lexicalSenseGenerationJob.groupBy(options).then(counts),
      Promise.all([this.db.exerciseGenerationJob.groupBy(options), this.db.backgroundExerciseBatch.groupBy(options)]).then(([a, b]) => counts([...a, ...b])),
      this.db.photoRecognitionJob.groupBy(options).then(counts),
      this.db.verificationJob.groupBy(options).then(counts),
    ]);
    return Object.fromEntries(['meanings', 'exercises', 'photos', 'verification'].map((key, index) => {
      const result = results[index];
      return [key, result.status === 'fulfilled' ? result.value : null];
    }));
  }
}
