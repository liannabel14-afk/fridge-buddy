"use client";

// 登录 / 注册：邮箱 + 显示名（PRD 2.1）

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Sticker } from "@/components/AnimalArt";
import { useStore } from "@/lib/store";

type Mode = "login" | "register";

export default function LoginPage() {
  const { login, switchFridge } = useStore();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) errs.email = "邮箱格式不对，再看一眼";
    if (password.length < 6) errs.password = "密码至少 6 位";
    if (mode === "register" && !name.trim()) errs.name = "填一个名字，室友才知道东西是谁的";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    login(email.trim(), mode === "register" ? name : undefined);
    // 注册成功：自动创建个人冰箱，进入首页
    if (mode === "register") switchFridge("f-personal");
    router.push("/");
  }

  return (
    <main className="app auth">
      <div className="brand">
        <div className="stickers" aria-hidden="true">
          <Sticker animal="cat" />
          <Sticker animal="bear" />
          <Sticker animal="bunny" />
        </div>
        <h1>冰箱管家</h1>
        <p>拍张小票，冰箱里有什么、是谁的，一眼就清楚。</p>
      </div>

      <section className="card paper">
        <span className="tape yellow tl" aria-hidden="true" />
        <div className="seg lg" role="group" aria-label="登录或注册">
          <button type="button" aria-pressed={mode === "login"} onClick={() => setMode("login")}>
            登录
          </button>
          <button type="button" aria-pressed={mode === "register"} onClick={() => setMode("register")}>
            注册
          </button>
        </div>

        <form onSubmit={submit} noValidate>
          <label className="field">
            <span className="label">邮箱</span>
            <input
              className="input"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              aria-invalid={!!errors.email}
            />
            {errors.email && <p className="err">{errors.email}</p>}
          </label>
          <label className="field">
            <span className="label">密码</span>
            <input
              className="input"
              type="password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "register" ? "至少 6 位" : ""}
              aria-invalid={!!errors.password}
            />
            {errors.password && <p className="err">{errors.password}</p>}
          </label>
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
                aria-invalid={!!errors.name}
              />
              {errors.name ? <p className="err">{errors.name}</p> : <p className="hint">在共享冰箱里用来标明"这是谁的"。</p>}
            </label>
          )}
          <button type="submit" className="btn btn-primary btn-block">
            {mode === "login" ? "登录" : "注册并进入冰箱"}
          </button>
        </form>
      </section>
      <p className="foot-note">前端演示版：随便填一个邮箱和 6 位密码就能进。</p>
    </main>
  );
}
