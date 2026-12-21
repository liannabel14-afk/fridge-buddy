"use client";

// 数据层：全部来自服务器
// - 登录用户和他的冰箱：/api/me（issue #2）
// - 食物：/api/items（issue #3）
// - 新建 / 加入 / 退出共享冰箱：/api/fridges（issue #4、#5）
// 只有"当前看的是哪个冰箱"和确认页的草稿存在本机 localStorage 里（按用户分开）。

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Fridge, FridgeMember, Item, ItemDraft, User } from "./types";

/** 只存在本机的数据（每个用户一份） */
interface LocalState {
  currentFridgeId: string;
  /** 上传小票后、确认前的识别结果。key 是这次保存的编号，防止重复保存（#8） */
  draft: { key: string; fridgeId: string; rows: ItemDraft[] } | null;
}

const emptyLocal = (): LocalState => ({ currentFridgeId: "", draft: null });
const storageKey = (userId: string) => `fridge-buddy-local-v3:${userId}`;

/** 确认页保存失败：row 是出问题的那一行（从 0 开始），没有就是整体出错 */
export class SaveDraftError extends Error {
  constructor(
    message: string,
    public row?: number,
  ) {
    super(message);
  }
}

/** 调接口；失败时抛出带服务器提示文字的 Error */
export async function api<T>(path: string, method: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      cache: "no-store",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error("网络好像断了，稍后再试");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || "出错了，稍后再试");
  return data as T;
}

/** 编辑面板的内容 → 接口参数（空单位、空日期要明确传空，才能清掉旧值） */
function itemBody(d: ItemDraft) {
  return {
    name: d.name,
    quantity: d.quantity,
    unit: d.unit ?? "",
    category: d.category,
    storage: d.storage,
    expiry_date: d.expiry_date ?? null,
    remind: !!d.expiry_date && !!d.remind,
  };
}

async function fetchMe(): Promise<{ user: User; fridges: Fridge[] } | null> {
  const res = await fetch("/api/me", { cache: "no-store" });
  if (res.status === 401) return null;
  if (!res.ok) throw new Error(`/api/me ${res.status}`);
  return res.json();
}

interface Store extends LocalState {
  items: Item[];
  ready: boolean;
  user: User | null;
  fridges: Fridge[];
  currentFridge: Fridge;
  /** 当前用户在某个冰箱里的成员记录 */
  meIn: (fridge: Fridge) => FridgeMember | undefined;
  /** 登录 / 注册 / 改名之后重新从服务器取用户、冰箱和食物 */
  refresh: () => Promise<User | null>;
  logout: () => Promise<void>;
  switchFridge: (id: string) => void;
  /** 下面这些会调接口，失败时抛出 Error（message 可以直接给用户看） */
  addItem: (fridgeId: string, d: ItemDraft) => Promise<void>;
  updateItem: (id: string, d: ItemDraft) => Promise<void>;
  deleteItem: (id: string) => Promise<void>;
  setDraft: (draft: LocalState["draft"]) => void;
  saveDraft: () => Promise<void>;
  /** 建好后切换过去，返回邀请码 */
  createFridge: (name: string) => Promise<string>;
  /** 加入（或已经是成员）后切换过去；邀请码不存在返回 not_found */
  joinFridge: (code: string) => Promise<"joined" | "already" | "not_found">;
  leaveFridge: (id: string) => Promise<void>;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [fridges, setFridges] = useState<Fridge[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [local, setLocal] = useState<LocalState>(emptyLocal);
  const [ready, setReady] = useState(false);

  /** 重新取冰箱和食物（不动本机状态） */
  const reload = useCallback(async () => {
    const me = await fetchMe().catch(() => null);
    let fetched: Item[] = [];
    if (me) fetched = (await api<{ items: Item[] }>("/api/items", "GET").catch(() => ({ items: [] }))).items;
    setUser(me?.user ?? null);
    setFridges(me?.fridges ?? []);
    setItems(fetched);
    return me;
  }, []);

  const refresh = useCallback(async () => {
    const me = await reload();
    let saved = emptyLocal();
    if (me) {
      try {
        const raw = localStorage.getItem(storageKey(me.user.id));
        if (raw) saved = { ...saved, ...JSON.parse(raw) };
      } catch {
        /* 坏数据就用默认值 */
      }
    }
    setLocal(saved);
    setReady(true);
    return me?.user ?? null;
  }, [reload]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (ready && user) localStorage.setItem(storageKey(user.id), JSON.stringify(local));
  }, [local, ready, user]);

  const userId = user?.id ?? "";

  const meIn = useCallback((f: Fridge) => f.members.find((m) => m.user_id === userId), [userId]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    setUser(null);
    setFridges([]);
    setItems([]);
    setLocal(emptyLocal());
  }, []);

  const switchFridge = useCallback((id: string) => setLocal((s) => ({ ...s, currentFridgeId: id })), []);

  const addItem = useCallback(async (fridgeId: string, d: ItemDraft) => {
    const { item } = await api<{ item: Item }>("/api/items", "POST", {
      ...itemBody(d),
      fridge_id: fridgeId,
      purchase_date: d.purchase_date,
      receipt_text: d.receipt_text,
    });
    setItems((list) => [...list, item]);
  }, []);

  const updateItem = useCallback(async (id: string, d: ItemDraft) => {
    const { item } = await api<{ item: Item }>(`/api/items/${id}`, "PATCH", itemBody(d));
    setItems((list) => list.map((it) => (it.id === id ? item : it)));
  }, []);

  const deleteItem = useCallback(async (id: string) => {
    await api(`/api/items/${id}`, "DELETE");
    setItems((list) => list.filter((it) => it.id !== id));
  }, []);

  const setDraft = useCallback((draft: LocalState["draft"]) => setLocal((s) => ({ ...s, draft })), []);

  // 确认页保存（#8）：一次存完，同一个草稿只存一次。失败抛 SaveDraftError
  const saveDraft = useCallback(async () => {
    const draft = local.draft;
    if (!draft) return;
    const { fridgeId, rows } = draft;
    const bad = rows.findIndex((r) => !r.name.trim() || !(r.quantity > 0));
    if (bad >= 0) throw new SaveDraftError(`第 ${bad + 1} 行的${rows[bad].name.trim() ? "数量要大于 0" : "名称没填"}`, bad);
    let res: Response;
    try {
      res = await fetch("/api/items/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: draft.key || crypto.randomUUID(),
          fridge_id: fridgeId,
          rows: rows.map((r) => ({
            ...itemBody(r),
            purchase_date: r.purchase_date,
            receipt_text: r.receipt_text,
          })),
        }),
      });
    } catch {
      throw new SaveDraftError("网络好像断了，稍后再试");
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new SaveDraftError(data.error || "出错了，稍后再试", typeof data.row === "number" ? data.row : undefined);
    if (data.already) await reload();
    else setItems((list) => [...list, ...(data.items as Item[])]);
    setLocal((s) => ({ ...s, draft: null, currentFridgeId: data.fridge_id ?? fridgeId }));
  }, [local.draft, reload]);

  const createFridge = useCallback(
    async (name: string) => {
      const { fridge } = await api<{ fridge: { id: string; invite_code: string } }>("/api/fridges", "POST", { name });
      await reload();
      setLocal((s) => ({ ...s, currentFridgeId: fridge.id }));
      return fridge.invite_code;
    },
    [reload],
  );

  const joinFridge = useCallback(
    async (code: string) => {
      const res = await fetch("/api/fridges/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      }).catch(() => null);
      if (!res) throw new Error("网络好像断了，稍后再试");
      if (res.status === 404) return "not_found" as const;
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "出错了，稍后再试");
      if (data.status === "joined") await reload();
      setLocal((s) => ({ ...s, currentFridgeId: data.fridge_id }));
      return data.status as "joined" | "already";
    },
    [reload],
  );

  // 退出共享冰箱（issue #5），之后回到个人冰箱
  const leaveFridge = useCallback(
    async (id: string) => {
      await api(`/api/fridges/${id}/leave`, "POST");
      setLocal((s) => ({ ...s, currentFridgeId: "" }));
      await reload();
    },
    [reload],
  );

  // 没选过或选的冰箱不在了，就回到个人冰箱
  const currentFridge =
    fridges.find((f) => f.id === local.currentFridgeId) ?? fridges.find((f) => f.type === "personal") ?? fridges[0];

  const value = useMemo<Store>(
    () => ({
      items,
      currentFridgeId: currentFridge?.id ?? "",
      draft: local.draft,
      user,
      fridges,
      ready,
      currentFridge,
      meIn,
      refresh,
      logout,
      switchFridge,
      addItem,
      updateItem,
      deleteItem,
      setDraft,
      saveDraft,
      createFridge,
      joinFridge,
      leaveFridge,
    }),
    [items, local.draft, user, fridges, ready, currentFridge, meIn, refresh, logout, switchFridge, addItem, updateItem, deleteItem, setDraft, saveDraft, createFridge, joinFridge, leaveFridge],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore 必须在 StoreProvider 里用");
  return s;
}
