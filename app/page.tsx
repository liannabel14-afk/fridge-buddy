"use client";

// 冰箱清单（首页）：PRD 2.5

import Link from "next/link";
import { useState } from "react";
import { Sticker } from "@/components/AnimalArt";
import { AuthGate } from "@/components/AuthGate";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { FridgeSwitcher } from "@/components/FridgeSwitcher";
import { ZoneSection } from "@/components/FoodList";
import { Icon } from "@/components/Icon";
import { ItemSheet, blankDraft } from "@/components/ItemSheet";
import { useToast } from "@/components/Toast";
import { useStore } from "@/lib/store";
import type { Item } from "@/lib/types";
import { SegPill } from "@/components/SegPill";

export default function Page() {
  return (
    <AuthGate>
      <Home />
    </AuthGate>
  );
}

function Home() {
  const store = useStore();
  const { currentFridge: fridge, items, user, meIn } = store;
  const [onlyMine, setOnlyMine] = useState(false);
  const [switcher, setSwitcher] = useState(false);
  const [editing, setEditing] = useState<Item | "new" | null>(null);
  const [deleting, setDeleting] = useState<Item | null>(null);
  const toast = useToast();

  /** 调接口；失败时弹出提示、面板保持打开，返回是否成功 */
  async function attempt(fn: () => Promise<void>): Promise<boolean> {
    try {
      await fn();
      return true;
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "出错了，稍后再试");
      return false;
    }
  }

  const me = meIn(fridge);
  const myId = user!.id;
  const shared = fridge.type === "shared";
  const inFridge = items.filter((i) => i.fridge_id === fridge.id && (!shared || !onlyMine || i.owner_id === myId));
  const chilled = inFridge.filter((i) => i.storage === "chilled");
  const frozen = inFridge.filter((i) => i.storage === "frozen");
  const shown = fridge.members.slice(0, 5);
  const extra = fridge.members.length - shown.length;

  return (
    <main className="app">
      <button className="switch h-fridge" onClick={() => setSwitcher(true)} aria-haspopup="dialog">
        {fridge.name} <Icon name="down" />
      </button>

      {shared && (
        <div className="members">
          <Link href="/settings" className="member-stack" aria-label={`${fridge.members.length} 位成员，打开冰箱设置`}>
            {shown.map((m) => (
              <Sticker key={m.user_id} animal={m.animal} title={m.user_id === myId ? "我" : m.display_name} />
            ))}
            {extra > 0 && <span className="more">+{extra}</span>}
          </Link>
          <div className="seg" role="group" aria-label="筛选">
              <SegPill />
            <button aria-pressed={!onlyMine} onClick={() => setOnlyMine(false)}>
              全部
            </button>
            <button aria-pressed={onlyMine} onClick={() => setOnlyMine(true)}>
              只看我的
            </button>
          </div>
        </div>
      )}

      <section className="upload card paper dashed">
        <span className="tape yellow tl" aria-hidden="true" />
        <div className="head">
          <div className="tile" aria-hidden="true">
            <Icon name="receipt" />
          </div>
          <div>
            <h2 className="h-card">拍一张购物小票</h2>
            <p>让本囤帮你瞧瞧你又买了什么</p>
          </div>
        </div>
        <Link href="/upload" className="btn btn-primary btn-block">
          <Icon name="camera" />
          上传小票或订单截图
        </Link>
      </section>

      <div className="listhead">
        <h2 className="h-block">冰箱里的食物</h2>
        <button className="btn btn-secondary btn-sm" onClick={() => setEditing("new")}>
          <Icon name="plus" />
          手动添加
        </button>
      </div>

      {(["chilled", "frozen"] as const).map((s) => (
        <ZoneSection
          key={s}
          storage={s}
          items={s === "chilled" ? chilled : frozen}
          fridge={fridge}
          myId={myId}
          myAnimal={me?.animal ?? "cat"}
          onEdit={(it) => setEditing(it)}
          onDelete={(it) => setDeleting(it)}
        />
      ))}

      <DemoBar />

      {switcher && <FridgeSwitcher onClose={() => setSwitcher(false)} />}

      {editing === "new" && (
        <ItemSheet
          title="手动添加"
          initial={blankDraft()}
          onClose={() => setEditing(null)}
          onSave={async (d) => {
            if (!(await attempt(() => store.addItem(fridge.id, d)))) return;
            setEditing(null);
            toast.show(`${d.name} 放进冰箱了`);
          }}
        />
      )}
      {editing && editing !== "new" && (
        <ItemSheet
          title="编辑食物"
          existing
          initial={editing}
          onClose={() => setEditing(null)}
          onSave={async (d) => {
            if (!(await attempt(() => store.updateItem(editing.id, d)))) return;
            setEditing(null);
          }}
          onRemove={async () => {
            if (!(await attempt(() => store.deleteItem(editing.id)))) return;
            setEditing(null);
            toast.show(`${editing.name} 移出冰箱了`);
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="确定要删除吗？"
          body={`${deleting.name}会从冰箱里移除。`}
          onCancel={() => setDeleting(null)}
          onConfirm={async () => {
            if (!(await attempt(() => store.deleteItem(deleting.id)))) return;
            setDeleting(null);
          }}
        />
      )}
      {toast.node}
    </main>
  );
}

/** 页面底部：退出登录（设计稿里还没有专门的位置，先放这里） */
function DemoBar() {
  const { logout, user } = useStore();
  return (
    <div className="demo-bar">
      <span>{user?.email}</span>
      <button onClick={logout}>退出登录</button>
    </div>
  );
}
