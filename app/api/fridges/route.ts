// POST：新建共享冰箱（issue #4）
import type { NextRequest } from "next/server";
import { fail, json, readJson, sameOrigin, str } from "@/lib/server/http";
import { MAX_FRIDGE_NAME, createSharedFridge } from "@/lib/server/fridges";
import { getSessionUser } from "@/lib/server/session";

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return fail(403, "请求来源不对");
  const user = await getSessionUser();
  if (!user) return fail(401, "还没登录");
  const name = str((await readJson(req)).name).trim();
  if (!name) return fail(400, "给冰箱起个名字，比如\u201cBethnal 合租冰箱\u201d", "name");
  if ([...name].length > MAX_FRIDGE_NAME) return fail(400, `名字最多 ${MAX_FRIDGE_NAME} 个字`, "name");
  return json({ fridge: await createSharedFridge(user.id, name) }, 201);
}
