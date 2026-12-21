"use client";

// 浏览器这边的手机通知（issue #10）：能不能用、打开、关闭。
// iPhone 只有把网站"添加到主屏幕"、从主屏幕图标打开时才能收通知（iOS 16.4 以上）。

export type PushState =
  | "unsupported" // 这个浏览器不支持
  | "ios-needs-home-screen" // iPhone / iPad 在 Safari 里直接打开：要先添加到主屏幕
  | "denied" // 用户拒绝过通知权限，要去系统设置里改
  | "off" // 可以打开，还没打开
  | "on"; // 这台设备已经打开

function isIOS(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes("Mac") && navigator.maxTouchPoints > 1);
}

function isStandalone(): boolean {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
}

async function registration(): Promise<ServiceWorkerRegistration> {
  return (await navigator.serviceWorker.getRegistration("/")) ?? navigator.serviceWorker.register("/sw.js", { scope: "/" });
}

export async function getPushState(): Promise<PushState> {
  if (typeof window === "undefined") return "unsupported";
  const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (!supported) return isIOS() && !isStandalone() ? "ios-needs-home-screen" : "unsupported";
  if (Notification.permission === "denied") return "denied";
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === "granted" ? "on" : "off";
}

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** 打开这台设备的通知：问权限 → 订阅 → 存到服务器。失败抛出带中文提示的 Error */
export async function enablePush(): Promise<void> {
  const state = await getPushState();
  if (state === "ios-needs-home-screen") throw new Error("iPhone 要先把网站添加到主屏幕，再从主屏幕图标打开");
  if (state === "unsupported") throw new Error("这个浏览器不支持通知，换 Chrome 或 Safari 试试");
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("没有拿到通知权限，可以在手机设置里允许老大别囤了发通知");
  const keyRes = await fetch("/api/push", { cache: "no-store" });
  const { publicKey } = (await keyRes.json().catch(() => ({}))) as { publicKey?: string | null };
  if (!publicKey) throw new Error("网站还没配置通知，暂时打不开");
  const reg = await registration();
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) });
  const res = await fetch("/api/push", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(sub.toJSON()),
  });
  if (!res.ok) throw new Error("保存通知设置失败，稍后再试");
}

/** 关掉这台设备的通知 */
export async function disablePush(): Promise<void> {
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await fetch("/api/push", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint: sub.endpoint }),
  }).catch(() => {});
  await sub.unsubscribe();
}
