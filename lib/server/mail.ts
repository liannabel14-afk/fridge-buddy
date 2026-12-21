// 发邮件：用 Resend 的 HTTP 接口（https://resend.com/docs/api-reference/emails/send-email），不装 SDK。
// 没配 RESEND_API_KEY 时（本地开发）不真的发，把邮件内容打印在终端里，方便测试。

type Mail = { to: string; subject: string; html: string; text: string };

export async function sendMail(mail: Mail): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV === "production") {
      console.error("[mail] 没有配置 RESEND_API_KEY，邮件没有发出：", mail.subject);
    } else {
      console.log(`\n[mail] 开发模式，没有真的发邮件\n收件人：${mail.to}\n标题：${mail.subject}\n${mail.text}\n`);
    }
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.MAIL_FROM || "老大别囤了 <onboarding@resend.dev>",
      to: [mail.to],
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
    }),
  });
  if (!res.ok) console.error("[mail] Resend 发送失败", res.status, await res.text().catch(() => ""));
}

export function resetPasswordMail(to: string, link: string): Mail {
  return {
    to,
    subject: "重设你的老大别囤了密码",
    text: `点这个链接重设密码（1 小时内有效，只能用一次）：\n${link}\n\n如果不是你本人操作，忽略这封邮件就好，密码不会变。`,
    html: `<div style="font-family:sans-serif;font-size:15px;line-height:1.6;color:#2b2b2b">
<p>你好！点下面的按钮重设老大别囤了的密码：</p>
<p><a href="${link}" style="display:inline-block;padding:10px 20px;background:#2f6f4f;color:#fff;border-radius:999px;text-decoration:none">重设密码</a></p>
<p style="color:#777;font-size:13px">链接 1 小时内有效，只能用一次。如果不是你本人操作，忽略这封邮件就好，密码不会变。</p>
</div>`,
  };
}
