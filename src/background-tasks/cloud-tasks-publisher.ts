import type { TaskPublisher } from './task-outbox';

export interface CloudTasksSettings {
  project: string;
  region: string;
  queue: string;
  workerUrl: string;
  invokerServiceAccount: string;
}

/** Cloud Run's metadata service supplies the runtime identity without persisting keys. */
export class CloudTasksPublisher implements TaskPublisher {
  constructor(private readonly settings: CloudTasksSettings, private readonly request: typeof fetch = fetch) {}
  async publish(id: string, availableAt: Date): Promise<void> {
    if (!/^[a-zA-Z0-9_-]+$/.test(id)) throw new Error('Invalid outbox id');
    const tokenResponse = await this.request('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token', { headers: { 'Metadata-Flavor': 'Google' }, signal: AbortSignal.timeout(10_000) });
    if (!tokenResponse.ok) throw new Error('Metadata token unavailable');
    const token = await tokenResponse.json() as { access_token?: string };
    if (!token.access_token) throw new Error('Metadata token unavailable');
    const { project, region, queue, workerUrl, invokerServiceAccount } = this.settings;
    const parent = `projects/${project}/locations/${region}/queues/${queue}`;
    const response = await this.request(`https://cloudtasks.googleapis.com/v2/${parent}/tasks`, {
      method: 'POST', headers: { authorization: `Bearer ${token.access_token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ task: {
        name: `${parent}/tasks/${id}`,
        scheduleTime: availableAt.toISOString(),
        httpRequest: { httpMethod: 'POST', url: `${workerUrl.replace(/\/$/, '')}/internal/tasks/execute`, headers: { 'Content-Type': 'application/json' }, body: Buffer.from(JSON.stringify({ outboxId: id })).toString('base64'), oidcToken: { serviceAccountEmail: invokerServiceAccount, audience: workerUrl.replace(/\/$/, '') } },
      } }), signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok && response.status !== 409) throw new Error(`Cloud Tasks publication failed (${response.status})`);
  }
}
