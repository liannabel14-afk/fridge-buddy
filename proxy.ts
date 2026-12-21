// 没登录访问页面就跳到登录页。这里只看有没有登录 cookie（快速的乐观检查），
// 会话是否真的有效由 /api/me 和页面里的 AuthGate 再确认。
import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/server/session-cookie";

const PUBLIC_PAGES = ["/login", "/reset-password"];

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC_PAGES.includes(pathname)) return NextResponse.next();
  if (!req.cookies.has(SESSION_COOKIE)) return NextResponse.redirect(new URL("/login", req.url));
  return NextResponse.next();
}

export const config = {
  // 跳过 API、Next 自己的静态文件和带扩展名的文件（图标等）
  matcher: ["/((?!api|_next/static|_next/image|.*\\.[\\w]+$).*)"],
};
