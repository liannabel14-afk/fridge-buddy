// 每天早上 8 点（英国时间）由 Vercel Schedules 调用一次，发快过期提醒（issue #10）
// 这个地址是公开的，所以必须带 CRON_SECRET：Vercel 会自动加 Authorization: Bearer <CRON_SECRET>
import type { NextRequest } from "next/server";
import { runReminders } from "@/lib/server/reminders";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const result = await runReminders();
  console.log("[reminders]", JSON.stringify(result));
  return Response.json(result);
}
