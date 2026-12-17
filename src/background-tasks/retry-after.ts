/** Return a bounded retry delay from an HTTP Retry-After value, if present. */
export function retryAfterMs(value: string | null, now = Date.now()): number | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  const delay = /^\d+$/.test(trimmed) ? Number(trimmed) * 1000 : Date.parse(trimmed) - now;
  if (!Number.isFinite(delay) || delay < 0) return undefined;
  return Math.min(30 * 60_000, Math.max(1000, delay));
}
