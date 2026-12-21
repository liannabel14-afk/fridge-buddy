// 登录会话：httpOnly cookie 里放随机令牌，数据库 sessions 表存它的哈希。30 天有效，快到期时自动续。
import { and, eq, gt, lt, ne } from "drizzle-orm";
import { cookies } from "next/headers";
import { getDb, schema } from "@/db";
import { randomToken, sha256 } from "./crypto";
import { SESSION_COOKIE } from "./session-cookie";

export { SESSION_COOKIE };

const DAY = 24 * 60 * 60 * 1000;
const SESSION_DAYS = 30;

export type SessionUser = typeof schema.users.$inferSelect;

async function setCookie(token: string, expires: Date) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  });
}

/** 登录成功后调用：建会话、写 cookie */
export async function startSession(userId: string) {
  const db = getDb();
  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * DAY);
  await db.insert(schema.sessions).values({ tokenHash: sha256(token), userId, expiresAt });
  // 顺手清掉这个用户已经过期的会话
  await db
    .delete(schema.sessions)
    .where(and(eq(schema.sessions.userId, userId), lt(schema.sessions.expiresAt, new Date())));
  await setCookie(token, expiresAt);
}

/** 当前登录的用户；没登录或会话过期返回 null */
export async function getSessionUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = getDb();
  const tokenHash = sha256(token);
  const [row] = await db
    .select({ user: schema.users, expiresAt: schema.sessions.expiresAt })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.tokenHash, tokenHash), gt(schema.sessions.expiresAt, new Date())))
    .limit(1);
  if (!row) return null;
  // 剩不到一半有效期就续期，经常用的人不会被踢出去
  if (row.expiresAt.getTime() - Date.now() < (SESSION_DAYS / 2) * DAY) {
    const expiresAt = new Date(Date.now() + SESSION_DAYS * DAY);
    await db.update(schema.sessions).set({ expiresAt }).where(eq(schema.sessions.tokenHash, tokenHash));
    try {
      await setCookie(token, expiresAt);
    } catch {
      /* 在只读场景（比如服务端组件）里写不了 cookie，下次请求再续 */
    }
  }
  return row.user;
}

/** 退出登录：删会话、清 cookie */
export async function endSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await getDb().delete(schema.sessions).where(eq(schema.sessions.tokenHash, sha256(token)));
  store.delete(SESSION_COOKIE);
}

/** 让这个用户在其他设备上的登录全部失效（改密码、绑定 Google 清掉旧密码时用） */
export async function endOtherSessions(userId: string) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const db = getDb();
  await db
    .delete(schema.sessions)
    .where(
      token
        ? and(eq(schema.sessions.userId, userId), ne(schema.sessions.tokenHash, sha256(token)))
        : eq(schema.sessions.userId, userId),
    );
}
