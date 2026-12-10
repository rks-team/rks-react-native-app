import { env } from '@/config/env';

/**
 * URL for a file the backend serves (api-contract §0.1).
 * - `http(s)://…` is used as-is.
 * - Multer paths may be absolute server paths (`/srv/app/uploads/x.pdf`) or relative (`uploads/x.pdf`):
 *   take the part after the last `uploads/`, else the basename, and serve it from `<origin>/uploads/`.
 * - Other root-relative paths (`/something.png`) are prefixed with the origin.
 */
export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const value = path.trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  const normalized = value.replace(/\\/g, '/');
  const idx = normalized.lastIndexOf('uploads/');
  if (idx >= 0) return `${env.uploadsUrl}/${normalized.slice(idx + 'uploads/'.length)}`;
  if (normalized.startsWith('/')) return `${env.backendOrigin}${normalized}`;
  const base = normalized.split('/').pop() ?? normalized;
  return `${env.uploadsUrl}/${base}`;
}
