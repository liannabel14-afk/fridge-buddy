// PATCH：改自己的一样食物；DELETE：删自己的一样食物（issue #3）
// 别人的食物、或者自己已经不在那个冰箱里了，一律 404（不区分"不存在"和"不是你的"）
import { and, eq, inArray } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb, schema } from "@/db";
import { fail, json, readJson, sameOrigin } from "@/lib/server/http";
import { isUuid, parseItem, toItem } from "@/lib/server/items";
import { getSessionUser } from "@/lib/server/session";
import { frozenExpiry } from "@/lib/shelfLife";

type Ctx = { params: Promise<{ id: string }> };

/** 这样食物是我的，并且我还是它所在冰箱的成员 */
function mineWhere(itemId: string, userId: string) {
  const myFridges = getDb()
    .select({ id: schema.fridgeMembers.fridgeId })
    .from(schema.fridgeMembers)
    .where(eq(schema.fridgeMembers.userId, userId));
  return and(
    eq(schema.items.id, itemId),
    eq(schema.items.ownerId, userId),
    inArray(schema.items.fridgeId, myFridges),
  );
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  if (!sameOrigin(req)) return fail(403, "请求来源不对");
  const user = await getSessionUser();
  if (!user) return fail(401, "还没登录");
  const { id } = await params;
  if (!isUuid(id)) return fail(404, "找不到这样食物");
  const body = await readJson(req);
  const parsed = parseItem(body, true);
  if (!parsed.ok) return fail(400, parsed.error, parsed.field);
  const v = parsed.value;
  const db = getDb();
  // 从冷藏改成冷冻、又没传过期日期：按冷冻保质期表从修改当天算（issue #6）
  if (v.storage === "frozen" && body.expiry_date === undefined) {
    const [cur] = await db
      .select({ storage: schema.items.storage, category: schema.items.category })
      .from(schema.items)
      .where(mineWhere(id, user.id));
    if (cur && cur.storage !== "frozen") {
      v.expiryDate = frozenExpiry(v.category ?? cur.category, new Date().toISOString().slice(0, 10)) ?? null;
    }
  }
  const set = {
    ...(v.name !== undefined ? { name: v.name } : {}),
    ...(v.quantity !== undefined ? { quantity: v.quantity } : {}),
    ...(v.unit !== undefined ? { unit: v.unit } : {}),
    ...(v.storage !== undefined ? { storage: v.storage } : {}),
    ...(v.expiryDate !== undefined ? { expiryDate: v.expiryDate } : {}),
    ...(v.category !== undefined ? { category: v.category } : {}),
    ...(v.remind !== undefined ? { remind: v.remind } : {}),
  };
  // 改了过期日期，或者重新打开提醒：之前发过的提醒作废，新日期快到时再提醒一次
  if (v.expiryDate !== undefined || v.remind !== undefined) {
    const [cur] = await db
      .select({ expiryDate: schema.items.expiryDate, remind: schema.items.remind })
      .from(schema.items)
      .where(mineWhere(id, user.id));
    if (cur && ((v.expiryDate !== undefined && v.expiryDate !== cur.expiryDate) || (v.remind === true && !cur.remind))) {
      Object.assign(set, { remindedAt: null });
    }
  }
  const [row] = Object.keys(set).length
    ? await db.update(schema.items).set(set).where(mineWhere(id, user.id)).returning()
    : await db.select().from(schema.items).where(mineWhere(id, user.id));
  if (!row) return fail(404, "找不到这样食物，或者它不是你的");
  return json({ item: toItem(row) });
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  if (!sameOrigin(req)) return fail(403, "请求来源不对");
  const user = await getSessionUser();
  if (!user) return fail(401, "还没登录");
  const { id } = await params;
  if (!isUuid(id)) return fail(404, "找不到这样食物");
  const [row] = await getDb().delete(schema.items).where(mineWhere(id, user.id)).returning({ id: schema.items.id });
  if (!row) return fail(404, "找不到这样食物，或者它不是你的");
  return json({ ok: true });
}
