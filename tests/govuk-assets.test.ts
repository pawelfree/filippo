import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ServeStaticModule } from '@nestjs/serve-static';
import type { AddressInfo } from 'node:net';

@Module({ imports: [ServeStaticModule.forRoot(
  { rootPath: join(process.cwd(), 'dist', 'browser'), serveRoot: '/assets' },
  { rootPath: join(process.cwd(), 'public') },
)] })
class StaticAssetsModule {}

test('GOV.UK assets are built, served and linked from the application pages', async () => {
  const app = await NestFactory.create(StaticAssetsModule, { logger: false });
  try {
    await app.listen(0, '127.0.0.1');
    const port = (app.getHttpServer().address() as AddressInfo).port;
    const css = await fetch(`http://127.0.0.1:${port}/assets/govuk.css`);
    assert.equal(css.status, 200);
    assert.match(css.headers.get('content-type') || '', /text\/css/);
    const styles = await css.text();
    assert.match(styles, /\.govuk-button/);
    assert.doesNotMatch(styles, /GDS Transport/);
    const script = await fetch(`http://127.0.0.1:${port}/assets/govuk-init.js`);
    assert.equal(script.status, 200);
    assert.match(await script.text(), /govuk-frontend\.min\.js/);
    const vendor = await fetch(`http://127.0.0.1:${port}/assets/govuk-frontend.min.js`);
    assert.equal(vendor.status, 200);
    assert.match(vendor.headers.get('content-type') || '', /javascript/);
    for (const file of (await readdir('public')).filter((name) => name.endsWith('.html'))) {
      const html = await readFile(join('public', file), 'utf8');
      assert.match(html, /href="\/assets\/govuk\.css"/, file);
      for (const [, path] of html.matchAll(/href="(\/assets\/(?!govuk\.css)[^"\s]+\.css)"/g)) {
        const pageCss = await fetch(`http://127.0.0.1:${port}${path}`);
        assert.equal(pageCss.status, 200, `${file}: ${path}`);
        assert.match(pageCss.headers.get('content-type') || '', /text\/css/, path);
      }
      assert.match(html, /type="module" src="\/assets\/govuk-init\.js"/, file);
    }
  } finally { await app.close(); }
});


test('application styles draw visual values from GOV.UK tokens', async () => {
  for (const file of await readdir('src/styles/pages')) {
    if (!file.endsWith('.scss')) continue;
    const source = await readFile(join('src/styles/pages', file), 'utf8');
    assert.match(source, /@use "\.\.\/design-system" as govuk;/, file);
    assert.doesNotMatch(source, /#[0-9a-f]{3,8}\b/i, file);
    assert.doesNotMatch(source, /\b\d+(?:\.\d+)?(?:px|rem|em)\b/, file);
  }
});
