// pg currently treats these aliases as verify-full; make that behavior explicit
// before the driver's next major release changes their meaning.
export function pgTestUrl(value: string): string {
  const url = new URL(value);
  if (url.searchParams.get('uselibpqcompat') !== 'true' &&
      ['prefer', 'require', 'verify-ca'].includes(url.searchParams.get('sslmode') ?? '')) {
    url.searchParams.set('sslmode', 'verify-full');
    return url.toString();
  }
  return value;
}
