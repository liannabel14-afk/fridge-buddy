// 忘记密码：给邮箱发一封带重设链接的邮件。不管邮箱存不存在，返回的结果都一样。
// 只用 Google 注册的账号也可以这样设一个密码。
import { and, desc, eq, isNull } from "drizzle-orm";
import { after, type NextRequest } from "next/server";
import { getDb, schema } from "@/db";
import { findUserByEmail } from "@/lib/server/accounts";
import { randomToken, sha256 } from "@/lib/server/crypto";
import { EMAIL_RE, appUrl, fail, json, readJson, sameOrigin, str } from "@/lib/server/http";
import { resetPasswordMail, sendMail } from "@/lib/server/mail";

const TOKEN_TTL_MS = 60 * 60 * 1000; // 1 小时
const RESEND_GAP_MS = 60 * 1000; // 同一个账号 1 分钟内最多发一封

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return fail(403, "请求来源不对");
  const email = str((await readJson(req)).email).trim();
  if (!EMAIL_RE.test(email)) return fail(400, "邮箱格式不对，再看一眼", "email");

  const base = appUrl(req);
  // 查用户、发邮件都放到响应之后做，响应快慢也不暴露邮箱是否存在
  after(async () => {
    const user = await findUserByEmail(email);
    if (!user) return;
    const db = getDb();
    const [last] = await db
      .select({ createdAt: schema.passwordResetTokens.createdAt })
      .from(schema.passwordResetTokens)
      .where(eq(schema.passwordResetTokens.userId, user.id))
      .orderBy(desc(schema.passwordResetTokens.createdAt))
      .limit(1);
    if (last && Date.now() - last.createdAt.getTime() < RESEND_GAP_MS) return;

    // 新链接发出后，旧的没用过的链接作废
    await db
      .update(schema.passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(and(eq(schema.passwordResetTokens.userId, user.id), isNull(schema.passwordResetTokens.usedAt)));
    const token = randomToken();
    await db.insert(schema.passwordResetTokens).values({
      tokenHash: sha256(token),
      userId: user.id,
      expiresAt: new Date(Date.now() + TOKEN_TTL_MS),
    });
    await sendMail(resetPasswordMail(user.email, `${base}/reset-password?token=${encodeURIComponent(token)}`));
  });

  return json({ ok: true });
}
