// 手机通知（issue #10）：用 Web Push 标准发通知，不经过第三方服务。
// 需要一对 VAPID 密钥（npx web-push generate-vapid-keys 生成），放在环境变量里：
//   VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY，VAPID_SUBJECT 填 mailto:你的邮箱 或网站地址
import { eq, inArray } from "drizzle-orm";
import { sendNotification, setVapidDetails } from "web-push";
import { getDb, schema } from "@/db";

let configured = false;

/** 配好密钥了吗；没配就返回 false，调用方跳过发送 */
export function pushReady(): boolean {
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  if (!configured) {
    setVapidDetails(process.env.VAPID_SUBJECT || "mailto:noreply@example.com", pub, priv);
    configured = true;
  }
  return true;
}

export interface PushMessage {
  title: string;
  body: string;
  /** 点通知打开的页面 */
  url?: string;
  /** 同一个 tag 的新通知会替换旧的，不会堆一排 */
  tag?: string;
}

/** 给一个用户的所有设备发通知，返回发成功的设备数。失效的订阅顺手删掉。 */
export async function sendToUser(userId: string, msg: PushMessage): Promise<number> {
  if (!pushReady()) {
    console.error("[push] 没有配置 VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY，通知没有发出：", msg.title);
    return 0;
  }
  const db = getDb();
  const subs = await db.select().from(schema.pushSubscriptions).where(eq(schema.pushSubscriptions.userId, userId));
  const payload = JSON.stringify({ url: "/", ...msg });
  const dead: string[] = [];
  let sent = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
          TTL: 60 * 60 * 12, // 手机关机 12 小时内开机还能收到
          urgency: "normal",
        });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) dead.push(s.endpoint);
        else console.error("[push] 发送失败", code, (e as Error).message);
      }
    }),
  );
  if (dead.length) await db.delete(schema.pushSubscriptions).where(inArray(schema.pushSubscriptions.endpoint, dead));
  return sent;
}
