// 邮箱注册：邮箱 + 密码（至少 8 位）+ 显示名。成功后自动登录，并且已经建好了个人冰箱。
import type { NextRequest } from "next/server";
import { createUserWithPersonalFridge, findUserByEmail, isUniqueViolation } from "@/lib/server/accounts";
import { hashPassword } from "@/lib/server/crypto";
import { EMAIL_RE, MAX_NAME, MAX_PASSWORD, MIN_PASSWORD, fail, json, readJson, sameOrigin, str } from "@/lib/server/http";
import { startSession } from "@/lib/server/session";

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return fail(403, "请求来源不对");
  const body = await readJson(req);
  const email = str(body.email).trim();
  const password = str(body.password);
  const displayName = str(body.displayName).trim();

  if (!EMAIL_RE.test(email)) return fail(400, "邮箱格式不对，再看一眼", "email");
  if (password.length < MIN_PASSWORD) return fail(400, `密码至少 ${MIN_PASSWORD} 位`, "password");
  if (password.length > MAX_PASSWORD) return fail(400, "密码太长了", "password");
  if (!displayName) return fail(400, "填一个名字，室友才知道东西是谁的", "displayName");
  if ([...displayName].length > MAX_NAME) return fail(400, `名字最多 ${MAX_NAME} 个字`, "displayName");

  const taken = "这个邮箱已经注册过了，直接登录吧（忘了密码可以重设）";
  if (await findUserByEmail(email)) return fail(409, taken, "email");
  try {
    const user = await createUserWithPersonalFridge({
      email,
      displayName,
      passwordHash: await hashPassword(password),
    });
    await startSession(user.id);
    return json({ ok: true }, 201);
  } catch (e) {
    if (isUniqueViolation(e)) return fail(409, taken, "email");
    throw e;
  }
}
