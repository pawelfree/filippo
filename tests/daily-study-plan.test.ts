import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createTestDatabase, cleanupTestDatabase, PrismaClient, testObject } from './helpers/neon-test-database';
import { DailyStudyPlan } from '../src/study/daily-study-plan';

const at = (day: number) => new Date(`2026-12-${String(day).padStart(2, '0')}T12:00:00Z`);
async function complete(db: PrismaClient, ids: string[], day: number) {
  for (const id of ids) {
    await db.studyAttempt.create({ data: { eventId: randomUUID(), lexicalSenseId: id, presentationToken: randomUUID(), kind: 'new', rating: 3, reviewedAt: at(day), dayKey: `2026-12-${String(day).padStart(2, '0')}` } });
    await db.fsrsState.create({ data: { learnerId: 'local', lexicalSenseId: id, dueAt: at(day) } });
  }
}
async function createSenses(db: PrismaClient, count: number) {
  const ids = Array.from({ length: count }, () => randomUUID());
  await db.lexicalSense.createMany({ data: ids.map((id, index) => ({ id, lexicalItem: `parola-${index}`, definition: 'znaczenie', createdAt: new Date(1700000000000 + index * 1000) })) });
  return ids;
}

test('the 50-limit migration caps an old setting without changing the existing daily plan', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  try {
    const table = testObject('DailyStudySettings');
    await db.$executeRawUnsafe(`ALTER TABLE ${table} DROP CONSTRAINT "DailyStudySettings_dailyLimit_check"`);
    await db.$executeRawUnsafe(`ALTER TABLE ${table} ADD CONSTRAINT "DailyStudySettings_dailyLimit_check" CHECK ("dailyLimit" BETWEEN 1 AND 500)`);
    await db.dailyStudySettings.update({ where: { id: 'local' }, data: { dailyLimit: 75 } });
    await db.dailyStudyPlan.create({ data: { dayKey: '2026-12-20', target: 75, senseIdsJson: '[]' } });
    const migration = await readFile('prisma/postgres/migrations/20261221000000_daily_study_limit_50/migration.sql', 'utf8');
    for (const statement of migration.split(';').map(value => value.trim()).filter(Boolean)) await db.$executeRawUnsafe(statement.replaceAll('"DailyStudySettings"', table));
    assert.equal((await db.dailyStudySettings.findUniqueOrThrow({ where: { id: 'local' } })).dailyLimit, 50);
    assert.equal((await db.dailyStudyPlan.findUniqueOrThrow({ where: { dayKey: '2026-12-20' } })).target, 75);
    await assert.rejects(db.dailyStudySettings.update({ where: { id: 'local' }, data: { dailyLimit: 51 } }));
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});

test('daily plans persist, carry unfinished meanings, and apply settings the next day', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  try {
    const ids = await createSenses(db, 35);
    const daily = new DailyStudyPlan(db as never, async () => new Set(ids));
    assert.deepEqual(await daily.setting(), { dailyLimit: 30 });
    const plans = await Promise.all([daily.ensure(at(1)), daily.ensure(at(1)), daily.ensure(at(1))]);
    assert.equal(new Set(plans.map(plan => plan.senseIdsJson)).size, 1);
    assert.deepEqual(JSON.parse(plans[0].senseIdsJson), ids.slice(0, 30));
    await complete(db, ids.slice(0, 5), 1);
    await daily.setLimit(10, at(1));
    assert.equal((await daily.summary(at(1))).total, 30);
    const next = await daily.summary(at(2));
    assert.equal(next.target, 10);
    assert.deepEqual(next.remainingIds, ids.slice(5, 15));
    await assert.rejects(daily.setLimit(0, at(2)), /1 do 50/);
    await assert.rejects(daily.setLimit(51, at(2)), /1 do 50/);
    await assert.rejects(db.dailyStudySettings.update({ where: { id: 'local' }, data: { dailyLimit: 51 } }));
    assert.deepEqual(await daily.setting(), { dailyLimit: 10 });
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});

test('empty days preserve a streak and an unfinished day breaks it after midnight', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  try {
    const ids = await createSenses(db, 4);
    await db.dailyStudySettings.update({ where: { id: 'local' }, data: { dailyLimit: 2 } });
    let ready = new Set(ids.slice(0, 2));
    const daily = new DailyStudyPlan(db as never, async () => ready);
    await daily.ensure(at(1)); await complete(db, ids.slice(0, 2), 1);
    assert.equal((await daily.summary(at(1))).currentStreak, 1);
    ready = new Set(); assert.equal((await daily.summary(at(2))).total, 0);
    ready = new Set(ids.slice(2)); await daily.ensure(at(3)); await complete(db, ids.slice(2), 3);
    const done = await daily.summary(at(3)); assert.equal(done.currentStreak, 2); assert.equal(done.longestStreak, 2);
    const later = await createSenses(db, 1); ready = new Set(later);
    const pending = await daily.summary(at(4)); assert.equal(pending.currentStreak, 2); assert.equal(pending.total, 1);
    const missed = await daily.summary(at(5)); assert.equal(missed.currentStreak, 0); assert.equal(missed.longestStreak, 2);
    assert.deepEqual(missed.remainingIds, later);
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});

test('a partially completed package is carried forward and topped up to thirty', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  try {
    const ids = await createSenses(db, 35);
    const daily = new DailyStudyPlan(db as never, async () => new Set(ids));
    await daily.ensure(at(1)); await complete(db, ids.slice(0, 5), 1);
    const next = await daily.summary(at(2));
    assert.equal(next.total, 30);
    assert.equal(next.completed, 0);
    assert.deepEqual(next.remainingIds, ids.slice(5, 35));
    assert.equal(next.currentStreak, 0);
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});

test('a resumed new assignment is included in the next daily plan', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  try {
    const ids = await createSenses(db, 3);
    await db.dailyStudySettings.update({ where: { id: 'local' }, data: { dailyLimit: 2 } });
    const exercise = await db.clozeExercise.create({ data: { lexicalSenseId: ids[2], position: 1, contentJson: '{}' } });
    await db.clozeAssignment.create({ data: { lexicalSenseId: ids[2], exerciseId: exercise.id, kind: 'new', status: 'ready' } });
    const daily = new DailyStudyPlan(db as never, async () => new Set(ids));
    assert.deepEqual((await daily.summary(at(1))).remainingIds, [ids[2], ids[0]]);
    await complete(db, [ids[2]], 1);
    assert.equal((await daily.summary(at(1))).completed, 1);
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});

test('a missing daily snapshot is reported instead of guessing its streak result', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  try {
    const ids = await createSenses(db, 1);
    let ready = new Set(ids);
    const daily = new DailyStudyPlan(db as never, async () => ready);
    await daily.ensure(at(1)); await complete(db, ids, 1);
    ready = new Set();
    const result = await daily.summary(at(3));
    assert.equal(result.historyIncomplete, true);
    assert.equal(result.longestStreak, 1);
    assert.equal(result.currentStreak, 0);
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});

test('an empty day can accept newly available meanings without changing its original limit', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  try {
    const ids = await createSenses(db, 3);
    let ready = new Set<string>();
    const daily = new DailyStudyPlan(db as never, async () => ready);
    assert.equal((await daily.summary(at(1))).total, 0);
    await daily.setLimit(1, at(1));
    ready = new Set(ids);
    const current = await daily.summary(at(1));
    assert.equal(current.target, 30);
    assert.equal(current.total, 3);
    assert.equal((await daily.summary(at(2))).target, 1);
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});

test('a day without available meanings preserves the order of the unfinished package', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  try {
    const ids = await createSenses(db, 3);
    await db.dailyStudyPlan.create({ data: { dayKey: '2026-12-01', target: 2, senseIdsJson: JSON.stringify([ids[2], ids[0]]) } });
    await db.dailyStudySettings.update({ where: { id: 'local' }, data: { dailyLimit: 2 } });
    let ready = new Set<string>();
    const daily = new DailyStudyPlan(db as never, async () => ready);
    assert.equal((await daily.summary(at(2))).total, 0);
    ready = new Set(ids);
    assert.deepEqual((await daily.summary(at(3))).remainingIds, [ids[2], ids[0]]);
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});

test('new meanings already completed today count when the first plan is created', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  try {
    const ids = await createSenses(db, 4);
    await db.dailyStudySettings.update({ where: { id: 'local' }, data: { dailyLimit: 3 } });
    await complete(db, ids.slice(0, 2), 1);
    const daily = new DailyStudyPlan(db as never, async () => new Set(ids));
    const result = await daily.summary(at(1));
    assert.equal(result.total, 3);
    assert.equal(result.completed, 2);
    assert.deepEqual(result.remainingIds, [ids[2]]);
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});

test('completing a smaller package counts as a successful day', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  try {
    const ids = await createSenses(db, 1);
    const daily = new DailyStudyPlan(db as never, async () => new Set(ids));
    const plan = await daily.summary(at(1));
    assert.equal(plan.target, 30); assert.equal(plan.total, 1);
    await complete(db, ids, 1);
    const completed = await daily.summary(at(1));
    assert.equal(completed.completed, 1); assert.equal(completed.currentStreak, 1);
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});

test('a deleted meaning is removed from the current plan rather than blocking completion', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  try {
    const ids = await createSenses(db, 2);
    const daily = new DailyStudyPlan(db as never, async () => new Set(ids));
    assert.equal((await daily.summary(at(1))).total, 2);
    await db.lexicalSense.delete({ where: { id: ids[1] } });
    const updated = await daily.summary(at(1));
    assert.equal(updated.total, 1);
    assert.deepEqual(updated.remainingIds, [ids[0]]);
    await complete(db, [ids[0]], 1);
    assert.equal((await daily.summary(at(1))).currentStreak, 1);
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});

test('a late completion from the previous day cannot leave an impossible item in today’s plan', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  try {
    const ids = await createSenses(db, 2);
    const daily = new DailyStudyPlan(db as never, async () => new Set(ids));
    assert.equal((await daily.summary(at(2))).total, 2);
    await complete(db, [ids[0]], 1);
    const corrected = await daily.summary(at(2));
    assert.equal(corrected.total, 1);
    assert.deepEqual(corrected.remainingIds, [ids[1]]);
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});

test('a late completion is replaced by another available meaning when possible', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  try {
    const ids = await createSenses(db, 3);
    await db.dailyStudySettings.update({ where: { id: 'local' }, data: { dailyLimit: 2 } });
    const daily = new DailyStudyPlan(db as never, async () => new Set(ids));
    assert.deepEqual((await daily.summary(at(2))).remainingIds, ids.slice(0, 2));
    await complete(db, [ids[0]], 1);
    assert.deepEqual((await daily.summary(at(2))).remainingIds, [ids[1], ids[2]]);
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});

test('daily goal notification is claimed once for the answer completing the package', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  try {
    const ids = await createSenses(db, 3);
    await db.dailyStudySettings.update({ where: { id: 'local' }, data: { dailyLimit: 2 } });
    const daily = new DailyStudyPlan(db as never, async () => new Set(ids));
    await daily.ensure(at(21));
    const eventIds = [randomUUID(), randomUUID(), randomUUID()];
    for (let i = 0; i < 2; i++) await db.studyAttempt.create({ data: { eventId: eventIds[i], lexicalSenseId: ids[i], presentationToken: randomUUID(), kind: 'new', rating: 3, reviewedAt: new Date(at(21).getTime() + i * 1000), dayKey: '2026-12-21' } });
    assert.deepEqual(await daily.claimGoal(eventIds[0], at(21)), { achieved: false });
    const [first, retry] = await Promise.all([daily.claimGoal(eventIds[1], at(21)), daily.claimGoal(eventIds[1], at(21))]);
    assert.equal(first.achieved, true); assert.equal(retry.achieved, true);
    await db.studyAttempt.create({ data: { eventId: eventIds[2], lexicalSenseId: ids[2], presentationToken: randomUUID(), kind: 'new', rating: 3, reviewedAt: new Date(at(21).getTime() + 2000), dayKey: '2026-12-21' } });
    assert.deepEqual(await daily.claimGoal(eventIds[2], at(21)), { achieved: false });
    assert.equal((await db.dailyStudyPlan.findUniqueOrThrow({ where: { dayKey: '2026-12-21' } })).goalNotificationEventId, eventIds[1]);
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});
