import type { NextRequest } from "next/server";
import { fail, json, sameOrigin } from "@/lib/server/http";
import { endSession } from "@/lib/server/session";

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return fail(403, "请求来源不对");
  await endSession();
  return json({ ok: true });
}
