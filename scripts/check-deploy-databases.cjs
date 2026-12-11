// Validate the migration host without exposing the URL or credentials.
try {
  if (!process.env.DATABASE_URL) throw new Error('Brak DATABASE_URL.');
  const url = new URL(process.env.DATABASE_URL);
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error('Niepoprawny typ połączenia.');
  const host = url.hostname.replace('-pooler.', '.');
  const expectedHost = process.env.PRODUCTION_DATABASE_HOST;
  if (!expectedHost || !/^[a-zA-Z0-9][a-zA-Z0-9.-]*$/.test(expectedHost)) throw new Error('Brak lub niepoprawny host produkcyjnej bazy.');
  if (host !== expectedHost.toLowerCase().replace('-pooler.', '.')) throw new Error('Host produkcyjnej bazy różni się od hosta użytego przy testach.');
  console.log('Host produkcyjnej bazy jest zgodny z hostem sprawdzonym przy testach.');
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Niepoprawna konfiguracja baz.');
  process.exitCode = 1;
}
