import { createTestDatabase, cleanupTestDatabase } from './helpers/neon-test-database';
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
  process.env.FILIPPO_DISABLE_BACKGROUND_GENERATION = '1';
  await createTestDatabase();
  let app: Awaited<ReturnType<typeof NestFactory.create>> | undefined;
  try {
    app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
    await app.listen(0, '127.0.0.1');
    const base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
    for (const path of ['/', '/cloze.html', '/taxonomy.html', '/api/lexical-senses?page=1', '/api/study/overview', '/api/study/statistics', '/api/cloze/assignments/active']) {
      const response = await fetch(`${base}${path}`);
      assert.equal(response.status, 200, path);
    }
    const fsrs = await (await fetch(`${base}/api/fsrs/config`)).json() as any;
    assert.equal(fsrs.effective.desiredRetention[3], 0.9);
    const update = await fetch(`${base}/api/fsrs/config`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ overrides: { desiredRetention: 0.92, enableShortTerm: false } }) });
    assert.equal(update.status, 200);
    assert.equal(((await update.json()) as any).effective.enableShortTerm, false);
    const invalid = await fetch(`${base}/api/fsrs/config`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ overrides: { desiredRetention: 2 } }) });
    assert.equal(invalid.status, 400);
    assert.equal(((await (await fetch(`${base}/api/fsrs/config`)).json()) as any).revision, 2);
    const today = await (await fetch(`${base}/api/today`)).json() as any;
    assert.equal(today.vocabularyCount, 0);
    assert.equal(today.activeAssignment, null);
    assert.equal(today.dueCount, 0);
    assert.equal(today.newCount, 0);
    const prisma = app.get(PrismaService);
    const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'tregua', definition: 'pausa', detailsJson: JSON.stringify({ definition_pl: 'przerwa w działaniach' }) } });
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
      for (let attempt = 0; attempt < 3000 && (dom.window.document.getElementById('cloze-start-submit') as HTMLButtonElement).disabled; attempt++) await new Promise((resolve) => setTimeout(resolve, 10));
      assert.equal(dom.window.document.getElementById('cloze-error')!.hidden, true, dom.window.document.getElementById('cloze-error')!.textContent || 'unexpected error');
      assert.equal((dom.window.document.getElementById('cloze-start-submit') as HTMLButtonElement).disabled, false);
    } finally { dom.window.close(); }
    const newScreen = new JSDOM(await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8'), { url: `${base}/cloze.html?start=new`, runScripts: 'outside-only' });
    let started: any;
    try {
      (newScreen.window as any).fetch = (path: string, options?: RequestInit) => fetch(`${base}${path}`, options);
      newScreen.window.eval(await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8'));
      newScreen.window.eval(await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
      for (let attempt = 0; attempt < 3000 && !newScreen.window.localStorage.getItem('filippo.cloze.assignment'); attempt++) await new Promise((resolve) => setTimeout(resolve, 10));
      assert.equal(newScreen.window.document.getElementById('cloze-error')!.hidden, true, newScreen.window.document.getElementById('cloze-error')!.textContent || 'unexpected error');
      const id = newScreen.window.localStorage.getItem('filippo.cloze.assignment');
      assert.ok(id, 'new shortcut starts an exercise through the real server');
      started = await (await fetch(`${base}/api/cloze/assignments/${id}`)).json();
      assert.equal(started.current.meaningPl, 'przerwa w działaniach');
    } finally { newScreen.window.close(); }
    const post = (path: string, data: unknown) => fetch(`${base}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
    assert.equal(((await (await fetch(`${base}/api/today`)).json()) as any).activeAssignment.id, started.id);
    const first = await post(`/api/cloze/assignments/${started.id}/answers`, { eventId: randomUUID(), position: 0, responses: { word: 'wrong' }, rating: 1, mistakeCount: 1 });
    assert.equal(first.status, 201);
    const afterFirst = await first.json() as any;
    assert.equal(afterFirst.finished, true);
    assert.equal(await prisma.fsrsReview.count(), 1);
    assert.equal(await prisma.grammarObservation.count(), 1);
    const state = await prisma.fsrsState.findFirstOrThrow({ where: { lexicalSenseId: sense.id } });
    const card = JSON.parse(state.schedulerData!);
    card.dueAt = new Date(Date.now() - 1000).toISOString();
    await prisma.fsrsState.update({ where: { id: state.id }, data: { dueAt: new Date(card.dueAt), schedulerData: JSON.stringify(card) } });
    const next = await (await post('/api/cloze/assignments', { mode: 'review' })).json() as any;
    assert.equal(next.current.exerciseId, started.current.exerciseId);
    const secondSense = await prisma.lexicalSense.create({ data: { lexicalItem: 'gatto', definition: 'animale' } });
    await prisma.clozeExercise.create({ data: { lexicalSenseId: secondSense.id, position: 1, contentJson: JSON.stringify({ ...exercise, lexical_sense_id: secondSense.id }) } });
    await new Promise((resolve) => setTimeout(resolve, 5));
    const second = await post(`/api/cloze/assignments/${next.id}/answers`, { eventId: randomUUID(), position: 0, responses: { word: 'tregua' }, rating: 3, mistakeCount: 0, advance: true, advanceMode: 'all' });
    assert.equal(second.status, 201);
    const secondResult = await second.json() as any;
    assert.equal(secondResult.finished, true);
    assert.ok(secondResult.next?.current);
    assert.equal(await prisma.fsrsReview.count(), 2);
    assert.equal(await prisma.grammarObservation.count(), 1);
    assert.equal(((await (await fetch(`${base}/api/today`)).json()) as any).activeAssignment.id, secondResult.next.id);
  } finally {
    await app?.close();
    await cleanupTestDatabase();
    if (oldUrl === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = oldUrl;
    await rm(directory, { recursive: true, force: true });
  }
});
