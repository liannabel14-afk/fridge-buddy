// GET：当前用户所有冰箱里的食物；POST：往自己是成员的冰箱里加一样食物（issue #3）
import type { NextRequest } from "next/server";
import { getDb, schema } from "@/db";
import { fail, json, readJson, sameOrigin, str } from "@/lib/server/http";
import { isMember, isUuid, listItemsForUser, parseItem, toItem, type ItemFields } from "@/lib/server/items";
import { getSessionUser } from "@/lib/server/session";
import { frozenExpiry } from "@/lib/shelfLife";

const serverToday = () => new Date().toISOString().slice(0, 10);

export async function GET() {
  const user = await getSessionUser();
  if (!user) return fail(401, "还没登录");
  return json({ items: await listItemsForUser(user.id) });
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return fail(403, "请求来源不对");
  const user = await getSessionUser();
  if (!user) return fail(401, "还没登录");
  const body = await readJson(req);
  const fridgeId = str(body.fridge_id);
  // 不是成员和冰箱不存在给同样的回答，不泄露别人冰箱的 id 是否存在
  if (!isUuid(fridgeId) || !(await isMember(user.id, fridgeId))) return fail(403, "你不在这个冰箱里，不能往里加东西");
  const parsed = parseItem(body, false);
  if (!parsed.ok) return fail(400, parsed.error, parsed.field);
  const v = parsed.value as ItemFields;
  // 冷冻、又没传过期日期（不是传了空）：按冷冻保质期表从购买日期算（issue #6）
  if (v.storage === "frozen" && body.expiry_date === undefined) {
    v.expiryDate = frozenExpiry(v.category, v.purchaseDate ?? serverToday()) ?? null;
  }
  const [row] = await getDb()
    .insert(schema.items)
    .values({
      fridgeId,
      ownerId: user.id, // owner 永远是当前用户，不看前端传的
      name: v.name,
      quantity: v.quantity,
      unit: v.unit,
      storage: v.storage,
      expiryDate: v.expiryDate,
      remind: v.remind && !!v.expiryDate,
      category: v.category,
      receiptText: v.receiptText,
      ...(v.purchaseDate ? { purchaseDate: v.purchaseDate } : {}),
    })
    .returning();
  return json({ item: toItem(row) }, 201);
}
