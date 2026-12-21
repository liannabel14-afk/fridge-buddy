// 共享冰箱（issue #4）：创建、用邀请码加入、分配小动物
import { randomInt } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { ANIMAL_ORDER } from "@/lib/animals";
import type { Animal } from "@/lib/types";
import { isUniqueViolation } from "./accounts";

export const MAX_FRIDGE_NAME = 20;

/** 去掉容易看错的 I、O、0、1 */
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const INVITE_CODE_RE = /^[A-Z0-9]{6}$/;

export function randomInviteCode(): string {
  let s = "";
  for (let i = 0; i < 6; i++) s += CODE_CHARS[randomInt(CODE_CHARS.length)];
  return s;
}

export const normalizeCode = (raw: string) => raw.replace(/\s+/g, "").toUpperCase();

/**
 * 新成员的小动物：按顺序取第一只冰箱里还没人用的；6 只都有人用了就按人数从头循环。
 * 没人退出过时，就是严格的"按加入顺序"。
 */
export function nextAnimal(taken: Animal[]): Animal {
  const free = ANIMAL_ORDER.find((a) => !taken.includes(a));
  return free ?? ANIMAL_ORDER[taken.length % ANIMAL_ORDER.length];
}

/** 建共享冰箱，创建者是第一个成员（小猫）。邀请码撞了就换一个重试。 */
export async function createSharedFridge(userId: string, name: string) {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await getDb().transaction(async (tx) => {
        const [f] = await tx
          .insert(schema.fridges)
          .values({ name, type: "shared", inviteCode: randomInviteCode(), createdBy: userId })
          .returning({ id: schema.fridges.id, inviteCode: schema.fridges.inviteCode });
        await tx.insert(schema.fridgeMembers).values({ fridgeId: f.id, userId, animal: "cat" });
        return { id: f.id, invite_code: f.inviteCode! };
      });
    } catch (e) {
      if (!isUniqueViolation(e)) throw e;
    }
  }
  throw new Error("生成邀请码失败");
}

export type JoinResult = { status: "joined" | "already"; fridgeId: string } | { status: "not_found" };

/**
 * 用邀请码加入。在事务里先锁住冰箱这一行（FOR UPDATE），两个人同时加入也会排队，
 * 第二个人看得到第一个人拿走的小动物，不会撞。
 */
export async function joinByCode(userId: string, code: string): Promise<JoinResult> {
  return getDb().transaction(async (tx) => {
    const [f] = await tx
      .select({ id: schema.fridges.id })
      .from(schema.fridges)
      .where(and(eq(schema.fridges.inviteCode, code), eq(schema.fridges.type, "shared")))
      .for("update");
    if (!f) return { status: "not_found" } as const;
    const members = await tx
      .select({ userId: schema.fridgeMembers.userId, animal: schema.fridgeMembers.animal })
      .from(schema.fridgeMembers)
      .where(eq(schema.fridgeMembers.fridgeId, f.id));
    if (members.some((m) => m.userId === userId)) return { status: "already", fridgeId: f.id } as const;
    await tx.insert(schema.fridgeMembers).values({
      fridgeId: f.id,
      userId,
      animal: nextAnimal(members.map((m) => m.animal)),
      // 拿到锁之后的真实时间（now() 是事务开始的时间，同时加入时顺序会和小动物对不上）
      joinedAt: sql`clock_timestamp()`,
    });
    return { status: "joined", fridgeId: f.id } as const;
  });
}

/** 冰箱一共有几个成员（测试和设置页用） */
export async function memberCount(fridgeId: string): Promise<number> {
  const [r] = await getDb()
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.fridgeMembers)
    .where(eq(schema.fridgeMembers.fridgeId, fridgeId));
  return r?.n ?? 0;
}

export type LeaveResult =
  | { status: "left"; deletedItems: number; fridgeDeleted: boolean }
  | { status: "not_member" }
  | { status: "personal" };

/**
 * 退出共享冰箱（issue #5），全部在一个事务里：
 * 删掉我在这个冰箱里的食物 → 删我的成员记录 → 没人了就把冰箱（连同邀请码）删掉。
 * 冰箱这一行先锁住，避免最后两个人同时退出时留下一个没人的冰箱。
 */
export async function leaveFridge(userId: string, fridgeId: string): Promise<LeaveResult> {
  return getDb().transaction(async (tx) => {
    const [f] = await tx
      .select({ type: schema.fridges.type })
      .from(schema.fridges)
      .where(eq(schema.fridges.id, fridgeId))
      .for("update");
    const member = f
      ? await tx
          .select({ u: schema.fridgeMembers.userId })
          .from(schema.fridgeMembers)
          .where(and(eq(schema.fridgeMembers.fridgeId, fridgeId), eq(schema.fridgeMembers.userId, userId)))
      : [];
    if (!f || member.length === 0) return { status: "not_member" } as const;
    if (f.type === "personal") return { status: "personal" } as const;

    const deleted = await tx
      .delete(schema.items)
      .where(and(eq(schema.items.fridgeId, fridgeId), eq(schema.items.ownerId, userId)))
      .returning({ id: schema.items.id });
    await tx
      .delete(schema.fridgeMembers)
      .where(and(eq(schema.fridgeMembers.fridgeId, fridgeId), eq(schema.fridgeMembers.userId, userId)));
    const [{ n }] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.fridgeMembers)
      .where(eq(schema.fridgeMembers.fridgeId, fridgeId));
    if (n === 0) await tx.delete(schema.fridges).where(eq(schema.fridges.id, fridgeId));
    return { status: "left", deletedItems: deleted.length, fridgeDeleted: n === 0 } as const;
  });
}
