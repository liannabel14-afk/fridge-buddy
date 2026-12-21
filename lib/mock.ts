// 前端阶段的假数据。日期都相对"今天"计算，这样"今天 / N 天前"标签总是对的。
import { addDays, addMonths, today } from "./dates";
import type { Fridge, Item, ItemDraft, User } from "./types";

export const ME: User = { id: "u-me", email: "lin@example.com", display_name: "Lin" };

export function mockFridges(): Fridge[] {
  const t = today();
  return [
    {
      id: "f-personal",
      name: "我的冰箱",
      type: "personal",
      created_by: ME.id,
      members: [{ user_id: ME.id, display_name: ME.display_name, animal: "cat", joined_at: addDays(t, -60) }],
    },
    {
      id: "f-bethnal",
      name: "Bethnal 合租冰箱",
      type: "shared",
      invite_code: "K7M2QX",
      created_by: ME.id,
      members: [
        { user_id: ME.id, display_name: ME.display_name, animal: "cat", joined_at: addDays(t, -40) },
        { user_id: "u-leo", display_name: "Leo", animal: "bear", joined_at: addDays(t, -39) },
        { user_id: "u-mia", display_name: "Mia", animal: "bunny", joined_at: addDays(t, -30) },
      ],
    },
    {
      id: "f-office",
      name: "实验室小冰箱",
      type: "shared",
      invite_code: "P4R8ZD",
      created_by: "u-ava",
      members: [
        { user_id: "u-ava", display_name: "Ava", animal: "cat", joined_at: addDays(t, -90) },
        { user_id: "u-tom", display_name: "Tom", animal: "bear", joined_at: addDays(t, -80) },
        { user_id: "u-zoe", display_name: "Zoe", animal: "bunny", joined_at: addDays(t, -70) },
        { user_id: ME.id, display_name: ME.display_name, animal: "penguin", joined_at: addDays(t, -20) },
        { user_id: "u-sam", display_name: "Sam", animal: "dog", joined_at: addDays(t, -10) },
        { user_id: "u-noa", display_name: "Noa", animal: "hamster", joined_at: addDays(t, -3) },
      ],
    },
  ];
}

export function mockItems(): Item[] {
  const t = today();
  const d2 = addDays(t, -2);
  const d5 = addDays(t, -5);
  let n = 0;
  const it = (p: Omit<Item, "id">): Item => ({ id: `i-${++n}`, ...p });
  return [
    // 个人冰箱
    it({ fridge_id: "f-personal", owner_id: ME.id, name: "牛油果", receipt_text: "RIPE AVOCADOS", category: "other", quantity: 2, unit: "个", storage: "chilled", purchase_date: t, expiry_date: addDays(t, 3) }),

    // Bethnal 合租冰箱 · 冷藏
    it({ fridge_id: "f-bethnal", owner_id: ME.id, name: "半脱脂牛奶", receipt_text: "SEMI SKMD MLK 2PT", category: "other", quantity: 2, unit: "品脱", storage: "chilled", purchase_date: t, expiry_date: addDays(t, 4) }),
    it({ fridge_id: "f-bethnal", owner_id: ME.id, name: "切达奶酪", receipt_text: "MATURE CHEDDAR", category: "other", quantity: 1, unit: "块", storage: "chilled", purchase_date: t, expiry_date: addDays(t, 33) }),
    it({ fridge_id: "f-bethnal", owner_id: "u-mia", name: "希腊酸奶", receipt_text: "GREEK STYLE YOG", category: "other", quantity: 1, unit: "盒", storage: "chilled", purchase_date: d2, expiry_date: addDays(t, 6) }),
    it({ fridge_id: "f-bethnal", owner_id: "u-mia", name: "嫩菠菜", receipt_text: "BABY SPINACH", category: "other", quantity: 1, unit: "袋", storage: "chilled", purchase_date: d2 }),
    it({ fridge_id: "f-bethnal", owner_id: "u-leo", name: "鸡蛋", receipt_text: "FR RANGE EGGS 6PK", category: "other", quantity: 6, unit: "个", storage: "chilled", purchase_date: d5, expiry_date: addDays(t, 21) }),
    // Bethnal 合租冰箱 · 冷冻
    it({ fridge_id: "f-bethnal", owner_id: ME.id, name: "牛肉馅", receipt_text: "BEEF MINCE 5% 500G", category: "mince", quantity: 500, unit: "g", storage: "frozen", purchase_date: t, expiry_date: addMonths(t, 3) }),
    it({ fridge_id: "f-bethnal", owner_id: "u-mia", name: "三文鱼柳", receipt_text: "SALMON FILLETS X2", category: "fish", quantity: 2, unit: "块", storage: "frozen", purchase_date: d2, expiry_date: addMonths(d2, 3) }),
    it({ fridge_id: "f-bethnal", owner_id: "u-leo", name: "鸡腿肉", receipt_text: "CHKN THIGH FLLTS", category: "poultry", quantity: 500, unit: "g", storage: "frozen", purchase_date: d2, expiry_date: addMonths(d2, 9) }),

    // 实验室小冰箱
    it({ fridge_id: "f-office", owner_id: ME.id, name: "燕麦奶", receipt_text: "OATLY BARISTA 1L", category: "other", quantity: 1, unit: "盒", storage: "chilled", purchase_date: d2, expiry_date: addDays(t, 8) }),
    it({ fridge_id: "f-office", owner_id: "u-sam", name: "金枪鱼三明治", receipt_text: "TUNA SWEETCORN SW", category: "other", quantity: 1, unit: "份", storage: "chilled", purchase_date: t, expiry_date: addDays(t, 1) }),
    it({ fridge_id: "f-office", owner_id: "u-noa", name: "蓝莓", receipt_text: "BLUEBERRIES 150G", category: "other", quantity: 150, unit: "g", storage: "chilled", purchase_date: t, expiry_date: addDays(t, 4) }),
    it({ fridge_id: "f-office", owner_id: "u-tom", name: "冰淇淋", receipt_text: "B&J COOKIE DOUGH", category: "other", quantity: 1, unit: "桶", storage: "frozen", purchase_date: d5 }),
  ];
}

/** 假装是 AI 从小票里读出来的结果 */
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

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function randomInviteCode(): string {
  let s = "";
  for (let i = 0; i < 6; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return s;
}

/** 别人已经建好、可以用邀请码加入的冰箱（演示用） */
export function joinableFridge(code: string): Fridge | null {
  if (code !== "H3LL0W" && code !== "JOIN42") return null;
  return {
    id: `f-${code.toLowerCase()}`,
    name: "Camden 合租冰箱",
    type: "shared",
    invite_code: code,
    created_by: "u-eli",
    members: [
      { user_id: "u-eli", display_name: "Eli", animal: "cat", joined_at: addDays(today(), -12) },
      { user_id: "u-kai", display_name: "Kai", animal: "bear", joined_at: addDays(today(), -11) },
    ],
  };
}
