"use client";

// 登录 / 注册 / 忘记密码（PRD 2.1，issue #2）
// 两种登录方式：邮箱 + 密码，或者 Google。同一个邮箱两种方式进的是同一个账号。

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthShell, GoogleMark, postJson } from "@/components/AuthShell";
import { useStore } from "@/lib/store";
import { SegPill } from "@/components/SegPill";

type Mode = "login" | "register" | "forgot";

const GOOGLE_ERRORS: Record<string, string> = {
  google_not_configured: "Google 登录还没配置好，先用邮箱登录吧",
  google_failed: "Google 登录没成功，再试一次",
  google_unverified: "这个 Google 账号的邮箱还没验证，换一个账号或用邮箱登录",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPage() {
  const { refresh } = useStore();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const err = q.get("error");
    if (err) setBanner({ ok: false, text: GOOGLE_ERRORS[err] ?? "登录没成功，再试一次" });
    else if (q.has("reset")) setBanner({ ok: true, text: "密码改好了，用新密码登录吧" });
  }, []);

  function go(m: Mode) {
    setMode(m);
    setErrors({});
    setBanner(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!EMAIL_RE.test(email.trim())) errs.email = "邮箱格式不对，再看一眼";
    if (mode === "register" && password.length < 8) errs.password = "密码至少 8 位";
    if (mode === "login" && !password) errs.password = "填一下密码";
    if (mode === "register" && !name.trim()) errs.displayName = "填一个名字，室友才知道东西是谁的";
    setErrors(errs);
    setBanner(null);
    if (Object.keys(errs).length) return;

    setBusy(true);
    const r =
      mode === "forgot"
        ? await postJson("/api/auth/forgot", { email })
        : mode === "register"
          ? await postJson("/api/auth/register", { email, password, displayName: name })
          : await postJson("/api/auth/login", { email, password });
    if (!r.ok) {
      setBusy(false);
      if (r.field) setErrors({ [r.field]: r.error ?? "" });
      else setBanner({ ok: false, text: r.error ?? "出了点问题，再试一次" });
      return;
    }
    if (mode === "forgot") {
      setBusy(false);
      setBanner({ ok: true, text: "如果这个邮箱注册过，重设密码的邮件已经发过去了，1 小时内有效。没收到的话看看垃圾邮件。" });
      return;
    }
    // 登录 / 注册成功（注册时服务器已经建好了个人冰箱），进入首页
    await refresh();
    router.replace("/");
  }

  if (mode === "forgot") {
    return (
      <AuthShell>
        <h2 className="h-card">忘记密码</h2>
        <p className="body-text">填注册时的邮箱，我们发一个重设密码的链接给你。用 Google 注册的账号也可以这样设一个密码。</p>
        {banner && <p className={`notice${banner.ok ? " ok" : ""}`} role="status">{banner.text}</p>}
        <form onSubmit={submit} noValidate>
          <EmailField value={email} onChange={setEmail} error={errors.email} />
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? "发送中…" : "发送重设链接"}
          </button>
        </form>
        <button type="button" className="text-link" onClick={() => go("login")}>
          想起来了，回去登录
        </button>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <div className="seg lg" role="group" aria-label="登录或注册">
              <SegPill />
        <button type="button" aria-pressed={mode === "login"} onClick={() => go("login")}>
          登录
        </button>
        <button type="button" aria-pressed={mode === "register"} onClick={() => go("register")}>
          注册
        </button>
      </div>

      {banner && <p className={`notice${banner.ok ? " ok" : ""}`} role="status">{banner.text}</p>}

      <a href="/api/auth/google" className="btn btn-secondary btn-block btn-google">
        <GoogleMark />
        {mode === "login" ? "用 Google 登录" : "用 Google 注册"}
      </a>
      <div className="or">或者用邮箱</div>

      <form onSubmit={submit} noValidate>
        <EmailField value={email} onChange={setEmail} error={errors.email} />
        <div className="field">
          <div className="label-row">
            <label className="label" htmlFor="password">
              密码
            </label>
            {mode === "login" && (
              <button type="button" className="text-link" onClick={() => go("forgot")}>
                忘记密码？
              </button>
            )}
          </div>
          <input
            id="password"
            className="input"
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={mode === "register" ? "至少 8 位" : ""}
            aria-invalid={!!errors.password}
          />
          {errors.password && <p className="err">{errors.password}</p>}
        </div>
        {mode === "register" && (
          <label className="field">
            <span className="label">显示名</span>
            <input
              className="input"
              autoComplete="nickname"
              maxLength={12}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="室友会看到这个名字"
              aria-invalid={!!errors.displayName}
            />
            {errors.displayName ? (
              <p className="err">{errors.displayName}</p>
            ) : (
              <p className="hint">在共享冰箱里用来标明"这是谁的"。</p>
            )}
          </label>
        )}
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? "请稍等…" : mode === "login" ? "登录" : "注册并进入冰箱"}
        </button>
      </form>

      <p className="switch-mode">
        {mode === "login" ? "还没有账号？" : "已经有账号了？"}
        <button type="button" onClick={() => go(mode === "login" ? "register" : "login")}>
          {mode === "login" ? "注册一个" : "去登录"}
        </button>
      </p>
    </AuthShell>
  );
}

function EmailField({ value, onChange, error }: { value: string; onChange: (v: string) => void; error?: string }) {
  return (
    <label className="field">
      <span className="label">邮箱</span>
      <input
        className="input"
        type="email"
        autoComplete="email"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="you@example.com"
        aria-invalid={!!error}
      />
      {error && <p className="err">{error}</p>}
    </label>
  );
}
