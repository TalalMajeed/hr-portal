import { formatDate, formatDateTime, relativeDays } from "@/lib/format";

/**
 * A post that takes applications on a rolling basis has no closing date. It is stored as this
 * far-off date, so sorting and "is it still open" checks work without a special case.
 */
export const ROLLING_CLOSING = "2099-12-31T18:59:00.000Z";

export function isRolling(iso: string | null | undefined) {
  return !!iso && iso >= ROLLING_CLOSING;
}

/** "Rolling basis" or "Sun 17 Jan 2027", for tables. */
export function closingDate(iso: string) {
  return isRolling(iso) ? "Rolling basis" : formatDate(iso);
}

/** "open until filled" or "closes Sun 17 Jan 2027, 23:59 PKT (in 25 days)", inside a sentence. */
export function closingText(iso: string) {
  return isRolling(iso) ? "open until filled" : `closes ${formatDateTime(iso)} PKT (${relativeDays(iso)})`;
}
