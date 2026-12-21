// API 路由共用的小工具
import { NextResponse, type NextRequest } from "next/server";

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });
export const fail = (status: number, error: string, field?: string) =>
  NextResponse.json({ error, ...(field ? { field } : {}) }, { status });

/**
 * 防跨站请求：改数据的请求必须来自本站页面（Origin 和 Host 一致）。
 * 配合 SameSite=Lax 的 cookie，别的网站没法冒充用户提交表单。
 */
export function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host === (req.headers.get("x-forwarded-host") ?? req.headers.get("host"));
  } catch {
    return false;
  }
}

export async function readJson(req: NextRequest): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? body : {};
  } catch {
    return {};
  }
}

export const str = (v: unknown) => (typeof v === "string" ? v : "");

/** 网站的根地址：优先用环境变量 APP_URL（部署后填正式域名），没有就用当前请求的地址 */
export function appUrl(req: NextRequest): string {
  return (process.env.APP_URL || req.nextUrl.origin).replace(/\/$/, "");
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD = 8;
export const MAX_PASSWORD = 200;
export const MAX_NAME = 12;
