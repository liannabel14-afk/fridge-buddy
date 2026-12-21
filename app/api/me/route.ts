// 当前用户和他能看到的冰箱；PATCH 改显示名
import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb, schema } from "@/db";
import { listMyFridges } from "@/lib/server/accounts";
import { MAX_NAME, fail, json, readJson, sameOrigin, str } from "@/lib/server/http";
import { getSessionUser } from "@/lib/server/session";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return fail(401, "还没登录");
  return json({
    user: { id: user.id, email: user.email, display_name: user.displayName },
    fridges: await listMyFridges(user.id),
  });
}

export async function PATCH(req: NextRequest) {
  if (!sameOrigin(req)) return fail(403, "请求来源不对");
  const user = await getSessionUser();
  if (!user) return fail(401, "还没登录");
  const displayName = str((await readJson(req)).displayName).trim();
  if (!displayName) return fail(400, "填一个名字，室友才知道东西是谁的", "displayName");
  if ([...displayName].length > MAX_NAME) return fail(400, `名字最多 ${MAX_NAME} 个字`, "displayName");
  await getDb().update(schema.users).set({ displayName }).where(eq(schema.users.id, user.id));
  return json({ ok: true });
}
