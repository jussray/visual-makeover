// A proposal is exportable only for its own successful inspection and grant.
export function normalizeTarget(value) {
  try { const url = new URL(value.trim()); url.hash = ''; return url.href; }
  catch { return null; }
}
export function captureBinding(target, grant, now = Date.now()) {
  const url = normalizeTarget(target);
  if (!url || !grant?.id || !Number.isFinite(grant.expiresAt) || grant.expiresAt <= now) return null;
  if (new URL(url).origin !== grant.origin) return null;
  return { url, grantId: grant.id, origin: grant.origin, expiresAt: grant.expiresAt };
}
export function matchesBinding(binding, target, grant, now = Date.now()) {
  const current = captureBinding(target, grant, now);
  return !!binding && !!current && current.url === binding.url && current.grantId === binding.grantId &&
    current.origin === binding.origin && current.expiresAt === binding.expiresAt;
}
