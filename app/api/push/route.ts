// 手机通知订阅（issue #10）
// GET：公钥（浏览器订阅时要用）；POST：保存这台设备的订阅；DELETE：这台设备不再收通知
import { and, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb, schema } from "@/db";
import { fail, json, readJson, sameOrigin, str } from "@/lib/server/http";
import { getSessionUser } from "@/lib/server/session";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return fail(401, "还没登录");
  return json({ publicKey: process.env.VAPID_PUBLIC_KEY || null });
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return fail(403, "请求来源不对");
  const user = await getSessionUser();
  if (!user) return fail(401, "还没登录");
  const body = await readJson(req);
  const endpoint = str(body.endpoint);
  const keys = (body.keys && typeof body.keys === "object" ? body.keys : {}) as Record<string, unknown>;
  const p256dh = str(keys.p256dh);
  const auth = str(keys.auth);
  if (!/^https:\/\//.test(endpoint) || endpoint.length > 1000 || !p256dh || !auth || p256dh.length > 200 || auth.length > 100) {
    return fail(400, "通知订阅信息不对");
  }
  // 同一台设备换了账号登录：订阅归新账号
  await getDb()
    .insert(schema.pushSubscriptions)
    .values({ endpoint, userId: user.id, p256dh, auth })
    .onConflictDoUpdate({ target: schema.pushSubscriptions.endpoint, set: { userId: user.id, p256dh, auth } });
  return json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  if (!sameOrigin(req)) return fail(403, "请求来源不对");
  const user = await getSessionUser();
  if (!user) return fail(401, "还没登录");
  const endpoint = str((await readJson(req)).endpoint);
  await getDb()
    .delete(schema.pushSubscriptions)
    .where(and(eq(schema.pushSubscriptions.endpoint, endpoint), eq(schema.pushSubscriptions.userId, user.id)));
  return json({ ok: true });
}
