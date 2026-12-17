import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTestDatabase, cleanupTestDatabase, PrismaClient } from './helpers/neon-test-database';
import { PrismaMeaningJobStore } from '../src/meaning-generation/prisma-meaning-job-store';
import { MeaningGenerationWorker } from '../src/meaning-generation/meaning-generation.worker';
import { MeaningResponsePending, MeaningResponseRetryable } from '../src/meaning-generation/meaning-generator.port';
import { OpenAiMeaningGenerator } from '../src/meaning-generation/openai-meaning-generator';

test('meaning generation starts OpenAI background work and resumes it by id', async () => {
  const originalFetch = globalThis.fetch;
  const oldKey = process.env.OPENAI_API_KEY;
  const oldModel = process.env.OPENAI_MODEL;
  process.env.OPENAI_API_KEY = 'test-key';
  process.env.OPENAI_MODEL = 'test-model';
  let saved = '';
  const requests: Array<{ url: string; method: string; body?: any }> = [];
  const result = { lexical_senses: [], deferred: [{ input_form_it: 'xzy', reason_code: 'not_found_in_sources', needed_evidence_or_decision: 'Sprawdzić pisownię.' }], coverage: [{ input_form_it: 'xzy', selection_basis: 'unresolved_input', notes_pl: 'Brak potwierdzenia.' }] };
  globalThis.fetch = async (input, init) => {
    requests.push({ url: String(input), method: init?.method || 'GET', body: init?.body ? JSON.parse(String(init.body)) : undefined });
    return new Response(JSON.stringify(requests.length === 1
      ? { id: 'resp-123', status: 'queued' }
      : { id: 'resp-123', status: 'completed', output: [{ type: 'web_search_call', status: 'completed' }], output_text: JSON.stringify(result) }), { status: 200 });
  };
  try {
    const generator = new OpenAiMeaningGenerator({ existingFor: async () => [] } as never, { record: async () => undefined, mark: async () => {} });
    await assert.rejects(() => generator.generate(['xzy'], { onResponseId: async id => { saved = id; } }), MeaningResponsePending);
    assert.equal(saved, 'resp-123');
    assert.equal(requests[0].body.background, true);
    assert.deepEqual(await generator.generate(['xzy'], { responseId: saved }), { ...result, validationWarnings: [] });
    assert.equal(requests.length, 2);
    assert.equal(requests[1].method, 'GET');
    assert.match(requests[1].url, /\/resp-123$/);
  } finally {
    globalThis.fetch = originalFetch;
    if (oldKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = oldKey;
    if (oldModel === undefined) delete process.env.OPENAI_MODEL; else process.env.OPENAI_MODEL = oldModel;
  }
});

test('meaning jobs resume after interruption and only their owner can save a result', async () => {
  await createTestDatabase();
  const db = new PrismaClient();
  try {
    const store = new PrismaMeaningJobStore(db as never);
    const job = await store.create(['casa']);
    const [first, competing] = await Promise.all([store.claimNext(), store.claimNext()]);
    const claim = first || competing;
    assert.ok(claim);
    assert.equal(Number(!!first) + Number(!!competing), 1);
    await store.rememberResponse(job.id, claim.token, 'resp-saved');
    await db.lexicalSenseGenerationJob.update({ where: { id: job.id }, data: { leaseUntil: new Date(0) } });
    const resumed = await store.claimNext();
    assert.equal(resumed?.responseId, 'resp-saved');
    const result = { lexical_senses: [{ lexical_item_it: 'casa' }], deferred: [], coverage: [], validationWarnings: [] } as any;
    await store.finish(job.id, result, claim.token);
    assert.equal((await db.lexicalSenseGenerationJob.findUniqueOrThrow({ where: { id: job.id } })).status, 'running');
    await store.finish(job.id, result, resumed!.token);
    await store.finish(job.id, result, resumed!.token);
    assert.equal((await db.lexicalSenseGenerationJob.findUniqueOrThrow({ where: { id: job.id } })).status, 'ready');
    assert.equal(await db.lexicalSenseGenerationProposal.count({ where: { jobId: job.id } }), 1);
    const waiting = await store.create(['ponte']);
    let responseId = '';
    const worker = new MeaningGenerationWorker(store, { generate: async (_items, resume) => { responseId = resume?.responseId || ''; throw new MeaningResponseRetryable(); } });
    const waitingClaim = await store.claimNext();
    assert.equal(waitingClaim?.id, waiting.id);
    await store.rememberResponse(waiting.id, waitingClaim!.token, 'resp-pending');
    await db.lexicalSenseGenerationJob.update({ where: { id: waiting.id }, data: { leaseUntil: new Date(0) } });
    const beforeRetry = Date.now();
    await (worker as any).runNextJob();
    const afterRetry = Date.now();
    assert.equal(responseId, 'resp-pending');
    const pending = await db.lexicalSenseGenerationJob.findUniqueOrThrow({ where: { id: waiting.id } });
    assert.equal(pending.status, 'running');
    assert.equal(pending.responseId, 'resp-pending');
    assert.ok(pending.leaseUntil && pending.leaseUntil.getTime() >= beforeRetry + 20_000 && pending.leaseUntil.getTime() <= afterRetry + 20_000);
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});
