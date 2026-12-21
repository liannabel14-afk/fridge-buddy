"use client";

// 第一次用 Google 登录后来到这里：显示名默认是 Google 名字，可以改

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthGate } from "@/components/AuthGate";
import { AuthShell, postJson } from "@/components/AuthShell";
import { useStore } from "@/lib/store";

export default function WelcomePage() {
  return (
    <AuthGate>
      <Welcome />
    </AuthGate>
  );
}

function Welcome() {
  const { user, refresh } = useStore();
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => setName(user?.display_name ?? ""), [user?.display_name]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("填一个名字，室友才知道东西是谁的");
    setBusy(true);
    if (name.trim() !== user?.display_name) {
      const r = await postJson("/api/me", { displayName: name }, "PATCH");
      if (!r.ok) {
        setBusy(false);
        return setError(r.error ?? "没保存成功，再试一次");
      }
      await refresh();
    }
    router.replace("/");
  }

  return (
    <AuthShell>
      <h2 className="h-card">欢迎！</h2>
      <p className="body-text">已经给你建好了"我的冰箱"。确认一下室友会看到的名字：</p>
      <form onSubmit={submit} noValidate>
        <label className="field">
          <span className="label">显示名</span>
          <input
            className="input"
            autoComplete="nickname"
            maxLength={12}
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={!!error}
          />
          {error ? <p className="err">{error}</p> : <p className="hint">默认用你的 Google 名字，在共享冰箱里用来标明"这是谁的"。</p>}
        </label>
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? "请稍等…" : "进入冰箱"}
        </button>
      </form>
    </AuthShell>
  );
}
