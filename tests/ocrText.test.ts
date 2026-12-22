import assert from "node:assert/strict";
import { test } from "node:test";
import { joinReadings, looksChinese, ocrScale } from "../lib/ocrText.ts";

test("中文订单要重读，英国小票和英文订单不用", () => {
  assert.equal(looksChinese("Joybuy 5 件\n金 达 鲜 达 系 列 清真 火锅 肥 牛 卷 260g\n£5.99 x1"), true);
  assert.equal(looksChinese("TESCO EXPRESS\nSEMI SKMD MLK 4PT 1.55\nCHKN BRST FLLTS 650G 4.75"), false);
  // 小票花纹偶尔被认成几个汉字
  assert.equal(looksChinese("一 二 TESCO 口 SEMI SKMD MLK 4PT 1.55 本"), false);
});

test("缩放：照片和普通截图长边 2000，长截图保住宽度，不放大，总像素封顶", () => {
  assert.equal(ocrScale(3024, 4032), 2000 / 4032);
  assert.equal(ocrScale(1206, 2622), 2000 / 2622);
  assert.equal(ocrScale(1206, 9000), 900 / 1206);
  assert.equal(ocrScale(600, 800), 1);
  const s = ocrScale(1206, 40000);
  assert.ok(1206 * s * 40000 * s <= 16_000_001);
});

test("读两遍的结果标清楚拼在一起", () => {
  assert.equal(joinReadings("牛肉丸 x2\n\n\n汤圆 x1\n", " 汤圆 x1 "), "【第 1 遍】\n牛肉丸 x2\n汤圆 x1\n【第 2 遍】\n汤圆 x1");
});
