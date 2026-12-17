import 'reflect-metadata';
import { Body, Controller, Module, Post } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AddressInfo } from 'node:net';
import { configureBodyParsing } from '../src/shared/body-parsing';

class TestController {
  answer(body: unknown) { return { received: body ?? null }; }
}
Controller('api/cloze/assignments')(TestController);
Post(':id/answers')(TestController.prototype, 'answer', Object.getOwnPropertyDescriptor(TestController.prototype, 'answer')!);
Body()(TestController.prototype, 'answer', 0);
class PhotoController { submit(body: { image?: string }) { return { size: body?.image?.length }; } }
Controller('api/lexical-senses')(PhotoController);
Post('photo-jobs')(PhotoController.prototype, 'submit', Object.getOwnPropertyDescriptor(PhotoController.prototype, 'submit')!);
Body()(PhotoController.prototype, 'submit', 0);
class TestModule {}
Module({ controllers: [TestController, PhotoController] })(TestModule);

test('photo upload parser does not suppress JSON body parsing for answers', async () => {
  const app = await NestFactory.create(TestModule, { logger: false });
  configureBodyParsing(app);
  await app.listen(0, '127.0.0.1');
  try {
    const base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
    const body = { eventId: '2f7141ad-7781-44db-8458-26c273ff486b', responses: { word: 'casa' }, rating: 4, mistakeCount: 0, advance: false };
    const response = await fetch(`${base}/api/cloze/assignments/test/answers`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    assert.deepEqual((await response.json()).received, body);
    const image = 'x'.repeat(150_000);
    const photo = await fetch(`${base}/api/lexical-senses/photo-jobs`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ image }) });
    assert.equal(photo.status, 201);
    assert.equal((await photo.json()).size, image.length);
    const oversized = await fetch(`${base}/api/cloze/assignments/test/answers`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ image }) });
    assert.equal(oversized.status, 413);
  } finally { await app.close(); }
});
