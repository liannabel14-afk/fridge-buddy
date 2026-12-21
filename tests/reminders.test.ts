import assert from "node:assert/strict";
import { test } from "node:test";
import { buildNotification, isDue, todayIn, whenText } from "../lib/reminders.ts";

test("后天、明天、今天到期和已经过期的都该提醒，大后天的还不用", () => {
  assert.equal(isDue("2026-12-23", "2026-12-21"), true);
  assert.equal(isDue("2026-12-22", "2026-12-21"), true);
  assert.equal(isDue("2026-12-21", "2026-12-21"), true);
  assert.equal(isDue("2026-12-19", "2026-12-21"), true);
  assert.equal(isDue("2026-12-24", "2026-12-21"), false);
  assert.equal(isDue("2027-01-02", "2026-12-31"), true); // 跨年
});

test("提醒文字", () => {
  assert.equal(whenText("2026-12-23", "2026-12-21"), "后天过期");
  assert.equal(whenText("2026-12-22", "2026-12-21"), "明天过期");
  assert.equal(whenText("2026-12-21", "2026-12-21"), "今天过期");
  assert.equal(whenText("2026-12-20", "2026-12-21"), "已经过期了");
});

test("一样东西：标题直接写名字", () => {
  const n = buildNotification([{ name: "牛奶", expiry: "2026-12-22" }], "2026-12-21");
  assert.equal(n.title, "牛奶快过期了");
  assert.equal(n.body, "牛奶明天过期。早点吃掉吧！");
});

test("多样东西：按日期排，最多列 3 样", () => {
  const n = buildNotification(
    [
      { name: "鸡蛋", expiry: "2026-12-22" },
      { name: "牛奶", expiry: "2026-12-21" },
      { name: "酸奶", expiry: "2026-12-22" },
      { name: "豆腐", expiry: "2026-12-22" },
    ],
    "2026-12-21",
  );
  assert.equal(n.title, "冰箱里有 4 样东西快过期了");
  assert.equal(n.body, "牛奶今天过期，鸡蛋明天过期，酸奶明天过期，还有 1 样。早点吃掉吧！");
});

test("按英国时间算今天（夏令时晚上 11:30 UTC 已经是第二天）", () => {
  assert.equal(todayIn("Europe/London", new Date("2026-07-01T23:30:00Z")), "2026-07-02");
  assert.equal(todayIn("Europe/London", new Date("2026-12-21T23:30:00Z")), "2026-12-21");
});
