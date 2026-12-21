"use client";

// 数据层。
// - 登录用户和他的冰箱（个人冰箱）来自服务器：/api/me（issue #2）
// - 食物清单、新建/加入的共享冰箱暂时还是本地 mock，存在 localStorage 里，按用户分开存；
//   分别在 issue #3（清单）和 #4（共享冰箱）换成调用 API。

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { animalForIndex } from "./animals";
import { today } from "./dates";
import { joinableFridge, randomInviteCode } from "./mock";
import type { Fridge, FridgeMember, Item, ItemDraft, User } from "./types";

/** 只存在本机的数据（每个用户一份） */
interface LocalState {
  items: Item[];
  /** 前端演示用的共享冰箱（#4 接后端前） */
  localFridges: Fridge[];
  currentFridgeId: string;
  /** 上传小票后、确认前的识别结果 */
  draft: { fridgeId: string; rows: ItemDraft[] } | null;
}

const emptyLocal = (): LocalState => ({ items: [], localFridges: [], currentFridgeId: "", draft: null });
const storageKey = (userId: string) => `fridge-buddy-local-v2:${userId}`;

let idSeq = 1000;
const newId = (p: string) => `${p}-${Date.now().toString(36)}-${++idSeq}`;

async function fetchMe(): Promise<{ user: User; fridges: Fridge[] } | null> {
  const res = await fetch("/api/me", { cache: "no-store" });
  if (res.status === 401) return null;
  if (!res.ok) throw new Error(`/api/me ${res.status}`);
  return res.json();
}

interface Store extends Omit<LocalState, "localFridges"> {
  ready: boolean;
  user: User | null;
  fridges: Fridge[];
  currentFridge: Fridge;
  /** 当前用户在某个冰箱里的成员记录 */
  meIn: (fridge: Fridge) => FridgeMember | undefined;
  /** 登录 / 注册 / 改名之后重新从服务器取用户和冰箱 */
  refresh: () => Promise<User | null>;
  logout: () => Promise<void>;
  switchFridge: (id: string) => void;
  addItem: (fridgeId: string, d: ItemDraft) => void;
  updateItem: (id: string, d: ItemDraft) => void;
  deleteItem: (id: string) => void;
  setDraft: (draft: LocalState["draft"]) => void;
  saveDraft: () => void;
  createFridge: (name: string) => Fridge;
  joinFridge: (code: string) => "joined" | "already" | "not_found";
  leaveFridge: (id: string) => void;
  resetDemo: () => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [serverFridges, setServerFridges] = useState<Fridge[]>([]);
  const [local, setLocal] = useState<LocalState>(emptyLocal);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    let me: Awaited<ReturnType<typeof fetchMe>> = null;
    try {
      me = await fetchMe();
    } catch {
      /* 网络出错按没登录处理 */
    }
    setUser(me?.user ?? null);
    setServerFridges(me?.fridges ?? []);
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
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (ready && user) localStorage.setItem(storageKey(user.id), JSON.stringify(local));
  }, [local, ready, user]);

  const userId = user?.id ?? "";
  const myName = user?.display_name ?? "";

  const fridges = useMemo(() => {
    // 本地 mock 冰箱里自己的名字跟着账号走
    const mine = local.localFridges.map((f) => ({
      ...f,
      members: f.members.map((m) => (m.user_id === userId ? { ...m, display_name: myName } : m)),
    }));
    return [...serverFridges, ...mine];
  }, [serverFridges, local.localFridges, userId, myName]);

  const meIn = useCallback((f: Fridge) => f.members.find((m) => m.user_id === userId), [userId]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    setUser(null);
    setServerFridges([]);
    setLocal(emptyLocal());
  }, []);

  const switchFridge = useCallback((id: string) => setLocal((s) => ({ ...s, currentFridgeId: id })), []);

  const addItem = useCallback(
    (fridgeId: string, d: ItemDraft) =>
      setLocal((s) => ({
        ...s,
        items: [...s.items, { ...d, id: newId("i"), fridge_id: fridgeId, owner_id: userId }],
      })),
    [userId],
  );

  const updateItem = useCallback(
    (id: string, d: ItemDraft) =>
      setLocal((s) => ({ ...s, items: s.items.map((it) => (it.id === id ? { ...it, ...d, id } : it)) })),
    [],
  );

  const deleteItem = useCallback(
    (id: string) => setLocal((s) => ({ ...s, items: s.items.filter((it) => it.id !== id) })),
    [],
  );

  const setDraft = useCallback((draft: LocalState["draft"]) => setLocal((s) => ({ ...s, draft })), []);

  const saveDraft = useCallback(
    () =>
      setLocal((s) => {
        if (!s.draft) return s;
        const { fridgeId, rows } = s.draft;
        const added: Item[] = rows.map((r) => ({ ...r, id: newId("i"), fridge_id: fridgeId, owner_id: userId }));
        return { ...s, items: [...s.items, ...added], draft: null, currentFridgeId: fridgeId };
      }),
    [userId],
  );

  const createFridge = useCallback(
    (name: string) => {
      const f: Fridge = {
        id: newId("f"),
        name: name.trim(),
        type: "shared",
        invite_code: randomInviteCode(),
        created_by: userId,
        members: [{ user_id: userId, display_name: myName, animal: animalForIndex(0), joined_at: today() }],
      };
      setLocal((s) => ({ ...s, localFridges: [...s.localFridges, f], currentFridgeId: f.id }));
      return f;
    },
    [userId, myName],
  );

  const joinFridge = useCallback(
    (raw: string) => {
      const code = raw.trim().toUpperCase();
      const existing = fridges.find((f) => f.invite_code === code);
      if (existing) {
        setLocal((s) => ({ ...s, currentFridgeId: existing.id }));
        return "already" as const;
      }
      const f = joinableFridge(code);
      if (!f) return "not_found" as const;
      f.members.push({
        user_id: userId,
        display_name: myName,
        animal: animalForIndex(f.members.length),
        joined_at: today(),
      });
      setLocal((s) => ({ ...s, localFridges: [...s.localFridges, f], currentFridgeId: f.id }));
      return "joined" as const;
    },
    [fridges, userId, myName],
  );

  const leaveFridge = useCallback(
    (id: string) =>
      setLocal((s) => ({
        ...s,
        localFridges: s.localFridges.filter((f) => f.id !== id),
        items: s.items.filter((it) => it.fridge_id !== id || it.owner_id !== userId),
        currentFridgeId: "",
      })),
    [userId],
  );

  const resetDemo = useCallback(() => setLocal(emptyLocal()), []);

  // 没选过或选的冰箱不在了，就回到个人冰箱
  const currentFridge =
    fridges.find((f) => f.id === local.currentFridgeId) ?? fridges.find((f) => f.type === "personal") ?? fridges[0];

  const value = useMemo<Store>(
    () => ({
      items: local.items,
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
      resetDemo,
    }),
    [local.items, local.draft, user, fridges, ready, currentFridge, meIn, refresh, logout, switchFridge, addItem, updateItem, deleteItem, setDraft, saveDraft, createFridge, joinFridge, leaveFridge, resetDemo],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore 必须在 StoreProvider 里用");
  return s;
}
