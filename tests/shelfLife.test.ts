// 冷冻保质期规则的单元测试：npm test
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FROZEN_MONTHS, addMonths, expiryAfterStorageChange, frozenExpiry } from "../lib/shelfLife.ts";

describe("冷冻保质期表", () => {
  it("每个类别的月数和 PRD 2.4 一致", () => {
    assert.deepEqual(FROZEN_MONTHS, { red_meat: 6, mince: 3, poultry: 9, fish: 3, seafood: 3, other: null });
  });

  const from = "2026-12-21";
  for (const [cat, want] of [
    ["red_meat", "2027-06-21"],
    ["mince", "2027-03-21"],
    ["poultry", "2027-09-21"],
    ["fish", "2027-03-21"],
    ["seafood", "2027-03-21"],
  ] as const) {
    it(`${cat} 冷冻 → ${want}`, () => assert.equal(frozenExpiry(cat, from), want));
  }
  it("other 冷冻 → 清空", () => assert.equal(frozenExpiry("other", from), undefined));
});

describe("addMonths 月底和闰年", () => {
  it("8 月 31 日 + 6 个月 = 2 月 28 日（平年）", () => assert.equal(addMonths("2026-08-31", 6), "2027-02-28"));
  it("8 月 31 日 + 6 个月 = 2 月 29 日（闰年）", () => assert.equal(addMonths("2027-08-31", 6), "2028-02-29"));
  it("闰日 2 月 29 日 + 9 个月 = 11 月 29 日", () => assert.equal(addMonths("2028-02-29", 9), "2028-11-29"));
  it("11 月 30 日 + 3 个月 = 2 月 28 日", () => assert.equal(addMonths("2026-11-30", 3), "2027-02-28"));
  it("1 月 31 日 + 3 个月 = 4 月 30 日", () => assert.equal(addMonths("2027-01-31", 3), "2027-04-30"));
  it("跨年：10 月 15 日 + 3 个月", () => assert.equal(addMonths("2026-10-15", 3), "2027-01-15"));
  it("1900 年不是闰年，2000 年是", () => {
    assert.equal(addMonths("1899-08-31", 6), "1900-02-28");
    assert.equal(addMonths("1999-08-31", 6), "2000-02-29");
  });
});

describe("改存放方式", () => {
  it("改成冷冻：肉类从给定日期算", () =>
    assert.equal(expiryAfterStorageChange("frozen", "poultry", "2026-12-25", "2026-12-21"), "2027-09-21"));
  it("改成冷冻：other 清空原来的日期", () =>
    assert.equal(expiryAfterStorageChange("frozen", "other", "2026-12-25", "2026-12-21"), undefined));
  it("改回冷藏：不动过期日期", () =>
    assert.equal(expiryAfterStorageChange("chilled", "poultry", "2027-09-21", "2026-12-21"), "2027-09-21"));
  it("改回冷藏：原来没填就还是没填", () =>
    assert.equal(expiryAfterStorageChange("chilled", "red_meat", undefined, "2026-12-21"), undefined));
});
