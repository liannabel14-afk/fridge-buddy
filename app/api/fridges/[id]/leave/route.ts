// POST：退出共享冰箱（issue #5）。我在里面的食物一起删；最后一个人退出时冰箱也删掉
import type { NextRequest } from "next/server";
import { fail, json, sameOrigin } from "@/lib/server/http";
import { leaveFridge } from "@/lib/server/fridges";
import { isUuid } from "@/lib/server/items";
import { getSessionUser } from "@/lib/server/session";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return fail(403, "请求来源不对");
  const user = await getSessionUser();
  if (!user) return fail(401, "还没登录");
  const { id } = await params;
  if (!isUuid(id)) return fail(404, "你不在这个冰箱里");
  const r = await leaveFridge(user.id, id);
  if (r.status === "not_member") return fail(404, "你不在这个冰箱里");
  if (r.status === "personal") return fail(400, "个人冰箱不能退出");
  return json({ deleted_items: r.deletedItems, fridge_deleted: r.fridgeDeleted });
}
