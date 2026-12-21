import { Sticker } from "./AnimalArt";

/** 登录、重设密码、欢迎页共用的外框：顶部小动物 + 标题，下面一张纸片卡片 */
export function AuthShell({ children, foot }: { children: React.ReactNode; foot?: React.ReactNode }) {
  return (
    <main className="app auth">
      <div className="brand">
        <div className="stickers" aria-hidden="true">
          <Sticker animal="cat" />
          <Sticker animal="bear" />
          <Sticker animal="bunny" />
        </div>
        <h1>老大别囤了</h1>
        <p>拍张小票，冰箱里有什么、是谁的，一眼就清楚。</p>
      </div>
      <section className="card paper">
        <span className="tape yellow tl" aria-hidden="true" />
        {children}
      </section>
      {foot}
    </main>
  );
}

/** Google 的彩色 G 标志 */
export function GoogleMark() {
  return (
    <svg className="g" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/** 调用自己的 API：返回 { ok, error, field } */
export async function postJson(url: string, body: unknown, method = "POST") {
  try {
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, error: data.error as string | undefined, field: data.field as string | undefined };
  } catch {
    return { ok: false, error: "网络好像断了，稍后再试一次", field: undefined };
  }
}
