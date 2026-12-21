import type { Category, Storage } from "./types";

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

export function addMonths(iso: string, n: number): string {
  const d = parseISODate(iso);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return toISODate(d);
}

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

/** 冷冻默认保质期（月），PRD 2.4。其他类别返回 null（用户自己填） */
export const FROZEN_MONTHS: Record<Category, number | null> = {
  red_meat: 6,
  mince: 3,
  poultry: 9,
  fish: 3,
  seafood: 3,
  other: null,
};

/**
 * 把存放方式改成 storage 时，过期日期应该变成什么。
 * - 改成冷冻：肉禽鱼虾贝按表从 from（默认今天）算；其他类别清空
 * - 改成冷藏：保留原值让用户自己改
 */
export function expiryAfterStorageChange(
  storage: Storage,
  category: Category,
  current: string | undefined,
  from: string = today(),
): string | undefined {
  if (storage === "frozen") {
    const months = FROZEN_MONTHS[category];
    return months ? addMonths(from, months) : undefined;
  }
  return current;
}
