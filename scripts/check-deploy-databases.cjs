// Validate the migration target and test isolation without printing connection strings.
const names = ['DATABASE_URL', 'DATABASE_URL_UNPOOLED', 'TEST_DATABASE_URL', 'TEST_DATABASE_URL_UNPOOLED'];
function identity(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Brak ${name}.`);
  const url = new URL(value);
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error(`Niepoprawny typ połączenia: ${name}.`);
  const host = url.hostname.replace('-pooler.', '.');
  return { host, database: `${host}:${url.port || '5432'}${url.pathname}` };
}
try {
  const [app, migration, test, testDirect] = names.map(identity);
  if (app.database !== migration.database) throw new Error('Połączenia aplikacji i migracji nie wskazują tej samej bazy.');
  if (test.database !== testDirect.database) throw new Error('Połączenia testowe nie wskazują tej samej bazy.');
  if (app.host === test.host) throw new Error('Testy wymagają oddzielnej gałęzi bazy.');
  console.log('Połączenia bazy i migracji są zgodne; testy używają osobnej gałęzi.');
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Niepoprawna konfiguracja baz.');
  process.exitCode = 1;
}
