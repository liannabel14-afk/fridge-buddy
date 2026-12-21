// 每天跑一次（vercel.json 的 schedules）：找出该提醒的食物，每人合成一条通知发出去（issue #10）
import { and, eq, inArray, isNotNull, isNull, lte } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { REMIND_DAYS_BEFORE, REMIND_TIMEZONE, buildNotification, todayIn } from "@/lib/reminders";
import { sendToUser } from "./push";

function plusDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export async function runReminders(now = new Date()) {
  const db = getDb();
  const today = todayIn(REMIND_TIMEZONE, now);
  // 只提醒东西的主人，并且主人还在那个冰箱里
  const rows = await db
    .select({ id: schema.items.id, ownerId: schema.items.ownerId, name: schema.items.name, expiry: schema.items.expiryDate })
    .from(schema.items)
    .innerJoin(
      schema.fridgeMembers,
      and(eq(schema.fridgeMembers.fridgeId, schema.items.fridgeId), eq(schema.fridgeMembers.userId, schema.items.ownerId)),
    )
    .where(
      and(
        eq(schema.items.remind, true),
        isNull(schema.items.remindedAt),
        isNotNull(schema.items.expiryDate),
        lte(schema.items.expiryDate, plusDays(today, REMIND_DAYS_BEFORE)),
      ),
    );

  const byUser = new Map<string, typeof rows>();
  for (const r of rows) byUser.set(r.ownerId, [...(byUser.get(r.ownerId) ?? []), r]);

  let users = 0;
  let items = 0;
  for (const [userId, list] of byUser) {
    const msg = buildNotification(list.map((r) => ({ name: r.name, expiry: r.expiry! })), today);
    const sent = await sendToUser(userId, { ...msg, url: "/", tag: `expiry-${today}` });
    // 发出去了才记下来；一台设备都没收到（还没开通知）就明天再试，等用户开了通知还能收到
    if (sent === 0) continue;
    await db
      .update(schema.items)
      .set({ remindedAt: now })
      .where(inArray(schema.items.id, list.map((r) => r.id)));
    users++;
    items += list.length;
  }
  return { today, itemsReminded: items, usersNotified: users, usersWithDueItems: byUser.size };
}
