// 把 AI 整理出来的 JSON 变成确认页的行（issue #7 和线上订单截图）。纯函数，方便测试。
import { isISODate } from "./dates.ts";
import { frozenExpiry } from "./shelfLife.ts";
import type { Category, ItemDraft } from "./types";

export const CATEGORIES: Category[] = ["red_meat", "mince", "poultry", "fish", "seafood", "other"];

/**
 * 把模型返回的 JSON 整理成确认页的行；不合法的行丢掉，日期读不到用 fallbackDate。
 * 线上订单里的冷冻食品直接放冷冻，并按 PRD 2.4 的表填过期日期；纸质小票一律默认冷藏。
 */
export function toDraftRows(raw: unknown, fallbackDate: string): { purchaseDate: string; rows: ItemDraft[] } {
  const obj = (raw && typeof raw === "object" ? raw : {}) as { source?: unknown; purchase_date?: unknown; items?: unknown };
  const purchaseDate = isISODate(obj.purchase_date) ? obj.purchase_date : fallbackDate;
  const isOrder = obj.source === "order";
  const list = Array.isArray(obj.items) ? obj.items : [];
  const rows: ItemDraft[] = [];
  for (const r of list) {
    if (!r || typeof r !== "object") continue;
    const it = r as Record<string, unknown>;
    const name = typeof it.name === "string" ? it.name.trim().slice(0, 40) : "";
    if (!name) continue;
    const q = typeof it.quantity === "number" && Number.isFinite(it.quantity) && it.quantity > 0 ? it.quantity : 1;
    const unit = typeof it.unit === "string" ? it.unit.trim().slice(0, 10) : "";
    const receipt = typeof it.receipt_text === "string" ? it.receipt_text.trim().slice(0, 200) : "";
    const category = CATEGORIES.includes(it.category as Category) ? (it.category as Category) : "other";
    const storage = isOrder && it.frozen === true ? "frozen" : "chilled";
    const expiry = storage === "frozen" ? frozenExpiry(category, purchaseDate) : undefined;
    rows.push({
      name,
      quantity: Math.min(Math.round(q * 100) / 100 || 1, 9999),
      ...(unit ? { unit } : {}),
      ...(receipt ? { receipt_text: receipt } : {}),
      category,
      storage,
      purchase_date: purchaseDate,
      ...(expiry ? { expiry_date: expiry } : {}),
    });
  }
  return { purchaseDate, rows };
}
