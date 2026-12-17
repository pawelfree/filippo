import { randomUUID } from 'node:crypto';
import type { Prisma, PrismaClient } from '@prisma/client';

export type TaskKind = 'meaning' | 'photo' | 'exercise' | 'exercise-batch' | 'exercise-scan' | 'verification';
export type TaskDatabase = Pick<Prisma.TransactionClient, 'taskOutbox'>;

/** Must be called in the same transaction that changes the domain job. */
export async function enqueueTask(tx: TaskDatabase, kind: TaskKind, jobId: string, stage: string, generation = 0, availableAt = new Date()) {
  return tx.taskOutbox.create({ data: { kind, jobId, stage, generation, availableAt } });
}

export interface TaskPublisher {
  publish(id: string, availableAt: Date): Promise<void>;
}

/** Database-backed handoff: retries of a successful but unacknowledged publish use the same task name. */
export class TaskOutboxPublisher {
  constructor(private readonly db: PrismaClient, private readonly publisher: TaskPublisher) {}

  async publishDue(limit = 50): Promise<number> {
    const now = new Date();
    const rows = await this.db.taskOutbox.findMany({ where: { OR: [{ status: 'pending' }, { status: 'publishing', leaseUntil: { lt: now } }] }, orderBy: [{ availableAt: 'asc' }, { id: 'asc' }], take: limit });
    let published = 0;
    for (const row of rows) {
      const token = randomUUID();
      const claim = await this.db.taskOutbox.updateMany({ where: { id: row.id, OR: [{ status: 'pending' }, { status: 'publishing', leaseUntil: { lt: now } }] }, data: { status: 'publishing', leaseToken: token, leaseUntil: new Date(Date.now() + 60_000), attempts: { increment: 1 } } });
      if (!claim.count) continue;
      try {
        await this.publisher.publish(row.id, row.availableAt);
        await this.db.taskOutbox.updateMany({ where: { id: row.id, status: 'publishing', leaseToken: token }, data: { status: 'published', publishedAt: new Date(), leaseToken: null, leaseUntil: null, lastError: null } });
        published += 1;
      } catch {
        await this.db.taskOutbox.updateMany({ where: { id: row.id, status: 'publishing', leaseToken: token }, data: { status: 'pending', leaseToken: null, leaseUntil: null, lastError: 'publication_failed' } });
        console.error('[Task outbox] Publikacja nie powiodła się.', { taskId: row.id, category: 'publication_failed' });
        break;
      }
    }
    return published;
  }
}

export class TaskExecution {
  constructor(private readonly db: PrismaClient) {}

  /** A duplicate or stale delivery must never obtain an active lease. */
  async claim(id: string, durationMs: number): Promise<string | null> {
    if (!Number.isSafeInteger(durationMs) || durationMs <= 0) throw new Error('Invalid lease duration');
    const now = new Date(), token = randomUUID();
    const result = await this.db.taskOutbox.updateMany({
      where: { id, availableAt: { lte: now }, OR: [{ status: 'pending' }, { status: 'published' }, { status: 'publishing' }, { status: 'processing', leaseUntil: { lt: now } }] },
      data: { status: 'processing', leaseToken: token, leaseUntil: new Date(now.getTime() + durationMs) },
    });
    return result.count ? token : null;
  }

  /** Lock and fence the write in the same transaction as the domain result. */
  async complete(id: string, token: string, apply: (tx: Prisma.TransactionClient) => Promise<void>): Promise<boolean> {
    return this.db.$transaction(async tx => {
      const owned = await tx.taskOutbox.updateMany({ where: { id, status: 'processing', leaseToken: token, leaseUntil: { gt: new Date() } }, data: { status: 'completing' } });
      if (!owned.count) return false;
      await apply(tx);
      await tx.taskOutbox.update({ where: { id }, data: { status: 'completed', leaseToken: null, leaseUntil: null } });
      return true;
    }, { isolationLevel: 'Serializable' });
  }
}
