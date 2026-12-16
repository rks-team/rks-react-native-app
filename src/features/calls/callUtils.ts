import type { Attachment, DailyCall } from '@/api/types';
import type { IconName } from '@/components/ui';
import { formatRupees } from '@/lib/format';

/** Responses use `id` (and `_id` on unlocked items): api-contract §0.6. */
export function callId(c: Pick<DailyCall, 'id' | '_id'>): string {
  return c.id ?? c._id ?? '';
}

/** Public web page of a call (the website's /daily-calls/:id route, as in the 1.19 app). */
export function callWebUrl(c: Pick<DailyCall, 'id' | '_id'>): string {
  return `https://rajeshkumarsodhani.com/daily-calls/${callId(c)}`;
}

/** "Title\nlink": the text the 1.19 app's Copy Link put on the clipboard. */
export function callShareText(c: Pick<DailyCall, 'id' | '_id' | 'title'>): string {
  return `${c.title}\n${callWebUrl(c)}`;
}

export function isFree(c: Pick<DailyCall, 'price'>): boolean {
  return !c.price || c.price <= 0;
}

/** "₹499 + GST" (flows §6.1). The final amount always comes from /payment/quote. */
export function unlockLabel(c: Pick<DailyCall, 'price'>): string {
  return `Unlock for ${formatRupees(c.price)} + GST`;
}

export type AttachmentKind = 'image' | 'pdf' | 'doc' | 'file';

export function attachmentKind(a: Attachment): AttachmentKind {
  const t = (a.fileType || '').toLowerCase();
  const name = (a.fileName || a.filePath || '').toLowerCase();
  if (t.startsWith('image/') || /\.(png|jpe?g|gif|webp)$/.test(name)) return 'image';
  if (t === 'application/pdf' || name.endsWith('.pdf')) return 'pdf';
  if (t.includes('word') || /\.docx?$/.test(name)) return 'doc';
  return 'file';
}

export const ATTACHMENT_ICON: Record<AttachmentKind, IconName> = {
  image: 'image-outline',
  pdf: 'document-text-outline',
  doc: 'document-outline',
  file: 'attach-outline',
};
