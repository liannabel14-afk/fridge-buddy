"use client";

// 冰箱设置：成员、邀请码、创建 / 加入 / 退出共享冰箱（PRD 2.6）

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Sticker } from "@/components/AnimalArt";
import { AuthGate } from "@/components/AuthGate";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Icon } from "@/components/Icon";
import { PageHead } from "@/components/PageHead";
import { PushPanel } from "@/components/PushPanel";
import { useToast } from "@/components/Toast";
import { ANIMAL_NAME } from "@/lib/animals";
import { formatCN } from "@/lib/dates";
import { useStore } from "@/lib/store";

export default function Page() {
  return (
    <AuthGate>
      <Settings />
    </AuthGate>
  );
}

function Settings() {
  const store = useStore();
  const { currentFridge: fridge, user, items } = store;
  const router = useRouter();
  const toast = useToast();
  const [newName, setNewName] = useState("");
  const [nameErr, setNameErr] = useState("");
  const [code, setCode] = useState("");
  const [codeErr, setCodeErr] = useState("");
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState<"create" | "join" | null>(null);
  const createRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("new")) {
      createRef.current?.scrollIntoView({ block: "center" });
    }
  }, []);

  const shared = fridge.type === "shared";
  const myCount = items.filter((i) => i.fridge_id === fridge.id && i.owner_id === user!.id).length;
  const lastOne = fridge.members.length === 1;

  async function copy() {
    try {
      await navigator.clipboard.writeText(fridge.invite_code ?? "");
      toast.show("邀请码复制好了，发给室友吧");
    } catch {
      toast.show("复制失败，长按邀请码手动复制");
    }
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!newName.trim()) return setNameErr("给冰箱起个名字，比如\u201cBethnal 合租冰箱\u201d");
    setBusy("create");
    try {
      const inviteCode = await store.createFridge(newName.trim());
      setNewName("");
      setNameErr("");
      toast.show(`建好了！邀请码 ${inviteCode}`);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setNameErr(err instanceof Error ? err.message : "出错了，稍后再试");
    } finally {
      setBusy(null);
    }
  }

  async function join(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy("join");
    try {
      const r = await store.joinFridge(code);
      if (r === "not_found") return setCodeErr("邀请码不存在");
      setCodeErr("");
      setCode("");
      router.push("/");
    } catch (err) {
      setCodeErr(err instanceof Error ? err.message : "出错了，稍后再试");
    } finally {
      setBusy(null);
    }
  }

  return (
    <main className="app">
      <PageHead title="冰箱设置" />

      <section className="set-card paper">
        {shared && <span className="tape yellow tl" aria-hidden="true" />}
        <h2 className="h-card">{fridge.name}</h2>
        {shared ? (
          <>
            <span className="label">邀请码（室友输入它就能加入）</span>
            <div className="code-box">
              <span className="code" aria-label={`邀请码 ${fridge.invite_code?.split("").join(" ")}`}>
                {fridge.invite_code}
              </span>
              <button className="btn btn-secondary btn-sm" onClick={copy}>
                <Icon name="copy" />
                复制
              </button>
            </div>
          </>
        ) : (
          <p className="body-text">这是你的个人冰箱，只有你能看到，不能删除。想和室友一起用，就在下面建一个共享冰箱。</p>
        )}

        <h3 className="label" style={{ marginTop: 18 }}>成员 · {fridge.members.length} 人</h3>
        {fridge.members.map((m) => (
          <div className="member-row" key={m.user_id}>
            <Sticker animal={m.animal} />
            <span className="t">
              <b>{m.user_id === user!.id ? `${m.display_name}（我）` : m.display_name}</b>
              <small>
                {ANIMAL_NAME[m.animal]} · {formatCN(m.joined_at)} 加入
              </small>
            </span>
          </div>
        ))}
        <p className="hint">小动物按加入顺序自动分配：小猫、小熊、小兔、小企鹅、小狗、仓鼠。</p>
      </section>

      <PushPanel onMessage={(m) => toast.show(m)} />

      <section className="set-card paper">
        <h2 className="h-card">加入共享冰箱</h2>
        <form onSubmit={join} noValidate>
          <label className="field">
            <span className="label">室友给你的 6 位邀请码</span>
            <div className="inline-form">
              <input
                className="input"
                value={code}
                maxLength={6}
                autoCapitalize="characters"
                placeholder="比如 K7M2QX"
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase());
                  setCodeErr("");
                }}
                aria-invalid={!!codeErr}
                style={{ letterSpacing: code ? ".18em" : undefined }}
              />
              <button className="btn btn-secondary" disabled={code.trim().length < 6 || busy === "join"}>
                <Icon name="key" />
                加入
              </button>
            </div>
            {codeErr && <p className="err">{codeErr}</p>}
          </label>
        </form>
      </section>

      <section className="set-card paper">
        <h2 className="h-card">新建共享冰箱</h2>
        <form onSubmit={create} noValidate>
          <label className="field">
            <span className="label">冰箱名称</span>
            <div className="inline-form">
              <input
                ref={createRef}
                className="input"
                value={newName}
                maxLength={20}
                placeholder="比如：Bethnal 合租冰箱"
                onChange={(e) => {
                  setNewName(e.target.value);
                  setNameErr("");
                }}
                aria-invalid={!!nameErr}
              />
              <button className="btn btn-secondary" disabled={busy === "create"}>
                <Icon name="plus" />
                新建
              </button>
            </div>
            {nameErr ? <p className="err">{nameErr}</p> : <p className="hint">建好后会得到一个邀请码，发给室友就能一起用。</p>}
          </label>
        </form>
      </section>

      {shared && (
        <div className="leave">
          <button className="text-danger-btn" onClick={() => setLeaving(true)}>
            <Icon name="door" />
            退出共享冰箱
          </button>
        </div>
      )}

      {leaving && (
        <ConfirmDialog
          title={`要退出${fridge.name}吗？`}
          body={`你在这个冰箱里的 ${myCount} 样东西会被删除。${lastOne ? "你是最后一个成员，这个冰箱也会一起删除。" : ""}`}
          confirmLabel="退出"
          onCancel={() => setLeaving(false)}
          onConfirm={async () => {
            try {
              await store.leaveFridge(fridge.id);
              setLeaving(false);
              router.push("/");
            } catch (err) {
              setLeaving(false);
              toast.show(err instanceof Error ? err.message : "出错了，稍后再试");
            }
          }}
        />
      )}
      {toast.node}
    </main>
  );
}
