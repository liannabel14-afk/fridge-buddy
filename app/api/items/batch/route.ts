// POST：确认页一次存完所有行（issue #8）
// body: { key: 草稿 id（uuid）, fridge_id, rows: [...] }
// - 在一个事务里存：要么全存进去，要么一样都不存
// - 同一个 key 只存一次：第二次直接返回 already=true，不会重复保存
// - 某一行不合法时返回 400 和 row（从 0 开始的行号），前端标出是哪一行
import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb, schema } from "@/db";
import { fail, json, readJson, sameOrigin, str } from "@/lib/server/http";
import { isMember, isUuid, parseItem, toItem, type ItemFields } from "@/lib/server/items";
import { getSessionUser } from "@/lib/server/session";
import { frozenExpiry } from "@/lib/shelfLife";

const MAX_ROWS = 100;

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return fail(403, "请求来源不对");
  const user = await getSessionUser();
  if (!user) return fail(401, "还没登录");
  const body = await readJson(req);
  const key = str(body.key);
  const fridgeId = str(body.fridge_id);
  if (!isUuid(key)) return fail(400, "缺少保存编号", "key");
  if (!isUuid(fridgeId) || !(await isMember(user.id, fridgeId))) return fail(403, "你不在这个冰箱里，不能往里加东西");
  const rawRows = Array.isArray(body.rows) ? body.rows : [];
  if (rawRows.length === 0) return fail(400, "没有要保存的东西", "rows");
  if (rawRows.length > MAX_ROWS) return fail(400, `一次最多存 ${MAX_ROWS} 样`, "rows");

  const values: (typeof schema.items.$inferInsert)[] = [];
  for (let i = 0; i < rawRows.length; i++) {
    const r = rawRows[i] && typeof rawRows[i] === "object" ? (rawRows[i] as Record<string, unknown>) : {};
    const parsed = parseItem(r, false);
    if (!parsed.ok) return json({ error: `第 ${i + 1} 行：${parsed.error}`, row: i, field: parsed.field }, 400);
    const v = parsed.value as ItemFields;
    // 冷冻、又没传过期日期：按冷冻保质期表从购买日期算（issue #6）
    if (v.storage === "frozen" && r.expiry_date === undefined) {
      v.expiryDate = frozenExpiry(v.category, v.purchaseDate ?? new Date().toISOString().slice(0, 10)) ?? null;
    }
    values.push({
      fridgeId,
      ownerId: user.id,
      name: v.name,
      quantity: v.quantity,
      unit: v.unit,
      storage: v.storage,
      expiryDate: v.expiryDate,
      remind: v.remind && !!v.expiryDate,
      category: v.category,
      receiptText: v.receiptText,
      ...(v.purchaseDate ? { purchaseDate: v.purchaseDate } : {}),
    });
  }

  const result = await getDb().transaction(async (tx) => {
    // 先占住这个 key；已经存过就什么都不做
    const claimed = await tx
      .insert(schema.receiptSaves)
      .values({ id: key, userId: user.id, fridgeId, itemCount: values.length })
      .onConflictDoNothing()
      .returning({ id: schema.receiptSaves.id });
    if (claimed.length === 0) {
      const [prev] = await tx.select().from(schema.receiptSaves).where(eq(schema.receiptSaves.id, key));
      if (prev?.userId !== user.id) return { conflict: true as const };
      return { already: true as const, fridgeId: prev.fridgeId };
    }
    const rows = await tx.insert(schema.items).values(values).returning();
    return { already: false as const, fridgeId, items: rows.map(toItem) };
  });

  if ("conflict" in result) return fail(409, "保存编号冲突，请重新上传小票");
  if (result.already) return json({ already: true, fridge_id: result.fridgeId, items: [] });
  return json({ already: false, fridge_id: result.fridgeId, items: result.items }, 201);
}
