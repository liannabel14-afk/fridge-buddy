// 前端阶段的假数据：只剩小票识别结果，issue #7 接上 AI 识别后删掉。日期相对"今天"计算。
import { addMonths, addDays, today } from "./dates";
import type { ItemDraft } from "./types";

export function mockRecognized(): ItemDraft[] {
  const t = today();
  return [
    { name: "半脱脂牛奶", receipt_text: "SEMI SKMD MLK 4PT", category: "other", quantity: 1, unit: "瓶", storage: "chilled", purchase_date: t, expiry_date: addDays(t, 6) },
    { name: "牛肉馅", receipt_text: "BEEF MINCE 5% 500G", category: "mince", quantity: 500, unit: "g", storage: "frozen", purchase_date: t, expiry_date: addMonths(t, 3) },
    { name: "鸡胸肉", receipt_text: "CHKN BRST FLLTS", category: "poultry", quantity: 2, unit: "块", storage: "chilled", purchase_date: t },
    { name: "大虾仁", receipt_text: "COOKED KING PRWNS", category: "seafood", quantity: 1, unit: "盒", storage: "chilled", purchase_date: t, expiry_date: addDays(t, 2) },
    { name: "嫩菠菜", receipt_text: "BABY SPINACH 240G", category: "other", quantity: 1, unit: "袋", storage: "chilled", purchase_date: t },
  ];
}
