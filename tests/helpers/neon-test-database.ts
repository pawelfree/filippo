import { readFile, readdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { config } from 'dotenv';
import { Client } from 'pg';
import { PrismaClient as BasePrismaClient } from '@prisma/client';
import { pgTestUrl } from './pg-test-url';

config({ path: '.env' });
config({ path: '.env.test.local' });
const productionUrl = process.env.DATABASE_URL;
const productionHost = process.env.TEST_PRODUCTION_HOST;
const testUrl = process.env.TEST_DATABASE_URL;
const directUrl = process.env.TEST_DATABASE_URL_UNPOOLED ? pgTestUrl(process.env.TEST_DATABASE_URL_UNPOOLED) : undefined;
const host = (value: string) => new URL(value).hostname.replace('-pooler.', '.');
let active: { name: string; previous?: string } | undefined;

export class PrismaClient extends BasePrismaClient {
  constructor() { super({ transactionOptions: { maxWait: 30_000, timeout: 120_000 } }); }
}

export function testObject(name: string): string {
  if (!active || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) throw new Error('Brak aktywnego schematu testowego.');
  return `"${active.name}"."${name}"`;
}

export async function createTestDatabase(): Promise<void> {
  if (active) throw new Error('Poprzedni schemat testowy nie został usunięty.');
  if (!testUrl || !directUrl || !productionUrl || host(testUrl) !== host(directUrl) || host(testUrl) === (productionHost || host(productionUrl))) {
    throw new Error('Skonfiguruj osobną gałąź testową Neon: TEST_DATABASE_URL i TEST_DATABASE_URL_UNPOOLED muszą wskazywać inny endpoint niż DATABASE_URL.');
  }
  const name = `test_${randomUUID().replace(/-/g, '')}`;
  const admin = new Client({ connectionString: directUrl });
  await admin.connect();
  try {
    await admin.query(`CREATE SCHEMA "${name}"`);
    try {
      await admin.query(`SET search_path TO "${name}"`);
      const root = resolve('prisma/postgres/migrations');
      const migrations = (await readdir(root, { withFileTypes: true })).filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
      for (const migration of migrations) await admin.query(await readFile(resolve(root, migration, 'migration.sql'), 'utf8'));
    } catch (error) {
      await admin.query(`DROP SCHEMA "${name}" CASCADE`);
      throw error;
    }
  } finally { await admin.end(); }
  const url = new URL(testUrl);
  url.searchParams.set('schema', name);
  active = { name, previous: process.env.DATABASE_URL };
  process.env.DATABASE_URL = url.toString();
}

export async function cleanupTestDatabase(): Promise<void> {
  if (!active || !directUrl) return;
  const { name, previous } = active;
  if (previous === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = previous;
  const admin = new Client({ connectionString: directUrl });
  await admin.connect();
  try { await admin.query(`DROP SCHEMA "${name}" CASCADE`); active = undefined; }
  finally { await admin.end(); }
}
