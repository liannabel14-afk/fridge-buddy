// 快过期提醒（issue #10）：哪些食物该提醒了、通知上写什么。纯函数，方便测试。

/** 提前几天提醒：到期前 2 天（后天到期的今天提醒） */
export const REMIND_DAYS_BEFORE = 2;

/** 提醒按英国时间算"今天"（用户都在英国合租） */
export const REMIND_TIMEZONE = "Europe/London";

/** 某个时区里的今天 YYYY-MM-DD */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  // en-CA 的日期格式正好是 YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

function dayDiff(from: string, to: string): number {
  const ms = Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10)) -
    Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10));
  return Math.round(ms / 86400000);
}

/** 该不该提醒：后天、明天、今天到期，或者已经过期了（比如刚加进来就快过期了）但还没提醒过 */
export function isDue(expiry: string, today: string): boolean {
  return dayDiff(today, expiry) <= REMIND_DAYS_BEFORE;
}

/** 后天过期 / 明天过期 / 今天过期 / 已经过期 */
export function whenText(expiry: string, today: string): string {
  const n = dayDiff(today, expiry);
  if (n === 2) return "后天过期";
  if (n === 1) return "明天过期";
  if (n === 0) return "今天过期";
  if (n < 0) return "已经过期了";
  return `${n} 天后过期`;
}

export interface DueItem {
  name: string;
  expiry: string;
}

/** 一个人的所有到期食物合成一条通知，按日期从早到晚，最多列 3 样 */
export function buildNotification(items: DueItem[], today: string): { title: string; body: string } {
  const sorted = [...items].sort((a, b) => a.expiry.localeCompare(b.expiry));
  const shown = sorted.slice(0, 3).map((i) => `${i.name}${whenText(i.expiry, today)}`);
  const more = sorted.length > 3 ? `，还有 ${sorted.length - 3} 样` : "";
  const title = sorted.length === 1 ? `${sorted[0].name}快过期了` : `冰箱里有 ${sorted.length} 样东西快过期了`;
  return { title, body: `${shown.join("，")}${more}。早点吃掉吧！` };
}
