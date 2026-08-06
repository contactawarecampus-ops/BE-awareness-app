/** True when Postgres is on this machine (safe for TypeORM sync / boot seed). */
export function isLocalDbHost(host: string | undefined | null): boolean {
  const normalized = (host ?? 'localhost').trim().toLowerCase();
  return (
    normalized === 'localhost' ||
    normalized === '127.0.0.1' ||
    normalized === '::1'
  );
}
