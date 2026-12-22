// POST：上传小票或线上订单截图 OCR 出来的文字（JSON { text, today }），返回整理好的食物（issue #7）。只识别，不保存。
// 图片在手机上做 OCR，不上传到服务器。
import type { NextRequest } from "next/server";
import { fail, json, readJson, sameOrigin, str } from "@/lib/server/http";
import { isISODate } from "@/lib/dates";
import { MAX_TEXT, MIN_TEXT, ReceiptError, recognizeReceiptText } from "@/lib/server/receipt";
import { getSessionUser } from "@/lib/server/session";

export const maxDuration = 60;

const FAIL_MSG = "没认出来，请换张清楚的图或手动添加";

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return fail(403, "请求来源不对");
  const user = await getSessionUser();
  if (!user) return fail(401, "还没登录");
  const body = await readJson(req);
  const text = str(body.text).trim();
  if (text.length < MIN_TEXT) return fail(422, FAIL_MSG);
  if (text.length > MAX_TEXT) return fail(413, "文字太长了，这不像小票或订单");
  // 读不到购买日期时用用户手机上的"今天"（服务器在 UTC，英国夏令时半夜会差一天）
  const fallbackDate = isISODate(body.today) ? body.today : new Date().toISOString().slice(0, 10);
  try {
    const { purchaseDate, rows } = await recognizeReceiptText(text, fallbackDate);
    return json({ purchase_date: purchaseDate, rows });
  } catch (e) {
    if (e instanceof ReceiptError) {
      console.error("receipt:", e.message);
      return fail(502, FAIL_MSG);
    }
    console.error("receipt unexpected", e);
    return fail(500, FAIL_MSG);
  }
}
