// Google 授权回来：
// 1. 这个 Google 账号登录过 → 直接登录
// 2. 没登录过，但同一个邮箱已经用密码注册过 → 绑定到这个账号（同一个人，不会变成两个账号）
// 3. 都没有 → 新建账号 + 个人冰箱，显示名默认用 Google 名字，跳到 /welcome 可以改
import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getDb, schema } from "@/db";
import { createUserWithPersonalFridge, findUserByEmail, isUniqueViolation } from "@/lib/server/accounts";
import { GOOGLE_COOKIE, exchangeGoogleCode, googleConfigured } from "@/lib/server/google";
import { MAX_NAME, appUrl } from "@/lib/server/http";
import { endOtherSessions, startSession } from "@/lib/server/session";

export async function GET(req: NextRequest) {
  const base = appUrl(req);
  const failTo = (code: string) => {
    const res = NextResponse.redirect(`${base}/login?error=${code}`);
    res.cookies.delete({ name: GOOGLE_COOKIE, path: "/api/auth/google" });
    return res;
  };
  if (!googleConfigured()) return failTo("google_not_configured");

  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const [savedState, verifier] = (req.cookies.get(GOOGLE_COOKIE)?.value ?? "").split(".");
  if (!code || !state || !savedState || state !== savedState || !verifier) return failTo("google_failed");

  let profile;
  try {
    profile = await exchangeGoogleCode(code, verifier, `${base}/api/auth/google/callback`);
  } catch (e) {
    console.error("[google] 登录失败", e);
    return failTo("google_failed");
  }
  if (!profile.email || !profile.emailVerified) return failTo("google_unverified");

  const db = getDb();
  let next = "/";
  let [user] = await db.select().from(schema.users).where(eq(schema.users.googleId, profile.sub)).limit(1);
  if (!user) {
    const existing = await findUserByEmail(profile.email);
    if (existing) {
      // 同一个邮箱：绑定 Google。如果这个邮箱的密码是没验证过邮箱就注册的，
      // 可能是别人抢先用你的邮箱注册的，为安全起见清掉旧密码、踢掉其他登录（以后可以用"忘记密码"重新设）。
      const unverified = !existing.emailVerifiedAt;
      [user] = await db
        .update(schema.users)
        .set({
          googleId: profile.sub,
          emailVerifiedAt: existing.emailVerifiedAt ?? new Date(),
          ...(unverified ? { passwordHash: null } : {}),
        })
        .where(eq(schema.users.id, existing.id))
        .returning();
      if (unverified) await endOtherSessions(user.id);
    } else {
      try {
        user = await createUserWithPersonalFridge({
          email: profile.email,
          displayName: [...(profile.name.trim() || profile.email.split("@")[0])].slice(0, MAX_NAME).join(""),
          googleId: profile.sub,
          emailVerifiedAt: new Date(),
        });
        next = "/welcome";
      } catch (e) {
        if (isUniqueViolation(e)) return failTo("google_failed");
        throw e;
      }
    }
  }

  await startSession(user.id);
  const res = NextResponse.redirect(`${base}${next}`);
  res.cookies.delete({ name: GOOGLE_COOKIE, path: "/api/auth/google" });
  return res;
}
