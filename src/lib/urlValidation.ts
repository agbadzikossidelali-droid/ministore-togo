/**
 * Validates public image URLs stored in Firestore (logos, banners, product images).
 * Allows empty string, trusted local app assets under `/assets/`, and strict `https://` URLs.
 * Rejects `http://`, `javascript:`, `data:`, and path traversal segments (`..`).
 */
export function isValidPublicImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.length > 1000) return false;
  if (trimmed.includes('..')) return false;
  if (/^\/assets\/[a-zA-Z0-9._/-]+$/.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
