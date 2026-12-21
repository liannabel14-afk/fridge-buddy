// 账号：注册时在同一个事务里建用户 + 个人冰箱 + 成员记录（小猫）
import { eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { Fridge } from "@/lib/types";

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export async function findUserByEmail(email: string) {
  const [u] = await getDb()
    .select()
    .from(schema.users)
    .where(eq(sql`lower(${schema.users.email})`, normalizeEmail(email)))
    .limit(1);
  return u ?? null;
}

type NewUser = {
  email: string;
  displayName: string;
  passwordHash?: string | null;
  googleId?: string | null;
  emailVerifiedAt?: Date | null;
};

/** 建账号，同时建好"我的冰箱"（personal）和成员记录（animal=cat）。邮箱已存在会抛出唯一约束错误。 */
export async function createUserWithPersonalFridge(input: NewUser) {
  return getDb().transaction(async (tx) => {
    const [user] = await tx
      .insert(schema.users)
      .values({ ...input, email: normalizeEmail(input.email), displayName: input.displayName.trim() })
      .returning();
    const [fridge] = await tx
      .insert(schema.fridges)
      .values({ name: "我的冰箱", type: "personal", createdBy: user.id })
      .returning({ id: schema.fridges.id });
    await tx.insert(schema.fridgeMembers).values({ fridgeId: fridge.id, userId: user.id, animal: "cat" });
    return user;
  });
}

/** Postgres 唯一约束冲突（23505） */
export function isUniqueViolation(e: unknown): boolean {
  for (let x: unknown = e; x && typeof x === "object"; x = (x as { cause?: unknown }).cause) {
    if ((x as { code?: string }).code === "23505") return true;
  }
  return false;
}

/** 当前用户能看到的冰箱：只有自己是成员的冰箱（个人冰箱只有本人是成员，别人看不到） */
export async function listMyFridges(userId: string) {
  const db = getDb();
  const mine = db
    .select({ fridgeId: schema.fridgeMembers.fridgeId })
    .from(schema.fridgeMembers)
    .where(eq(schema.fridgeMembers.userId, userId));
  const rows = await db
    .select({
      id: schema.fridges.id,
      name: schema.fridges.name,
      type: schema.fridges.type,
      inviteCode: schema.fridges.inviteCode,
      createdBy: schema.fridges.createdBy,
      createdAt: schema.fridges.createdAt,
      memberId: schema.fridgeMembers.userId,
      memberName: schema.users.displayName,
      animal: schema.fridgeMembers.animal,
      joinedAt: schema.fridgeMembers.joinedAt,
    })
    .from(schema.fridges)
    .innerJoin(schema.fridgeMembers, eq(schema.fridgeMembers.fridgeId, schema.fridges.id))
    .innerJoin(schema.users, eq(schema.users.id, schema.fridgeMembers.userId))
    .where(sql`${schema.fridges.id} in ${mine}`)
    .orderBy(schema.fridges.createdAt, schema.fridgeMembers.joinedAt);

  const byId = new Map<string, Fridge>();
  for (const r of rows) {
    let f = byId.get(r.id);
    if (!f) {
      f = {
        id: r.id,
        name: r.name,
        type: r.type,
        ...(r.inviteCode ? { invite_code: r.inviteCode } : {}),
        created_by: r.createdBy,
        members: [],
      };
      byId.set(r.id, f);
    }
    f.members.push({
      user_id: r.memberId,
      display_name: r.memberName,
      animal: r.animal,
      joined_at: r.joinedAt.toISOString().slice(0, 10),
    });
  }
  // 个人冰箱排第一
  return [...byId.values()].sort((a, b) => (a.type === b.type ? 0 : a.type === "personal" ? -1 : 1));
}
