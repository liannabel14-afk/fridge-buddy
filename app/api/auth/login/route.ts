// 邮箱 + 密码登录。邮箱不存在和密码错误给同一个提示，不透露是哪个错。
import type { NextRequest } from "next/server";
import { findUserByEmail } from "@/lib/server/accounts";
import { dummyPasswordHash, verifyPassword } from "@/lib/server/crypto";
import { MAX_PASSWORD, fail, json, readJson, sameOrigin, str } from "@/lib/server/http";
import { startSession } from "@/lib/server/session";

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return fail(403, "请求来源不对");
  const body = await readJson(req);
  const email = str(body.email).trim();
  const password = str(body.password).slice(0, MAX_PASSWORD + 1);
  const user = email ? await findUserByEmail(email) : null;
  // 用户不存在或只用 Google 注册（没有密码）时也算一次哈希，响应时间不暴露邮箱是否存在
  const ok = await verifyPassword(password, user?.passwordHash ?? (await dummyPasswordHash()));
  if (!user?.passwordHash || !ok) return fail(401, "邮箱或密码不对");
  await startSession(user.id);
  return json({ ok: true });
}
