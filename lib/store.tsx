"use client";

// 前端阶段的数据层：全部是本地 mock，存在 localStorage 里，刷新不丢。
// 以后接后端时，只需要把这里的函数换成调用 API。

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { animalForIndex } from "./animals";
import { today } from "./dates";
import { ME, joinableFridge, mockFridges, mockItems, randomInviteCode } from "./mock";
import type { Fridge, FridgeMember, Item, ItemDraft, User } from "./types";

interface State {
  user: User | null;
  fridges: Fridge[];
  items: Item[];
  currentFridgeId: string;
  /** 上传小票后、确认前的识别结果 */
  draft: { fridgeId: string; rows: ItemDraft[] } | null;
}

const STORAGE_KEY = "fridge-buddy-mock-v1";

function initialState(): State {
  return {
    user: null,
    fridges: mockFridges(),
    items: mockItems(),
    currentFridgeId: "f-bethnal",
    draft: null,
  };
}

let idSeq = 1000;
const newId = (p: string) => `${p}-${Date.now().toString(36)}-${++idSeq}`;

interface Store extends State {
  ready: boolean;
  currentFridge: Fridge;
  /** 当前用户在某个冰箱里的成员记录 */
  meIn: (fridge: Fridge) => FridgeMember | undefined;
  login: (email: string, displayName?: string) => void;
  logout: () => void;
  switchFridge: (id: string) => void;
  addItem: (fridgeId: string, d: ItemDraft) => void;
  updateItem: (id: string, d: ItemDraft) => void;
  deleteItem: (id: string) => void;
  setDraft: (draft: State["draft"]) => void;
  saveDraft: () => void;
  createFridge: (name: string) => Fridge;
  joinFridge: (code: string) => "joined" | "already" | "not_found";
  leaveFridge: (id: string) => void;
  resetDemo: () => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>(initialState);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setState(JSON.parse(raw));
    } catch {
      /* 坏数据就用默认值 */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state, ready]);

  const userId = state.user?.id ?? ME.id;

  const meIn = useCallback(
    (f: Fridge) => f.members.find((m) => m.user_id === userId),
    [userId],
  );

  const login = useCallback((email: string, displayName?: string) => {
    setState((s) => {
      const name = displayName?.trim() || s.user?.display_name || ME.display_name;
      return {
        ...s,
        user: { ...ME, email, display_name: name },
        fridges: s.fridges.map((f) => ({
          ...f,
          members: f.members.map((m) => (m.user_id === ME.id ? { ...m, display_name: name } : m)),
        })),
      };
    });
  }, []);

  const logout = useCallback(() => setState((s) => ({ ...s, user: null })), []);

  const switchFridge = useCallback((id: string) => setState((s) => ({ ...s, currentFridgeId: id })), []);

  const addItem = useCallback(
    (fridgeId: string, d: ItemDraft) =>
      setState((s) => ({
        ...s,
        items: [...s.items, { ...d, id: newId("i"), fridge_id: fridgeId, owner_id: userId }],
      })),
    [userId],
  );

  const updateItem = useCallback(
    (id: string, d: ItemDraft) =>
      setState((s) => ({
        ...s,
        items: s.items.map((it) => (it.id === id ? { ...it, ...d, id } : it)),
      })),
    [],
  );

  const deleteItem = useCallback(
    (id: string) => setState((s) => ({ ...s, items: s.items.filter((it) => it.id !== id) })),
    [],
  );

  const setDraft = useCallback((draft: State["draft"]) => setState((s) => ({ ...s, draft })), []);

  const saveDraft = useCallback(
    () =>
      setState((s) => {
        if (!s.draft) return s;
        const { fridgeId, rows } = s.draft;
        const added: Item[] = rows.map((r) => ({
          ...r,
          id: newId("i"),
          fridge_id: fridgeId,
          owner_id: userId,
        }));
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
        members: [
          {
            user_id: userId,
            display_name: state.user?.display_name ?? ME.display_name,
            animal: animalForIndex(0),
            joined_at: today(),
          },
        ],
      };
      setState((s) => ({ ...s, fridges: [...s.fridges, f], currentFridgeId: f.id }));
      return f;
    },
    [userId, state.user],
  );

  const joinFridge = useCallback(
    (raw: string) => {
      const code = raw.trim().toUpperCase();
      const existing = state.fridges.find((f) => f.invite_code === code);
      if (existing) {
        setState((s) => ({ ...s, currentFridgeId: existing.id }));
        return "already" as const;
      }
      const f = joinableFridge(code);
      if (!f) return "not_found" as const;
      f.members.push({
        user_id: userId,
        display_name: state.user?.display_name ?? ME.display_name,
        animal: animalForIndex(f.members.length),
        joined_at: today(),
      });
      setState((s) => ({ ...s, fridges: [...s.fridges, f], currentFridgeId: f.id }));
      return "joined" as const;
    },
    [state.fridges, state.user, userId],
  );

  const leaveFridge = useCallback(
    (id: string) =>
      setState((s) => {
        const personal = s.fridges.find((f) => f.type === "personal")!;
        return {
          ...s,
          fridges: s.fridges.filter((f) => f.id !== id),
          items: s.items.filter((it) => it.fridge_id !== id || it.owner_id !== userId),
          currentFridgeId: personal.id,
        };
      }),
    [userId],
  );

  const resetDemo = useCallback(() => setState((s) => ({ ...initialState(), user: s.user })), []);

  const currentFridge =
    state.fridges.find((f) => f.id === state.currentFridgeId) ?? state.fridges[0];

  const value = useMemo<Store>(
    () => ({
      ...state,
      ready,
      currentFridge,
      meIn,
      login,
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
    [state, ready, currentFridge, meIn, login, logout, switchFridge, addItem, updateItem, deleteItem, setDraft, saveDraft, createFridge, joinFridge, leaveFridge, resetDemo],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore 必须在 StoreProvider 里用");
  return s;
}
