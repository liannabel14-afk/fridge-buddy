// 用邮件里的链接重设密码。令牌 1 小时有效、只能用一次；重设后其他设备上的登录全部失效。
import { and, eq, gt, isNull } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb, schema } from "@/db";
import { hashPassword, sha256 } from "@/lib/server/crypto";
import { MAX_PASSWORD, MIN_PASSWORD, fail, json, readJson, sameOrigin, str } from "@/lib/server/http";

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return fail(403, "请求来源不对");
  const body = await readJson(req);
  const token = str(body.token);
  const password = str(body.password);
  if (password.length < MIN_PASSWORD) return fail(400, `密码至少 ${MIN_PASSWORD} 位`, "password");
  if (password.length > MAX_PASSWORD) return fail(400, "密码太长了", "password");

  const passwordHash = await hashPassword(password);
  const now = new Date();
  const done = await getDb().transaction(async (tx) => {
    // 一条语句里"检查 + 标记已用"，两个请求同时用同一个链接也只有一个能成功
    const [t] = await tx
      .update(schema.passwordResetTokens)
      .set({ usedAt: now })
      .where(
        and(
          eq(schema.passwordResetTokens.tokenHash, sha256(token)),
          isNull(schema.passwordResetTokens.usedAt),
          gt(schema.passwordResetTokens.expiresAt, now),
        ),
      )
      .returning({ userId: schema.passwordResetTokens.userId });
    if (!t) return false;
    // 能收到邮件说明邮箱是本人的，顺便标记邮箱已验证
    await tx
      .update(schema.users)
      .set({ passwordHash, emailVerifiedAt: now })
      .where(eq(schema.users.id, t.userId));
    await tx.delete(schema.sessions).where(eq(schema.sessions.userId, t.userId));
    return true;
  });
  if (!done) return fail(400, "这个链接已经失效了（超过 1 小时或已经用过），重新发一封吧");
  return json({ ok: true });
}
