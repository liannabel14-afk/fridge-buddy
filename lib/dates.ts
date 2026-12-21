/** 本地日期 → YYYY-MM-DD */
export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseISODate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function today(): string {
  return toISODate(new Date());
}

export function addDays(iso: string, n: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

export { addMonths } from "./shelfLife";

/** 12月20日 */
export function formatCN(iso: string): string {
  const d = parseISODate(iso);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

/** 12/24 */
export function formatShort(iso: string): string {
  const d = parseISODate(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export function daysAgo(iso: string): number {
  const ms = parseISODate(today()).getTime() - parseISODate(iso).getTime();
  return Math.round(ms / 86400000);
}

/** 今天 / 昨天 / N 天前 */
export function relativeLabel(iso: string): string {
  const n = daysAgo(iso);
  if (n <= 0) return "今天";
  if (n === 1) return "昨天";
  return `${n} 天前`;
}
