import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTestDatabase, cleanupTestDatabase, PrismaClient } from './helpers/neon-test-database';
import { ExerciseVerificationService } from '../src/verification/exercise-verification.service';
import { exerciseFingerprint } from '../src/exercise-catalog/verification-eligibility';

const validator = { valid: (item: any) => Array.isArray(item.prompt) && !!item.answer_keys?.main };
function content(senseId: string) { return { exercise_id: 'content-id', lexical_sense_id: senseId, task_type: 'fill_blank', prompt: [{ text: 'Una ' }, { gap_id: 'word' }, { text: '.' }], sentence_pl: 'Dom.', hints: [], intent: 'practice', difficulty: 'easy', gaps: ['word'], answer_keys: { main: { fragments: { word: 'casa' } } }, success_checks_by_answer_key: { main: [] }, primary_grammar_target: { taxonomy_node_id: 'target' } }; }

test('an unapproved old assignment does not block deletion of its exercise', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  try {
    const sense = await db.lexicalSense.create({ data: { lexicalItem: 'casa', definition: 'dom' } });
    const exercise = await db.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(content(sense.id)) }, include: { lexicalSense: true } });
    const assignment = await db.clozeAssignment.create({ data: { lexicalSenseId: sense.id, exerciseId: exercise.id, kind: 'new', status: 'ready' } });
    await new ExerciseVerificationService(db as never, validator).remove(exercise.id, exerciseFingerprint(exercise));
    const updated = await db.clozeAssignment.findUniqueOrThrow({ where: { id: assignment.id } });
    assert.equal(updated.status, 'failed');
    assert.equal(updated.exerciseId, null);
    assert.equal(await db.clozeExercise.findUnique({ where: { id: exercise.id } }), null);
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});

test('verification persists results, limits repairs to three, detects edits and preserves history on deletion', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  const oldFetch = global.fetch; const oldKey = process.env.OPENAI_API_KEY; const oldModel = process.env.OPENAI_MODEL; const oldExerciseModel = process.env.OPENAI_EXERCISE_MODEL;
  process.env.OPENAI_API_KEY = 'test'; process.env.OPENAI_MODEL = 'test-model'; delete process.env.OPENAI_EXERCISE_MODEL;
  try {
    const sense = await db.lexicalSense.create({ data: { lexicalItem: 'casa', definition: 'dom' } });
    const original = content(sense.id);
    const exercise = await db.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(original) } });
    const other = await db.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 2, contentJson: JSON.stringify(original) } });
    const assignment = await db.clozeAssignment.create({ data: { lexicalSenseId: sense.id, exerciseId: exercise.id, kind: 'review', status: 'done' } });
    await db.clozeAttempt.create({ data: { eventId: 'event', assignmentId: assignment.id, lexicalSenseId: sense.id, exerciseId: exercise.id, responseJson: '{}', correct: true, rating: 3, reviewedAt: new Date() } });
    await db.clozeExerciseUsage.create({ data: { exerciseId: exercise.id } });
    let repairs = 0;
    global.fetch = (async (_url: any, request: any) => {
      const body = JSON.parse(request.body);
      if (body.text.format.name === 'exercise_repair') {
        repairs++;
        const { answer_keys, success_checks_by_answer_key, primary_grammar_target, ...rest } = original;
        const wire = { ...rest, sentence_pl: `Wersja ${repairs}.`, answer: { fragments: [{ gap_id: 'word', word: 'casa' }], observations: [] }, primary_grammar_target: { ...primary_grammar_target, aspect_id: null, case_id: null } };
        return new Response(JSON.stringify({ output_text: JSON.stringify({ results: [{ lexical_sense_id: sense.id, slots: [{ position: 1, exercise: wire }] }] }) }), { status: 200 });
      }
      const items = JSON.parse(body.input);
      return new Response(JSON.stringify({ output_text: JSON.stringify({ results: items.map((item: any) => ({ id: item.id, verdict: 'problem', explanation: 'Sprawdź znaczenie.' })) }) }), { status: 200 });
    }) as typeof fetch;
    const service = new ExerciseVerificationService(db as never, validator);
    let inventory = await service.qualityInventory(); assert.equal(inventory.ids.length, 2);
    await service.qualityBatch([exercise.id]);
    inventory = await service.qualityInventory(); assert.equal(inventory.findings.length, 1);
    await assert.rejects(service.qualityBatch([exercise.id]), /już zapisano/);
    let item = inventory.findings[0];
    for (let attempt = 1; attempt <= 3; attempt++) {
      const result = await service.repair(exercise.id, item.hash); assert.equal(result.attempts, attempt); assert.equal(result.status, 'problem');
      inventory = await service.qualityInventory(); item = inventory.findings[0];
      assert.equal(item.attempts, attempt);
      assert.equal(JSON.parse(item.previous).sentence_pl, 'Dom.');
    }
    await assert.rejects(service.repair(exercise.id, item.hash), /trzy próby/); assert.equal(repairs, 3);
    await service.accept(exercise.id, item.hash);
    inventory = await service.qualityInventory(); assert.equal(inventory.accepted, 1); assert.equal(inventory.repaired[0].status, 'manual'); assert.deepEqual(inventory.ids, [other.id]);
    const listed = inventory.repaired[0];
    assert.deepEqual(await service.clearRepaired([{ id: listed.id, hash: listed.hash, previous: 'older-snapshot' }]), { cleared: 0 });
    assert.deepEqual(await service.clearRepaired([{ id: listed.id, hash: listed.hash, previous: listed.previous }]), { cleared: 1 });
    inventory = await service.qualityInventory();
    assert.equal(inventory.repaired.length, 0); assert.equal(inventory.accepted, 1); assert.deepEqual(inventory.ids, [other.id]);
    assert.equal((await db.exerciseVerification.findUniqueOrThrow({ where: { exerciseId: exercise.id } })).status, 'manual');
    assert.equal(JSON.parse((await db.clozeExercise.findUniqueOrThrow({ where: { id: exercise.id } })).contentJson).sentence_pl, 'Wersja 3.');
    await db.clozeExercise.update({ where: { id: exercise.id }, data: { contentJson: JSON.stringify(original) } });
    await assert.rejects(service.remove(exercise.id, item.hash), /zmieniło się/);
    inventory = await service.qualityInventory(); assert.ok(inventory.ids.includes(exercise.id));
    const fresh = await db.clozeExercise.findUniqueOrThrow({ where: { id: exercise.id }, include: { lexicalSense: true } });
    // The fingerprint is exposed by a finding; create one without modifying the exercise.
    await service.qualityBatch([exercise.id]); inventory = await service.qualityInventory(); item = inventory.findings[0];
    const active = await db.clozeAssignment.create({ data: { lexicalSenseId: sense.id, exerciseId: exercise.id, kind: 'review', status: 'ready' } });
    await db.exerciseVerification.update({ where: { exerciseId: exercise.id }, data: { status: 'ok' } });
    await assert.rejects(service.remove(exercise.id, item.hash), /przydzielone do nauki/);
    await db.exerciseVerification.update({ where: { exerciseId: exercise.id }, data: { status: 'problem' } });
    const savedFetch = global.fetch;
    global.fetch = (async () => new Response(JSON.stringify({ output_text: '{}' }), { status: 200 })) as typeof fetch;
    try { await service.repair(exercise.id, item.hash); } finally { global.fetch = savedFetch; }
    assert.equal((await db.clozeAssignment.findUniqueOrThrow({ where: { id: active.id } })).status, 'preparing');
    await db.clozeAssignment.delete({ where: { id: active.id } });
    await service.remove(exercise.id, item.hash);
    const attempt = await db.clozeAttempt.findUniqueOrThrow({ where: { eventId: 'event' } });
    assert.equal(attempt.exerciseId, null); assert.equal(attempt.deletedExerciseId, exercise.id); assert.equal(attempt.deletedExerciseContentJson, fresh.contentJson);
    assert.ok(await db.lexicalSense.findUnique({ where: { id: sense.id } }));
    assert.ok(await db.clozeExercise.findUnique({ where: { id: other.id } }));
    assert.equal(await db.clozeExercise.findUnique({ where: { id: exercise.id } }), null);
  } finally {
    global.fetch = oldFetch;
    for (const [key, value] of [['OPENAI_API_KEY', oldKey], ['OPENAI_MODEL', oldModel], ['OPENAI_EXERCISE_MODEL', oldExerciseModel]] as const) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    await db.$disconnect(); await cleanupTestDatabase();
  }
});

test('an expired verification worker cannot save a late AI result', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  const oldFetch = global.fetch; const oldKey = process.env.OPENAI_API_KEY; const oldModel = process.env.OPENAI_MODEL; const oldExercise = process.env.OPENAI_EXERCISE_MODEL;
  process.env.OPENAI_API_KEY = 'test'; process.env.OPENAI_MODEL = 'test-model'; delete process.env.OPENAI_EXERCISE_MODEL;
  try {
    const sense = await db.lexicalSense.create({ data: { lexicalItem: 'casa', definition: 'dom' } });
    const exercise = await db.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(content(sense.id)) } });
    const job = await db.verificationJob.create({ data: { status: 'running', leaseToken: 'old', leaseUntil: new Date(Date.now() + 60_000) } });
    global.fetch = (async () => {
      await db.verificationJob.update({ where: { id: job.id }, data: { leaseUntil: new Date(0) } });
      return new Response(JSON.stringify({ id: 'response-test', status: 'completed', output_text: JSON.stringify({ results: [{ id: exercise.id, verdict: 'ok', explanation: '' }] }) }), { status: 200 });
    }) as typeof fetch;
    const service = new ExerciseVerificationService(db as never, validator);
    await assert.rejects(service.qualityBatch([exercise.id], { id: job.id, token: 'old' }), /przerwane/);
    assert.equal(await db.exerciseVerification.findUnique({ where: { exerciseId: exercise.id } }), null);
  } finally {
    global.fetch = oldFetch;
    for (const [key, value] of [['OPENAI_API_KEY', oldKey], ['OPENAI_MODEL', oldModel], ['OPENAI_EXERCISE_MODEL', oldExercise]] as const) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    await db.$disconnect(); await cleanupTestDatabase();
  }
});

test('background verification resumes review, repair and re-review by response id without duplicating attempts', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  const oldFetch = global.fetch; const oldKey = process.env.OPENAI_API_KEY; const oldModel = process.env.OPENAI_MODEL; const oldExercise = process.env.OPENAI_EXERCISE_MODEL;
  process.env.OPENAI_API_KEY = 'test'; process.env.OPENAI_MODEL = 'test-model'; delete process.env.OPENAI_EXERCISE_MODEL;
  try {
    const { VerificationJobService } = await import('../src/verification/verification-job.service');
    const sense = await db.lexicalSense.create({ data: { lexicalItem: 'casa', definition: 'dom' } });
    const original = content(sense.id);
    const exercise = await db.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(original) } });
    const { answer_keys, success_checks_by_answer_key, primary_grammar_target, ...rest } = original;
    const wire = { ...rest, sentence_pl: 'Poprawione.', answer: { fragments: [{ gap_id: 'word', word: 'casa' }], observations: [] }, primary_grammar_target: { ...primary_grammar_target, aspect_id: null, case_id: null } };
    const responses = new Map<string, any>(); const submitted: string[] = []; let reviewCount = 0;
    global.fetch = (async (url: any, init: any = {}) => {
      if (init.method === 'POST') {
        const body = JSON.parse(init.body); assert.equal(body.background, true);
        const type = body.text.format.name; submitted.push(type); const id = `resp-${submitted.length}`;
        let output: any;
        if (type === 'exercise_repair') output = { results: [{ lexical_sense_id: sense.id, slots: [{ position: 1, exercise: wire }] }] };
        else output = { results: [{ id: 1, verdict: ++reviewCount === 1 ? 'problem' : 'ok', explanation: reviewCount === 1 ? 'Popraw.' : '' }] };
        responses.set(id, output);
        return new Response(JSON.stringify({ id, status: 'queued' }), { status: 200 });
      }
      const id = String(url).split('/').pop()!;
      return new Response(JSON.stringify({ id, status: 'completed', output_text: JSON.stringify(responses.get(id)) }), { status: 200 });
    }) as typeof fetch;
    const service = new VerificationJobService(db as never, new ExerciseVerificationService(db as never, validator));
    const job = await service.start();
    await service.run(job.id); // starts review
    await service.run(job.id); // resumes review
    await service.run(job.id); // starts repair
    assert.equal((await db.exerciseVerification.findUniqueOrThrow({ where: { exerciseId: exercise.id } })).repairAttempts, 1);
    await service.run(job.id); // resumes repair, starts review of candidate
    assert.equal((await db.exerciseVerification.findUniqueOrThrow({ where: { exerciseId: exercise.id } })).repairAttempts, 1);
    await service.run(job.id); // resumes review of candidate
    await service.run(job.id); // finishes
    const result = await db.exerciseVerification.findUniqueOrThrow({ where: { exerciseId: exercise.id } });
    assert.equal(result.status, 'ok'); assert.equal(result.repairAttempts, 1);
    assert.deepEqual(submitted, ['exercise_review', 'exercise_repair', 'exercise_review']);
    assert.equal((await db.verificationJob.findUniqueOrThrow({ where: { id: job.id } })).status, 'ready');
  } finally {
    global.fetch = oldFetch;
    for (const [key, value] of [['OPENAI_API_KEY', oldKey], ['OPENAI_MODEL', oldModel], ['OPENAI_EXERCISE_MODEL', oldExercise]] as const) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    await db.$disconnect(); await cleanupTestDatabase();
  }
});

test('invalid numbered reviews retry safely and never save a partial batch', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  const oldFetch = global.fetch; const oldKey = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = 'test';
  try {
    const { VerificationJobService } = await import('../src/verification/verification-job.service');
    const sense = await db.lexicalSense.create({ data: { lexicalItem: 'casa', definition: 'dom' } });
    const exercises = await Promise.all([1, 2].map(position => db.clozeExercise.create({ data: { lexicalSenseId: sense.id, position, contentJson: JSON.stringify(content(sense.id)) } })));
    let submissions = 0;
    global.fetch = (async (_url: any, init: any) => {
      const body = JSON.parse(init.body); const items = JSON.parse(body.input); submissions++;
      assert.deepEqual(items.map((item: any) => item.id), [1, 2]);
      assert.ok(items.every((item: any) => typeof item.id === 'number'));
      const results = items.map((item: any) => ({ id: submissions === 1 ? 1 : item.id, verdict: 'ok', explanation: '' }));
      return new Response(JSON.stringify({ id: `response-${submissions}`, status: 'completed', output_text: JSON.stringify({ results }) }), { status: 200 });
    }) as typeof fetch;
    const service = new VerificationJobService(db as never, new ExerciseVerificationService(db as never, validator));
    const job = await service.start();
    await service.run(job.id);
    assert.equal(submissions, 2);
    assert.equal(await db.exerciseVerification.count(), 2);
    assert.equal((await db.verificationJob.findUniqueOrThrow({ where: { id: job.id } })).origin, 'manual');
    await db.exerciseVerification.deleteMany();
    let failures = 0;
    global.fetch = (async () => { failures++; return new Response(JSON.stringify({ id: `bad-${failures}`, status: 'completed', output_text: JSON.stringify({ results: [{ id: 1, verdict: 'ok', explanation: '' }, { id: 1, verdict: 'ok', explanation: '' }] }) }), { status: 200 }); }) as typeof fetch;
    await db.verificationJob.update({ where: { id: job.id }, data: { status: 'ready' } });
    const badJob = await service.start(); await service.run(badJob.id);
    assert.equal(failures, 3);
    assert.equal(await db.exerciseVerification.count({ where: { exerciseId: { in: exercises.map(x => x.id) } } }), 0);
    assert.equal((await db.verificationJob.findUniqueOrThrow({ where: { id: badJob.id } })).status, 'failed');
  } finally { global.fetch = oldFetch; if (oldKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = oldKey; await db.$disconnect(); await cleanupTestDatabase(); }
});

test('retry resumes its stored OpenAI response instead of submitting it again', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  const oldFetch = global.fetch; const oldKey = process.env.OPENAI_API_KEY; process.env.OPENAI_API_KEY = 'test';
  try {
    const { VerificationJobService } = await import('../src/verification/verification-job.service');
    const sense = await db.lexicalSense.create({ data: { lexicalItem: 'casa', definition: 'dom' } });
    await db.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(content(sense.id)) } });
    let posts = 0; let gets = 0;
    global.fetch = (async (_url: any, init: any = {}) => {
      if (init.method === 'POST') {
        posts++;
        return new Response(JSON.stringify(posts === 1 ? { id: 'bad', status: 'completed', output_text: JSON.stringify({ results: [] }) } : { id: 'retry', status: 'queued' }), { status: 200 });
      }
      gets++; return new Response(JSON.stringify({ id: 'retry', status: 'completed', output_text: JSON.stringify({ results: [{ id: 1, verdict: 'ok', explanation: '' }] }) }), { status: 200 });
    }) as typeof fetch;
    const service = new VerificationJobService(db as never, new ExerciseVerificationService(db as never, validator));
    const job = await service.start(); await service.run(job.id);
    assert.equal(posts, 2); assert.equal(await db.exerciseVerification.count(), 0);
    await service.run(job.id);
    assert.equal(posts, 2); assert.equal(gets, 1); assert.equal(await db.exerciseVerification.count(), 1);
  } finally { global.fetch = oldFetch; if (oldKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = oldKey; await db.$disconnect(); await cleanupTestDatabase(); }
});
