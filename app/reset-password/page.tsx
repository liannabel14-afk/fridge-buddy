"use client";

// 从邮件里的链接打开：设一个新密码（链接 1 小时有效，只能用一次）

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthShell, postJson } from "@/components/AuthShell";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get("token") ?? "");
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (password.length < 8) errs.password = "密码至少 8 位";
    else if (password !== confirm) errs.confirm = "两次输入的不一样";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    const r = await postJson("/api/auth/reset", { token, password });
    setBusy(false);
    if (r.ok) return router.replace("/login?reset=1");
    if (r.field) setErrors({ [r.field]: r.error ?? "" });
    else setFailed(r.error ?? "出了点问题，再试一次");
  }

  if (token === null) return <main className="app" aria-busy="true" />;

  if (!token || failed) {
    return (
      <AuthShell>
        <h2 className="h-card">链接用不了</h2>
        <p className="body-text">{failed || '这个链接不完整。回登录页点"忘记密码"，重新发一封吧。'}</p>
        <Link href="/login" className="btn btn-primary btn-block">
          回登录页
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <h2 className="h-card">设一个新密码</h2>
      <p className="body-text">改好后，其他设备上的登录会退出，用新密码重新登录就行。</p>
      <form onSubmit={submit} noValidate>
        <label className="field">
          <span className="label">新密码</span>
          <input
            className="input"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="至少 8 位"
            aria-invalid={!!errors.password}
          />
          {errors.password && <p className="err">{errors.password}</p>}
        </label>
        <label className="field">
          <span className="label">再输一遍</span>
          <input
            className="input"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            aria-invalid={!!errors.confirm}
          />
          {errors.confirm && <p className="err">{errors.confirm}</p>}
        </label>
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? "保存中…" : "保存新密码"}
        </button>
      </form>
    </AuthShell>
  );
}
