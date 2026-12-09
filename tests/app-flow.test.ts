import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import type { AddressInfo } from 'node:net';
import { JSDOM } from 'jsdom';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma.service';

test('assembled app serves today, vocabulary, study and progress with an isolated database', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'filippo-app-'));
  const oldUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = `file:${join(directory, 'test.db')}`;
  let app: Awaited<ReturnType<typeof NestFactory.create>> | undefined;
  try {
    const root = join(process.cwd(), 'prisma', 'migrations');
    for (const migration of (await readdir(root, { withFileTypes: true })).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort()) {
      const applied = spawnSync('sqlite3', [join(directory, 'test.db')], { input: await readFile(join(root, migration, 'migration.sql'), 'utf8'), encoding: 'utf8' });
      assert.equal(applied.status, 0, applied.stderr || applied.stdout);
    }
    app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
    await app.listen(0, '127.0.0.1');
    const base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
    for (const path of ['/', '/cloze.html', '/taxonomy.html', '/api/lexical-senses?page=1', '/api/study/overview', '/api/study/statistics', '/api/cloze/active-session']) {
      const response = await fetch(`${base}${path}`);
      assert.equal(response.status, 200, path);
    }
    const today = await (await fetch(`${base}/api/today`)).json() as any;
    assert.equal(today.vocabularyCount, 0);
    assert.equal(today.activeSession, null);
    assert.equal(today.dueCount, 0);
    assert.equal(today.newCount, 0);
    const prisma = app.get(PrismaService);
    const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'tregua', definition: 'przerwa', detailsJson: '{}' } });
    const exercise = {
      exercise_id: 'sample-1', task_type: 'fill_blank', lexical_sense_id: sense.id,
      prompt: [{ text: 'Una ' }, { gap_id: 'word' }, { text: '.' }], sentence_pl: 'Przerwa.',
      hints: [], intent: 'practice', difficulty: 'easy', gaps: ['word'],
      answer_keys: { main: { fragments: { word: 'tregua' } } },
      success_checks_by_answer_key: { main: [{ taxonomy_node_id: 'CAT-01-CON-02-VAR-002', evidence_class: 'direct' }] },
      primary_grammar_target: { taxonomy_node_id: 'CAT-01-CON-02-VAR-002' },
    };
    await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(exercise) } });
    assert.equal(((await (await fetch(`${base}/api/today`)).json()) as any).newCount, 1);
    const dom = new JSDOM(await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8'), { url: `${base}/cloze.html?view=options`, runScripts: 'outside-only' });
    try {
      (dom.window as any).fetch = (path: string, options?: RequestInit) => fetch(`${base}${path}`, options);
      dom.window.eval(await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8'));
      dom.window.eval(await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
      for (let attempt = 0; attempt < 30 && (dom.window.document.getElementById('cloze-start-submit') as HTMLButtonElement).disabled; attempt++) await new Promise((resolve) => setTimeout(resolve, 10));
      assert.equal(dom.window.document.getElementById('cloze-error')!.hidden, true, dom.window.document.getElementById('cloze-error')!.textContent || 'unexpected error');
      assert.equal((dom.window.document.getElementById('cloze-start-submit') as HTMLButtonElement).disabled, false);
    } finally { dom.window.close(); }
    const post = (path: string, data: unknown) => fetch(`${base}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
    const startedResponse = await post('/api/cloze/sessions', { count: 1, mode: 'new' });
    assert.equal(startedResponse.status, 201);
    const started = await startedResponse.json() as any;
    assert.equal(((await (await fetch(`${base}/api/today`)).json()) as any).activeSession.id, started.id);
    const first = await post(`/api/cloze/sessions/${started.id}/answers`, { eventId: randomUUID(), position: 0, responses: { word: 'wrong' }, rating: 1, mistakeCount: 1 });
    assert.equal(first.status, 201);
    const reinforcement = await first.json() as any;
    assert.equal(reinforcement.current.kind, 'reinforcement');
    const second = await post(`/api/cloze/sessions/${started.id}/answers`, { eventId: randomUUID(), position: reinforcement.current.position, responses: { word: 'tregua' }, rating: 3, mistakeCount: 0 });
    assert.equal(second.status, 201);
    assert.equal(((await second.json()) as any).finished, true);
    assert.equal(await prisma.fsrsReview.count(), 1);
    assert.equal(await prisma.grammarObservation.count(), 1);
    assert.equal(((await (await fetch(`${base}/api/today`)).json()) as any).activeSession, null);
  } finally {
    await app?.close();
    if (oldUrl === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = oldUrl;
    await rm(directory, { recursive: true, force: true });
  }
});
