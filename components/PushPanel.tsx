"use client";

// 手机通知的开关和说明（issue #10）：设置页整块用，编辑面板里打开提醒时用小号的
import { useEffect, useState } from "react";
import { disablePush, enablePush, getPushState, type PushState } from "@/lib/push";
import { Icon } from "./Icon";

export function usePushState() {
  const [state, setState] = useState<PushState | null>(null);
  useEffect(() => {
    getPushState().then(setState, () => setState("unsupported"));
  }, []);
  return [state, setState] as const;
}

const HOME_SCREEN_TIP = "iPhone 要先在 Safari 里点底部的分享按钮 → 添加到主屏幕，然后从主屏幕的老大别囤了图标打开，才能收到通知。";

/** 编辑面板里：用户打开了"快过期提醒我"，但这台设备还收不到通知时，提示一下 */
export function PushInlineHint() {
  const [state, setState] = usePushState();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  if (state === null || state === "on") return null;
  if (state === "ios-needs-home-screen") return <p className="hint">{HOME_SCREEN_TIP}</p>;
  if (state === "unsupported") return <p className="hint">这个浏览器收不到通知，换一台手机或浏览器打开通知就行。</p>;
  if (state === "denied") return <p className="hint">你之前拒绝了通知，要在手机设置里允许老大别囤了发通知。</p>;
  return (
    <div className="push-inline">
      <span>这台设备还没打开通知，打开后才收得到。</span>
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setErr("");
          try {
            await enablePush();
            setState("on");
          } catch (e) {
            setErr(e instanceof Error ? e.message : "打开失败");
            setState(await getPushState());
          } finally {
            setBusy(false);
          }
        }}
      >
        <Icon name="bell" />
        {busy ? "打开中…" : "打开通知"}
      </button>
      {err && <p className="err">{err}</p>}
    </div>
  );
}

/** 设置页：这台设备的通知开关 + 发一条试试 */
export function PushPanel({ onMessage }: { onMessage: (msg: string) => void }) {
  const [state, setState] = usePushState();
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      onMessage(e instanceof Error ? e.message : "出错了，稍后再试");
    } finally {
      setState(await getPushState().catch(() => "unsupported" as const));
      setBusy(false);
    }
  }

  async function test() {
    const res = await fetch("/api/push/test", { method: "POST" });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) throw new Error(data.error || "发送失败");
    onMessage("发出去了，看看手机有没有收到");
  }

  return (
    <section className="set-card paper">
      <h2 className="h-card">快过期提醒</h2>
      <p className="body-text">
        给食物填了过期日期、并打开"快过期时提醒我"，到期前两天早上 9 点会发一条手机通知告诉你。没有快过期的东西就不会打扰你。
      </p>
      {state === null ? null : state === "on" ? (
        <>
          <p className="push-status on">
            <Icon name="bell" />
            这台设备已经打开通知
          </p>
          <div className="inline-form">
            <button className="btn btn-secondary btn-sm" disabled={busy} onClick={() => run(test)}>
              发一条试试
            </button>
            <button className="btn btn-secondary btn-sm" disabled={busy} onClick={() => run(disablePush)}>
              关闭通知
            </button>
          </div>
        </>
      ) : state === "off" ? (
        <>
          <p className="push-status">这台设备还没打开通知</p>
          <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => run(enablePush)}>
            <Icon name="bell" />
            {busy ? "打开中…" : "打开通知"}
          </button>
        </>
      ) : (
        <p className="hint">
          {state === "ios-needs-home-screen"
            ? HOME_SCREEN_TIP
            : state === "denied"
              ? "你之前拒绝了通知。要在手机的设置里找到老大别囤了（或浏览器），允许发通知，再回来刷新。"
              : "这个浏览器收不到通知。安卓用 Chrome，iPhone 把网站添加到主屏幕后就能收。"}
        </p>
      )}
    </section>
  );
}
