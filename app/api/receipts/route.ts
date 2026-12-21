// POST：上传一张小票图片（multipart 字段 image），返回识别出的食物（issue #7）。只识别，不保存。
import type { NextRequest } from "next/server";
import { fail, json, sameOrigin } from "@/lib/server/http";
import { isISODate } from "@/lib/server/items";
import { IMAGE_TYPES, MAX_IMAGE_BYTES, ReceiptError, recognizeReceipt, type ImageType } from "@/lib/server/receipt";
import { getSessionUser } from "@/lib/server/session";

export const maxDuration = 120; // Vercel 函数最长运行时间（秒）：大模型读图可能要几十秒

const FAIL_MSG = "没认出来，请重拍或手动添加";

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return fail(403, "请求来源不对");
  const user = await getSessionUser();
  if (!user) return fail(401, "还没登录");

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail(400, "没收到图片");
  }
  const file = form.get("image");
  if (!(file instanceof File) || file.size === 0) return fail(400, "没收到图片");
  if (!IMAGE_TYPES.includes(file.type as ImageType)) return fail(400, "只支持 JPG、PNG、WebP、GIF 图片");
  if (file.size > MAX_IMAGE_BYTES) return fail(413, "图片太大了（最多 5 MB）");
  // 读不到小票日期时用用户手机上的"今天"（服务器在 UTC，英国夏令时半夜会差一天）
  const today = form.get("today");
  const fallbackDate = isISODate(today) ? today : new Date().toISOString().slice(0, 10);

  try {
    const buf = Buffer.from(await file.arrayBuffer());
    const { purchaseDate, rows } = await recognizeReceipt(buf, file.type as ImageType, fallbackDate);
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
