import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pgTestUrl } from './helpers/pg-test-url';

test('test PostgreSQL URLs retain full certificate verification and other parameters', () => {
  for (const mode of ['prefer', 'require', 'verify-ca']) {
    const url = new URL(pgTestUrl(`postgresql://user:pass@test.example/db?sslmode=${mode}&channel_binding=require`));
    assert.equal(url.searchParams.get('sslmode'), 'verify-full');
    assert.equal(url.searchParams.get('channel_binding'), 'require');
  }
  for (const query of ['sslmode=verify-full', 'sslmode=disable', 'sslmode=require&uselibpqcompat=true', '']) {
    const value = `postgresql://user:pass@test.example/db?${query}`;
    assert.equal(pgTestUrl(value), value);
  }
});
