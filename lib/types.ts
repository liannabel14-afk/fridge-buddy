// 数据结构：和 PRD 第 4 节一致

export type Animal = "cat" | "bear" | "bunny" | "penguin" | "dog" | "hamster";

export type Category = "red_meat" | "mince" | "poultry" | "fish" | "seafood" | "other";

export type Storage = "chilled" | "frozen";

export interface User {
  id: string;
  email: string;
  display_name: string;
}

export interface FridgeMember {
  user_id: string;
  display_name: string;
  animal: Animal;
  joined_at: string;
}

export interface Fridge {
  id: string;
  name: string;
  type: "personal" | "shared";
  invite_code?: string;
  created_by: string;
  members: FridgeMember[];
}

export interface Item {
  id: string;
  fridge_id: string;
  owner_id: string;
  name: string;
  receipt_text?: string;
  category: Category;
  quantity: number;
  unit?: string;
  storage: Storage;
  purchase_date: string; // YYYY-MM-DD
  expiry_date?: string; // YYYY-MM-DD
  /** 快过期时发手机通知提醒（issue #10），只有填了过期日期才有用 */
  remind?: boolean;
}

/** 确认页 / 编辑面板里的一行（还没存进冰箱） */
export type ItemDraft = Omit<Item, "id" | "fridge_id" | "owner_id"> & { id?: string };
