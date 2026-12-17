/** Test-only Cloud Tasks configuration; no credentials or real GCP resources. */
export function configureTestTaskSettings() {
  const values = { GOOGLE_CLOUD_PROJECT: 'test-project', TASKS_REGION: 'europe-west1', TASKS_QUEUE: 'test-queue', TASKS_WORKER_URL: 'https://worker.example', TASKS_INVOKER_SERVICE_ACCOUNT: 'tasks@test-project.iam.gserviceaccount.com' };
  const previous = Object.fromEntries(Object.keys(values).map(key => [key, process.env[key]]));
  Object.assign(process.env, values);
  return () => { for (const [key, value] of Object.entries(previous)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; } };
}
