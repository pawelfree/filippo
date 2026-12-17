import { Injectable, Inject, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import { normalize } from '../meaning-catalog/meaning-identity';
import { PhotoRecognitionService } from './photo-recognition.service';

@Injectable()
export class PhotoJobsService implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private working = false;
  constructor(@Inject(PrismaService) private readonly db: PrismaService, @Inject(PhotoRecognitionService) private readonly photos: PhotoRecognitionService) {}
  onModuleInit() { this.timer = setInterval(() => { void this.runNext(); }, 5000); void this.runNext(); }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }
  async create(body: { image?: unknown; fileName?: unknown }) {
    const responseId = await this.photos.start({ image: body?.image });
    const fileName = typeof body.fileName === 'string' ? body.fileName.trim().slice(0, 200) : '';
    return this.db.photoRecognitionJob.create({ data: { responseId, fileName: fileName || 'Zdjęcie', status: 'queued' }, select: { id: true, status: true } });
  }
  async list() {
    const jobs = await this.db.photoRecognitionJob.findMany({ orderBy: { createdAt: 'desc' }, take: 100, select: { id: true, fileName: true, status: true, resultJson: true, errorMessage: true, createdAt: true, completedAt: true } });
    return jobs.map(({ resultJson, ...job }) => ({ ...job, result: resultJson ? JSON.parse(resultJson) : null }));
  }
  async runNext() {
    if (this.working) return;
    this.working = true;
    try {
      const now = new Date();
      const eligible = { OR: [{ status: 'queued' }, { status: 'running', leaseUntil: { lt: now } }] };
      const candidate = await this.db.photoRecognitionJob.findFirst({ where: eligible, orderBy: { createdAt: 'asc' } });
      if (!candidate) return;
      const token = randomUUID();
      const claim = await this.db.photoRecognitionJob.updateMany({ where: { id: candidate.id, ...eligible }, data: { status: 'running', leaseToken: token, leaseUntil: new Date(Date.now() + 10 * 60_000) } });
      if (!claim.count) return;
      try {
        const items = await this.photos.poll(candidate.responseId);
        if (!items) {
          await this.db.photoRecognitionJob.updateMany({ where: { id: candidate.id, status: 'running', leaseToken: token }, data: { status: 'queued', leaseToken: null, leaseUntil: null } });
          return;
        }
        const italian = items.filter((item) => item.text.trim() && item.language === 'it').map((item) => item.text.trim());
        const warning = items.some((item) => item.text.trim() && item.language !== 'it') ? 'Nie udało się rozpoznać włoskich odpowiedników części pozycji.' : '';
        const words = [...new Map(italian.map((word) => [normalize(word), word])).values()];
        await this.finish(candidate.id, token, words, items, warning);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Nie udało się rozpoznać zdjęcia.';
        await this.db.photoRecognitionJob.updateMany({ where: { id: candidate.id, status: 'running', leaseToken: token }, data: { status: 'failed', errorMessage: message.slice(0, 1000), leaseToken: null, leaseUntil: null, completedAt: new Date() } });
      }
    } catch (error) { console.error('[Photo recognition worker failure]', error instanceof Error ? error.message : 'Nieznany błąd'); }
    finally { this.working = false; }
  }
  private async finish(id: string, token: string, words: string[], items: Array<{ text: string }>, warning: string) {
    for (let attempt = 0; ; attempt += 1) {
      try {
        await this.db.$transaction(async (tx) => {
          const owned = await tx.photoRecognitionJob.updateMany({ where: { id, status: 'running', leaseToken: token }, data: { leaseUntil: new Date(Date.now() + 10 * 60_000) } });
          if (!owned.count) return;
          const records = await tx.lexicalSense.findMany({ where: { language: 'it' }, select: { lexicalItem: true } });
          const known = new Set(records.map((row) => normalize(row.lexicalItem)));
          const pending = await tx.lexicalSenseGenerationJob.findMany({ where: { OR: [{ status: { in: ['queued', 'running'] } }, { status: 'ready', proposals: { some: {} } }] }, select: { itemsJson: true } });
          for (const job of pending) for (const value of JSON.parse(job.itemsJson) as string[]) known.add(normalize(value));
          const missing = words.filter((word) => !known.has(normalize(word)));
          for (let i = 0; i < missing.length; i += 30) await tx.lexicalSenseGenerationJob.create({ data: { status: 'queued', itemsJson: JSON.stringify(missing.slice(i, i + 30)) } });
          await tx.photoRecognitionJob.update({ where: { id }, data: { status: warning ? 'failed' : 'ready', leaseToken: null, leaseUntil: null, completedAt: new Date(), errorMessage: warning || null, resultJson: JSON.stringify({ recognized: items.filter((item) => item.text.trim()).map((item) => item.text), added: missing.length, existing: words.length - missing.length, unrecognized: items.filter((item) => !item.text.trim()).length }) } });
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
        return;
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034' && attempt < 2) continue;
        throw error;
      }
    }
  }
}
