import type { PrismaClient } from '@prisma/client';
import { CloudTasksPublisher } from './cloud-tasks-publisher';
import { TaskOutboxPublisher } from './task-outbox';
import { taskSettings } from './task-settings';

/** A failed immediate publication leaves the database outbox for scheduled recovery. */
export async function publishPending(db: PrismaClient): Promise<void> {
  try { await new TaskOutboxPublisher(db, new CloudTasksPublisher(taskSettings())).publishDue(20); }
  catch { console.error('[Task outbox] Immediate publication unavailable; scheduler will retry.'); }
}
