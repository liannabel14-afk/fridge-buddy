# 老大别囤了

合租冰箱管理网页：拍一张超市小票，自动记下冰箱里有什么、各有多少、是谁的、什么时候过期。手机优先，中文界面。

- 网址：https://fridge-buddy-dun.vercel.app
- 需求文档：[PRD.md](PRD.md)　视觉规范：[DESIGN.md](DESIGN.md)（风格 A · 贴纸手账，参考稿 `demo/a.html`）

## 功能

| 功能 | 说明 |
|---|---|
| 注册 / 登录 | 邮箱 + 密码，或者用 Google 登录；忘记密码会发邮件重设。注册时自动建一个"我的冰箱" |
| 冰箱清单 | 按冷藏 / 冷冻分区，按购买日期分组，显示过期日期；可以手动添加、编辑、删除自己的食物 |
| 共享冰箱 | 新建共享冰箱，室友用 6 位邀请码加入；每个人有一只小动物头像，每样东西都标明是谁的；可以"只看我的"；可以退出冰箱 |
| 识别小票和线上订单截图 | 手机上把图片读成文字（中英文都行，图片不上传），再让 Claude Haiku 整理成中文食物清单、判断类别和购买日期 |
| 确认页 | 识别结果可以逐行改，确认后一次存进冰箱，不会重复保存 |
| 冷冻保质期 | 肉、禽、鱼、虾贝类放冷冻时按类别自动填过期日期 |
| 快过期提醒 | 每样东西可以打开提醒，到期前两天早上 9 点（英国时间）给主人发手机通知 |

## 技术栈

- **Next.js 16**（App Router）+ **TypeScript** + React 19，样式是普通 CSS（`app/globals.css`）
- **Postgres** + **Drizzle ORM**（迁移用 `drizzle-kit`，驱动用 `postgres`）。线上数据库是 Neon 上的 **My-fridge** 项目
- 登录自己实现（Node `crypto`：scrypt 密码哈希、Google OAuth 2.0 + PKCE、httpOnly 会话 cookie），没有用第三方登录库
- 小票识别：浏览器里用 **Tesseract.js** 做 OCR，服务端用 **Anthropic SDK** 调 `claude-haiku-5-5`
- 手机通知：Web Push（`web-push` 包）+ Service Worker（`public/sw.js`），定时任务用 Vercel schedules
- 邮件：Resend
- 部署：Vercel

## 目录结构

```
app/                页面（App Router）
  page.tsx            首页：冰箱清单
  login/ welcome/ reset-password/   注册登录相关页面
  upload/ confirm/    拍小票、确认识别结果
  settings/           冰箱设置（成员、邀请码、通知开关）
  api/                后端接口（见下表）
components/         共用组件：小动物贴纸、图标、底部编辑面板、确认弹窗、冰箱切换器、滑动切换色块等
lib/                前后端共用的类型、日期、冷冻保质期规则、提醒规则、前端数据层（store.tsx）、OCR
lib/server/         只在服务端跑的代码：账号、会话、冰箱、食物、小票识别、邮件、推送
db/                 表结构（schema.ts）、数据库连接（index.ts）、迁移文件（migrations/）
public/             图标、manifest（添加到主屏幕）、Service Worker
tests/              单元测试
proxy.ts            没登录访问页面就跳到登录页
vercel.json         每天 9 点的提醒定时任务
demo/               最早的视觉参考稿（静态 HTML，不参与构建）
```

## 接口

| 接口 | 作用 |
|---|---|
| `POST /api/auth/register`、`login`、`logout` | 注册 / 登录 / 退出 |
| `POST /api/auth/forgot`、`reset` | 发重设密码邮件 / 用链接设新密码 |
| `GET /api/auth/google`（+ `/callback`） | Google 登录 |
| `GET /api/me`、`PATCH /api/me` | 当前用户和他的冰箱 / 改显示名 |
| `GET /api/items`、`POST /api/items` | 读所有冰箱里的食物 / 加一样 |
| `PATCH /api/items/:id`、`DELETE /api/items/:id` | 改 / 删自己的食物 |
| `POST /api/items/batch` | 确认页一次存多样（一个事务，同一张小票只存一次） |
| `POST /api/fridges`、`POST /api/fridges/join` | 新建共享冰箱 / 用邀请码加入 |
| `POST /api/fridges/:id/leave` | 退出共享冰箱（最后一个人退出时删掉冰箱） |
| `POST /api/receipts` | 把 OCR 文字交给 AI 整理成食物清单（只识别，不保存） |
| `GET/POST/DELETE /api/push`、`POST /api/push/test` | 这台设备的通知订阅 / 发一条测试通知 |
| `GET /api/cron/reminders` | 定时任务：发快过期提醒（要带 `CRON_SECRET`） |
| `GET /api/health` | 健康检查，返回 `{"status":"ok","db":"connected"}` |

## 本地运行

需要 Node.js 22 以上和一个 Postgres 数据库（本地装一个，或者用 Neon 的连接串）。

```bash
npm install
cp .env.example .env.local   # 至少填上 DATABASE_URL
npm run db:migrate           # 建表
npm run dev                  # 打开 http://localhost:3000
```

其他命令：

| 命令 | 作用 |
|---|---|
| `npm test` | 单元测试（冷冻保质期、提醒规则） |
| `npm run lint` | TypeScript 类型检查 |
| `npm run build` | 生产构建 |
| `npm run db:generate -- --name <说明>` | 改了 `db/schema.ts` 后生成新的迁移文件 |
| `npm run db:studio` | 打开 Drizzle Studio 看数据 |

本地不配邮件也能测忘记密码：邮件内容（含重设链接）会打印在 `npm run dev` 的终端里。

## 环境变量

完整说明和示例见 [`.env.example`](.env.example)。真实的值只放在 `.env.local`（本地）和 Vercel 的环境变量里，不提交到仓库。

| 变量 | 用途 | 必须 |
|---|---|---|
| `DATABASE_URL` | Postgres 连接串 | 是 |
| `APP_URL` | 网站地址，用来拼邮件链接和 Google 回调地址 | 线上必须 |
| `GOOGLE_CLIENT_ID`、`GOOGLE_CLIENT_SECRET` | Google 登录 | 用 Google 登录时 |
| `RESEND_API_KEY`、`MAIL_FROM` | 发重设密码邮件 | 线上发邮件时 |
| `ANTHROPIC_API_KEY` | 小票识别 | 用小票识别时 |
| `AI_MODEL` | 换识别模型，默认 `claude-haiku-5-5` | 否 |
| `VAPID_PUBLIC_KEY`、`VAPID_PRIVATE_KEY`、`VAPID_SUBJECT` | 手机通知密钥（`npx web-push generate-vapid-keys` 生成） | 用提醒时 |
| `CRON_SECRET` | 保护定时提醒接口 | 用提醒时 |

Google Cloud Console 里 OAuth 客户端的重定向 URI 要填 `<APP_URL>/api/auth/google/callback`。

## 数据库

表结构在 `db/schema.ts`：`users`、`fridges`、`fridge_members`、`items`，加上登录用的 `sessions`、`password_reset_tokens`，防重复保存的 `receipt_saves`，通知订阅 `push_subscriptions`。迁移文件在 `db/migrations/`，按顺序是 `0000_init` → `0001_auth` → `0002_receipt_saves` → `0003_expiry_reminders`。

几条重要的约束：邮箱不分大小写唯一；共享冰箱的邀请码唯一；`fridge_members` 以冰箱 + 用户为联合主键；数量必须大于 0；删冰箱时它的成员和食物一起删。会话令牌和重设密码令牌只存 SHA-256，不存原文。

线上用的是 Neon 上的 **My-fridge** 项目（伦敦区），连接串放在 Vercel 的 `DATABASE_URL` 里。正式和预览各用一个数据库，互不影响：

| 环境 | Neon 分支 | 内容 |
|---|---|---|
| 正式（Production） | `production` | 真实数据 |
| 预览（Preview） | `preview` | 只有表结构，随便加随便删 |

## 部署（Vercel）

Vercel 连着这个 GitHub 仓库：

- 推到 `main`：自动更新正式网站 https://fridge-buddy-dun.vercel.app
- 推到其他分支：自动生成一个预览网址，用预览数据库。预览没有配 AI、Google 登录和手机通知的密钥，所以这几个功能在预览里用不了

Vercel 构建时跑 `npm run vercel-build`：先用 `DATABASE_URL` 跑数据库迁移，再 `next build`，所以新加的迁移会在部署时自动应用。

从头部署一份的步骤：

1. 在 Vercel 上导入这个仓库（框架自动识别为 Next.js）。
2. 在 Settings → Environment Variables 里填上上面表格里的环境变量。`DATABASE_URL` 要分开填：Production 和 Preview 各用自己的数据库。
3. `vercel.json` 里的定时任务会每天英国时间 9:00 调 `/api/cron/reminders`，Vercel 会自动带上 `CRON_SECRET`。
4. 部署后打开 `<网址>/api/health`，看到 `{"status":"ok","db":"connected"}` 就说明数据库连上了。
5. 在手机上走一遍：注册 → 建共享冰箱 → 另一个账号用邀请码加入 → 拍小票 → 确认保存 → 编辑、删除 → 退出冰箱。

iPhone 要先在 Safari 里"添加到主屏幕"，从主屏幕图标打开，才能收到快过期通知（iOS 16.4 以上）。
