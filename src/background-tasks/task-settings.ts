import type { CloudTasksSettings } from './cloud-tasks-publisher';

export function taskSettings(): CloudTasksSettings {
  const project = process.env.GOOGLE_CLOUD_PROJECT || '', region = process.env.TASKS_REGION || '', queue = process.env.TASKS_QUEUE || '', workerUrl = process.env.TASKS_WORKER_URL || '', invokerServiceAccount = process.env.TASKS_INVOKER_SERVICE_ACCOUNT || '';
  if (!/^[a-z0-9][a-z0-9-]*$/.test(project) || !/^[a-z0-9-]+$/.test(region) || !/^[a-zA-Z0-9_-]+$/.test(queue) || !/^https:\/\/[a-zA-Z0-9.-]+$/.test(workerUrl) || !/^[a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.iam\.gserviceaccount\.com$/.test(invokerServiceAccount)) throw new Error('Niepoprawna konfiguracja Cloud Tasks.');
  return { project, region, queue, workerUrl, invokerServiceAccount };
}

