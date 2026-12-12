const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const { parse } = require('dotenv');
function file(path) { return fs.existsSync(path) ? parse(fs.readFileSync(path)) : {}; }
const production = process.env.DATABASE_URL || file('.env').DATABASE_URL;
const test = process.env.TEST_DATABASE_URL || file('.env.test.local').TEST_DATABASE_URL;
const direct = process.env.TEST_DATABASE_URL_UNPOOLED || file('.env.test.local').TEST_DATABASE_URL_UNPOOLED;
const host = value => new URL(value).hostname.replace('-pooler.', '.');
if (!production || !test || !direct || host(production) === host(test) || host(test) !== host(direct)) {
  console.error('Testy wymagają osobnej gałęzi Neon: skonfiguruj TEST_DATABASE_URL i TEST_DATABASE_URL_UNPOOLED w .env.test.local.');
  process.exit(1);
}
const guarded = new URL(test);
guarded.searchParams.set('schema', 'filippo_test_scope_required');
// Generators use mocked OpenAI responses in this suite; never inherit a real model selection.
const env = { ...process.env, NODE_ENV: 'test', OPENAI_MODEL: 'test-model', OPENAI_EXERCISE_MODEL: 'test-model', DATABASE_URL: guarded.toString(), TEST_DATABASE_URL: test, TEST_DATABASE_URL_UNPOOLED: direct, TEST_PRODUCTION_HOST: host(production) };
const selected = process.argv.slice(2);
const files = selected.length ? selected : fs.readdirSync('tests').filter(name => name.endsWith('.test.ts')).map(name => `tests/${name}`);
const result = spawnSync(process.execPath, ['--import', 'tsx', '--test', ...files], { stdio: 'inherit', env });
if (result.error) { console.error(result.error.message); process.exitCode = 1; } else process.exitCode = result.status ?? 1;
