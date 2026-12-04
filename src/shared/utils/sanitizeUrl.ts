/** Restricts user/CMS external URLs to safe HTTP(S), mailto, or local relative paths. */
export function sanitizeUrl(rawUrl?: string | null): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;

  try {
    const parsed = new URL(trimmed);
    if (['http:', 'https:', 'mailto:'].includes(parsed.protocol)) {
      return trimmed;
    }
  } catch {
    // Reject invalid or script-injected protocols such as javascript: or data:
  }
  return '';
}
