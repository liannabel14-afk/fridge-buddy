// 设置页的"发一条试试"：给自己的所有设备发一条测试通知（issue #10）
import type { NextRequest } from "next/server";
import { fail, json, sameOrigin } from "@/lib/server/http";
import { pushReady, sendToUser } from "@/lib/server/push";
import { getSessionUser } from "@/lib/server/session";

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return fail(403, "请求来源不对");
  const user = await getSessionUser();
  if (!user) return fail(401, "还没登录");
  if (!pushReady()) return fail(503, "网站还没配置通知密钥，暂时发不了通知");
  const sent = await sendToUser(user.id, {
    title: "通知打开啦 🔔",
    body: "以后冰箱里的东西快过期时，会这样提醒你。",
    tag: "test",
  });
  if (sent === 0) return fail(404, "这台设备还没打开通知");
  return json({ sent });
}
