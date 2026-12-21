// 点"用 Google 登录"：跳到 Google 授权页。state 和 PKCE 校验码放在 10 分钟有效的 httpOnly cookie 里。
import { NextResponse, type NextRequest } from "next/server";
import { GOOGLE_COOKIE, createGoogleRequest, googleConfigured } from "@/lib/server/google";
import { appUrl } from "@/lib/server/http";

export function GET(req: NextRequest) {
  const base = appUrl(req);
  if (!googleConfigured()) return NextResponse.redirect(`${base}/login?error=google_not_configured`);
  const { url, state, verifier } = createGoogleRequest(`${base}/api/auth/google/callback`);
  const res = NextResponse.redirect(url);
  res.cookies.set(GOOGLE_COOKIE, `${state}.${verifier}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth/google",
    maxAge: 600,
  });
  return res;
}
