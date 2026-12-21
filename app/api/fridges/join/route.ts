// POST：用邀请码加入共享冰箱（issue #4）。已经是成员也返回成功（status=already）
import type { NextRequest } from "next/server";
import { fail, json, readJson, sameOrigin, str } from "@/lib/server/http";
import { INVITE_CODE_RE, joinByCode, normalizeCode } from "@/lib/server/fridges";
import { getSessionUser } from "@/lib/server/session";

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return fail(403, "请求来源不对");
  const user = await getSessionUser();
  if (!user) return fail(401, "还没登录");
  const code = normalizeCode(str((await readJson(req)).code));
  if (!INVITE_CODE_RE.test(code)) return fail(404, "邀请码不存在", "code");
  const r = await joinByCode(user.id, code);
  if (r.status === "not_found") return fail(404, "邀请码不存在", "code");
  return json({ status: r.status, fridge_id: r.fridgeId });
}
