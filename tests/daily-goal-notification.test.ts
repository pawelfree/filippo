import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DailyStudyPlan } from '../src/study/daily-study-plan';

const now = new Date('2026-12-21T12:00:00Z');
function fixture(ids: string[], attempts: Array<{ eventId: string; lexicalSenseId: string }>) {
  const plan = { dayKey: '2026-12-21', senseIdsJson: JSON.stringify(ids), goalNotificationEventId: null as string | null };
  const db = {
    dailyStudyPlan: {
      findUnique: async () => ({ ...plan }),
      updateMany: async ({ where, data }: any) => {
        if (plan.goalNotificationEventId !== null || plan.senseIdsJson !== where.senseIdsJson) return { count: 0 };
        plan.goalNotificationEventId = data.goalNotificationEventId;
        return { count: 1 };
      },
    },
    studyAttempt: { findMany: async () => attempts.filter(a => ids.includes(a.lexicalSenseId)) },
  };
  return { daily: new DailyStudyPlan(db as never, async () => new Set(ids)), plan };
}

test('only the answer completing a nonempty daily package claims the notification, idempotently', async () => {
  const attempts = [{ eventId: 'first', lexicalSenseId: 'a' }, { eventId: 'last', lexicalSenseId: 'b' }, { eventId: 'extra', lexicalSenseId: 'c' }];
  const { daily, plan } = fixture(['a', 'b'], attempts);
  assert.deepEqual(await daily.claimGoal('first', now), { achieved: false });
  assert.deepEqual(await daily.claimGoal('extra', now), { achieved: false });
  assert.deepEqual(await daily.claimGoal('last', now), { achieved: true, dayKey: '2026-12-21' });
  assert.equal(plan.goalNotificationEventId, 'last');
  assert.deepEqual(await daily.claimGoal('last', now), { achieved: true, dayKey: '2026-12-21' });
  assert.deepEqual(await daily.claimGoal('extra', now), { achieved: false });
});

test('empty and unfinished packages do not claim a goal', async () => {
  assert.deepEqual(await fixture([], []).daily.claimGoal('event', now), { achieved: false });
  assert.deepEqual(await fixture(['a', 'b'], [{ eventId: 'event', lexicalSenseId: 'a' }]).daily.claimGoal('event', now), { achieved: false });
  assert.deepEqual(await fixture(['a'], [{ eventId: 'event', lexicalSenseId: 'a' }]).daily.claimGoal('event', now), { achieved: true, dayKey: '2026-12-21' });
});
