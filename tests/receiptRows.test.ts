import assert from "node:assert/strict";
import { test } from "node:test";
import { toDraftRows } from "../lib/receiptRows.ts";

const row = (over: object) => ({ receipt_text: "x", english: "x", name: "牛肉卷", quantity: 1, unit: "盒", category: "red_meat", frozen: false, ...over });

test("线上订单里的冷冻食品：放冷冻，按类别填过期日期", () => {
  const { rows } = toDraftRows(
    { source: "order", purchase_date: "", items: [row({ frozen: true }), row({ name: "汤圆", category: "other", frozen: true }), row({ name: "牛奶", category: "other" })] },
    "2026-12-22",
  );
  assert.deepEqual(rows.map((r) => [r.storage, r.expiry_date, r.purchase_date]), [
    ["frozen", "2027-06-22", "2026-12-22"],
    ["frozen", undefined, "2026-12-22"], // 其他类：用户自己填
    ["chilled", undefined, "2026-12-22"],
  ]);
});

test("纸质小票一律默认冷藏，就算 AI 说是冷冻的", () => {
  const { purchaseDate, rows } = toDraftRows({ source: "receipt", purchase_date: "2026-12-19", items: [row({ frozen: true })] }, "2026-12-22");
  assert.equal(purchaseDate, "2026-12-19");
  assert.equal(rows[0].storage, "chilled");
  assert.equal(rows[0].expiry_date, undefined);
});

test("不合法的内容：没名字的行丢掉，数量、类别、日期用默认值", () => {
  const { rows } = toDraftRows(
    { source: "order", purchase_date: "2026-02-30", items: [row({ name: " " }), null, row({ quantity: -1, category: "甜品" })] },
    "2026-12-22",
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].quantity, 1);
  assert.equal(rows[0].category, "other");
  assert.equal(rows[0].purchase_date, "2026-12-22");
  assert.deepEqual(toDraftRows(null, "2026-12-22").rows, []);
});
