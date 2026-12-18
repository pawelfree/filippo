import { BackgroundResponseUnavailable } from '../exercise-generation/exercise-generator.port';

/** Never treat a corrupt checkpoint as a fresh request: that could duplicate an OpenAI call. */
export function verificationCheckpoint(value: string | null): any {
  if (value === null) return {};
  try {
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('invalid');
    const state = parsed as Record<string, unknown>;
    if (state.requests !== undefined && (!state.requests || typeof state.requests !== 'object' || Array.isArray(state.requests))) throw new Error('invalid');
    if (state.work !== undefined) {
      const work = state.work as any;
      if (!work || typeof work !== 'object' || (work.kind === 'review' ? !Array.isArray(work.ids) || !work.ids.length || work.ids.some((id: unknown) => typeof id !== 'string' || !id) : work.kind === 'repair' ? typeof work.id !== 'string' || !work.id || typeof work.hash !== 'string' || !work.hash : true)) throw new Error('invalid');
    }
    const requests = (state.requests || {}) as Record<string, any>;
    if (Object.keys(requests).length && !state.work) throw new Error('invalid');
    for (const entry of Object.values(requests)) {
      if (!entry || typeof entry !== 'object' || typeof entry.digest !== 'string' || !entry.digest || !['starting', 'pending', 'done'].includes(entry.status) || (entry.status !== 'starting' && (typeof entry.id !== 'string' || !entry.id)) || (entry.status === 'done' && (!entry.raw || typeof entry.raw !== 'object'))) throw new Error('invalid');
    }
    return state;
  } catch { throw new BackgroundResponseUnavailable('Nie można odczytać zapisanego stanu weryfikacji.'); }
}
