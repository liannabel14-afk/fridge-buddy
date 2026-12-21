// 冷冻保质期规则（PRD 2.4、issue #6）。前端（编辑面板、确认页）和服务端（/api/items）共用这一份。
// 这个文件不依赖别的文件，日期只做 YYYY-MM-DD 字符串运算，不受时区影响，可以直接用 node --test 测。
import type { Category, Storage } from "./types";

/**
 * 冷冻默认保质期（月）。2026-12-21 对照 safefood / FSA 核对过，都在建议范围内（见 issue #6）。
 * other 返回 null：用户自己填。
 */
export const FROZEN_MONTHS: Record<Category, number | null> = {
  red_meat: 6,
  mince: 3,
  poultry: 9,
  fish: 3,
  seafood: 3,
  other: null,
};

/** 类别的中文名（编辑面板里选） */
export const CATEGORY_NAME: Record<Category, string> = {
  red_meat: "整块肉",
  mince: "肉馅香肠",
  poultry: "禽类",
  fish: "鱼类",
  seafood: "虾贝类",
  other: "其他",
};

export const CATEGORY_ORDER: Category[] = ["other", "red_meat", "mince", "poultry", "fish", "seafood"];

function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate(); // m 是 1–12
}

/** YYYY-MM-DD 加 n 个月；目标月份没有这一天就取月底（8/31 + 6 个月 = 2/28 或闰年 2/29） */
export function addMonths(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  const nd = Math.min(d, daysInMonth(ny, nm));
  return `${String(ny).padStart(4, "0")}-${String(nm).padStart(2, "0")}-${String(nd).padStart(2, "0")}`;
}

/** 冷冻后的默认过期日期：从 from 起加表里的月数；other 返回 undefined */
export function frozenExpiry(category: Category, from: string): string | undefined {
  const months = FROZEN_MONTHS[category];
  return months ? addMonths(from, months) : undefined;
}

/**
 * 把存放方式改成 storage 时，过期日期应该变成什么。
 * - 改成冷冻：肉禽鱼虾贝按表从 from 算；other 清空让用户自己填
 *   from：新加的东西用购买日期，已经在冰箱里的东西用修改当天
 * - 改成冷藏：不动，保留原值
 */
export function expiryAfterStorageChange(
  storage: Storage,
  category: Category,
  current: string | undefined,
  from: string,
): string | undefined {
  if (storage === "frozen") return frozenExpiry(category, from);
  return current;
}
