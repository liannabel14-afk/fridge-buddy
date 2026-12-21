// 食物（issue #3）：校验、权限检查、数据库行 → 前端 Item
import { and, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { Category, Item, Storage } from "@/lib/types";

export const MAX_ITEM_NAME = 40;
export const MAX_UNIT = 10;
export const MAX_QUANTITY = 9999;

const CATEGORIES: Category[] = ["red_meat", "mince", "poultry", "fish", "seafood", "other"];
const STORAGES: Storage[] = ["chilled", "frozen"];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (s: string) => UUID_RE.test(s);

/** 真实存在的日期 YYYY-MM-DD（2 月 30 日这种不算） */
export function isISODate(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [y, m, d] = v.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

type ItemRow = typeof schema.items.$inferSelect;

export function toItem(r: ItemRow): Item {
  return {
    id: r.id,
    fridge_id: r.fridgeId,
    owner_id: r.ownerId,
    name: r.name,
    ...(r.receiptText ? { receipt_text: r.receiptText } : {}),
    category: r.category,
    quantity: Number(r.quantity),
    ...(r.unit ? { unit: r.unit } : {}),
    storage: r.storage,
    purchase_date: r.purchaseDate,
    ...(r.expiryDate ? { expiry_date: r.expiryDate } : {}),
    ...(r.remind ? { remind: true } : {}),
  };
}

export interface ItemFields {
  name: string;
  quantity: number;
  unit: string | null;
  storage: Storage;
  expiryDate: string | null;
  category: Category;
  receiptText: string | null;
  purchaseDate: string | null;
  remind: boolean;
}

type Parsed = { ok: true; value: ItemFields } | { ok: false; error: string; field: string };

/**
 * 校验前端传来的一条食物。编辑时（partial）只校验传了的字段，没传的字段不在结果里改。
 * 名称、数量、存放方式新增时必填；单位、过期日期可以不填（传空字符串或 null 表示清空）。
 */
export function parseItem(b: Record<string, unknown>, partial: boolean): { ok: true; value: Partial<ItemFields> } | Parsed {
  const out: Partial<ItemFields> = {};
  const has = (k: string) => b[k] !== undefined;

  if (!partial || has("name")) {
    const name = typeof b.name === "string" ? b.name.trim() : "";
    if (!name) return { ok: false, error: "写一下这是什么食物", field: "name" };
    if ([...name].length > MAX_ITEM_NAME) return { ok: false, error: `名称最多 ${MAX_ITEM_NAME} 个字`, field: "name" };
    out.name = name;
  }
  if (!partial || has("quantity")) {
    const q = typeof b.quantity === "number" ? b.quantity : typeof b.quantity === "string" ? Number(b.quantity) : NaN;
    if (!Number.isFinite(q) || q <= 0) return { ok: false, error: "数量要大于 0", field: "quantity" };
    if (q > MAX_QUANTITY) return { ok: false, error: `数量最多 ${MAX_QUANTITY}`, field: "quantity" };
    out.quantity = Math.round(q * 100) / 100 || 0.01;
  }
  if (!partial || has("unit")) {
    const unit = typeof b.unit === "string" ? b.unit.trim() : "";
    if ([...unit].length > MAX_UNIT) return { ok: false, error: `单位最多 ${MAX_UNIT} 个字`, field: "unit" };
    out.unit = unit || null;
  }
  if (!partial || has("storage")) {
    const s = b.storage ?? (partial ? undefined : "chilled");
    if (!STORAGES.includes(s as Storage)) return { ok: false, error: "存放方式只能是冷藏或冷冻", field: "storage" };
    out.storage = s as Storage;
  }
  if (!partial || has("expiry_date")) {
    const e = b.expiry_date;
    if (e === null || e === "" || e === undefined) out.expiryDate = null;
    else if (!isISODate(e)) return { ok: false, error: "过期日期格式不对", field: "expiry_date" };
    else out.expiryDate = e;
  }
  if (!partial || has("remind")) {
    if (b.remind !== undefined && typeof b.remind !== "boolean") return { ok: false, error: "提醒开关不对", field: "remind" };
    out.remind = b.remind === true;
  }
  // 没有过期日期就没法提醒
  if (out.expiryDate === null) out.remind = false;
  if (!partial || has("category")) {
    const c = b.category ?? "other";
    if (!CATEGORIES.includes(c as Category)) return { ok: false, error: "类别不对", field: "category" };
    out.category = c as Category;
  }
  if (!partial) {
    // 只在新增时接收：小票原文、购买日期（不传就是今天）
    const rt = typeof b.receipt_text === "string" ? b.receipt_text.trim().slice(0, 200) : "";
    out.receiptText = rt || null;
    const p = b.purchase_date;
    if (p === undefined || p === null || p === "") out.purchaseDate = null;
    else if (!isISODate(p)) return { ok: false, error: "购买日期格式不对", field: "purchase_date" };
    else out.purchaseDate = p;
  }
  return { ok: true, value: out };
}

/** 用户是不是这个冰箱的成员 */
export async function isMember(userId: string, fridgeId: string): Promise<boolean> {
  const [row] = await getDb()
    .select({ u: schema.fridgeMembers.userId })
    .from(schema.fridgeMembers)
    .where(and(eq(schema.fridgeMembers.fridgeId, fridgeId), eq(schema.fridgeMembers.userId, userId)))
    .limit(1);
  return !!row;
}

/** 用户所有冰箱里的全部食物（包括室友的） */
export async function listItemsForUser(userId: string): Promise<Item[]> {
  const db = getDb();
  const mine = db
    .select({ id: schema.fridgeMembers.fridgeId })
    .from(schema.fridgeMembers)
    .where(eq(schema.fridgeMembers.userId, userId));
  const rows = await db
    .select()
    .from(schema.items)
    .where(inArray(schema.items.fridgeId, mine))
    .orderBy(schema.items.createdAt);
  return rows.map(toItem);
}
