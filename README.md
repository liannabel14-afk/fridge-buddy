# 冰箱管家 fridge-buddy

合租冰箱管理网页（手机优先、中文界面）。需求见 [PRD.md](PRD.md)，视觉规范见 [DESIGN.md](DESIGN.md)。

## 现在的状态

所有页面的前端已经做好。**登录 / 注册 / 忘记密码和个人冰箱已经接上真实后端**（issue #2），**食物清单的读取、手动添加、编辑、删除也接上了数据库**（issue #3），**新建共享冰箱、用邀请码加入**（issue #4）和**退出共享冰箱**（issue #5）也接上了。**拍小票识别**也接上了 AI（issue #7，需要配置 `ANTHROPIC_API_KEY`），**确认页一次存进冰箱**（issue #8）。还没有真实的 AI 识别。

| 页面 | 路径 |
|---|---|
| 登录 / 注册 / 忘记密码 | `/login` |
| 重设密码（邮件里的链接） | `/reset-password?token=…` |
| 第一次用 Google 登录：确认显示名 | `/welcome` |
| 冰箱清单（首页，带冰箱切换器、编辑面板、删除弹窗） | `/` |
| 上传小票（含识别中动画、识别失败提示） | `/upload` |
| 确认页 | `/confirm` |
| 冰箱设置 | `/settings` |


## 本地运行

```bash
npm install
cp .env.example .env.local   # 填上 DATABASE_URL
npm run db:migrate           # 建表（一条命令跑完所有迁移）
npm run dev                  # 打开 http://localhost:3000
npm run build                # 生产构建检查
```

打开 `http://localhost:3000/api/health`，返回 `{"status":"ok","db":"connected"}` 就说明数据库连上了、4 张表都在。

## 数据库

- **数据库服务**：Postgres。线上用 Vercel Marketplace 里的 **Neon Postgres**（部署时在 issue #9 接上，Vercel 会自动注入 `DATABASE_URL`）；本地用任意 Postgres 都行。
- **ORM / 迁移工具**：**Drizzle**（`drizzle-orm` + `drizzle-kit`），驱动用 `postgres`。
- 连接串只放在环境变量 `DATABASE_URL` 里，仓库里只有 `.env.example`，`.env` / `.env.local` 不提交。

| 命令 | 作用 |
|---|---|
| `npm run db:migrate` | 把 `db/migrations/` 里还没跑的迁移应用到数据库 |
| `npm run db:generate -- --name <说明>` | 改了 `db/schema.ts` 之后生成新的迁移文件 |
| `npm run db:studio` | 打开 Drizzle Studio 看数据 |

4 张表（`db/schema.ts`，和 PRD 第 4 节一致）：`users`、`fridges`、`fridge_members`、`items`。数据库层的约束：

- `fridges.invite_code` 唯一；共享冰箱必须有邀请码，个人冰箱不能有
- `fridge_members` 以 `fridge_id + user_id` 为联合主键（联合唯一）
- `items.quantity > 0`（可以是小数）
- `fridges.type`、`fridge_members.animal`、`items.category`、`items.storage` 是 Postgres 枚举
- 删除冰箱时，它的成员记录和食物级联删除
- `users.email` 不区分大小写唯一

登录相关（issue #2）：`users` 表多了 `password_hash`（Google 用户可为空）、`google_id`（唯一）、`email_verified_at`，并要求两种登录方式至少有一种。另有两张表：`sessions`（登录会话）和 `password_reset_tokens`（重设密码链接），两张表都只存令牌的 SHA-256，不存原文。

## 登录（issue #2）

**方案：自己写，不用 Better Auth / Auth.js。** 原因：#1 的 `users` 表已经按"一个邮箱一个账号、密码和 Google 二选一或都有"设计好了，现成库都要求换成它们自己的 user / account / session 表；我们要的功能不多，用 Node 自带的 `crypto` 加两三百行代码就够，没有新增任何依赖。

- **邮箱 + 密码**：密码至少 8 位，用 scrypt 加盐哈希。登录失败统一提示"邮箱或密码不对"。
- **Google**：OAuth 2.0 授权码 + PKCE（`/api/auth/google` → Google → `/api/auth/google/callback`）。第一次登录会新建账号，显示名默认用 Google 名字，在 `/welcome` 可以改。
- **同一个邮箱 = 同一个账号**：Google 登录时如果这个邮箱已经用密码注册过，就把 Google 绑到这个账号上。为防止"别人抢先用你的邮箱注册"，如果那个密码账号的邮箱还没验证过（没通过邮件重设过密码），绑定时会清掉旧密码并退出其他设备，以后可以用"忘记密码"重新设。
- **忘记密码**：不管邮箱存不存在都显示同样的提示；链接 1 小时有效、只能用一次，新链接发出后旧链接作废，同一账号 1 分钟内最多发一封。重设后所有设备退出登录。只用 Google 注册的账号也能这样设一个密码。
- **会话**：httpOnly cookie `fb_session`（SameSite=Lax），30 天有效，常用会自动续期；改数据的接口还会检查请求来源（Origin）。
- **注册即建个人冰箱**：不论邮箱还是 Google，注册时在同一个数据库事务里建用户、"我的冰箱"（personal）和成员记录（小猫）。
- **没登录跳登录页**：`proxy.ts` 先看有没有 cookie，页面里的 `AuthGate` 再通过 `/api/me` 确认会话有效。

| 接口 | 作用 |
|---|---|
| `POST /api/auth/register` | 邮箱注册（同时建个人冰箱） |
| `POST /api/auth/login` / `logout` | 登录 / 退出 |
| `POST /api/auth/forgot` / `reset` | 发重设邮件 / 用链接设新密码 |
| `GET /api/auth/google`（+ `/callback`） | Google 登录 |
| `GET /api/me` / `PATCH /api/me` | 当前用户和他的冰箱 / 改显示名 |

需要的环境变量（见 `.env.example`）：

- `GOOGLE_CLIENT_ID`、`GOOGLE_CLIENT_SECRET`：在 Google Cloud Console → API 和服务 → 凭据，创建"OAuth 客户端 ID"（类型选 Web 应用），"已获授权的重定向 URI"填 `http://localhost:3000/api/auth/google/callback` 和上线后的 `https://<你的域名>/api/auth/google/callback`。不填的话"用 Google 登录"会提示还没配置。
- `RESEND_API_KEY`、`MAIL_FROM`：发重设密码邮件用 [Resend](https://resend.com)。**本地不填也能测**：邮件内容（含重设链接）会打印在 `npm run dev` 的终端里。
- `APP_URL`：网站地址，用来拼邮件里的链接和 Google 回调地址；本地可以不填。

## 代码结构

- `app/` 各页面（Next.js App Router）
- `components/` 共用组件：小动物贴纸、图标、编辑面板、确认弹窗、冰箱切换器、清单
- `lib/` 类型、日期与冷冻保质期规则、假数据、数据层（`store.tsx`，接后端时替换这里）
- `db/` 数据库表结构（`schema.ts`）、连接（`index.ts`）、迁移文件（`migrations/`）
- `app/api/health` 数据库健康检查

## 食物清单（issue #3）

| 接口 | 作用 |
|---|---|
| `GET /api/items` | 当前用户所有冰箱（自己是成员的）里的全部食物，包括室友的 |
| `POST /api/items` | 往冰箱里加一样食物；`fridge_id` 必须是自己是成员的冰箱，owner 永远是当前用户，购买日期不传就是今天 |
| `PATCH /api/items/:id` | 改自己的食物（名称、数量、单位、存放方式、过期日期） |
| `DELETE /api/items/:id` | 删自己的食物 |

服务端校验：名称必填（最多 40 字）、数量必须大于 0（可以是小数）、日期必须是真实日期；别人的食物或者自己已经不在的冰箱，改和删都返回 404。

## 共享冰箱（issue #4）

| 接口 | 作用 |
|---|---|
| `POST /api/fridges` | 新建共享冰箱（名称最多 20 字），生成唯一 6 位邀请码，创建者是小猫 |
| `POST /api/fridges/:id/leave` | 退出共享冰箱（#5）：在一个事务里删掉我在里面的食物和成员记录，最后一个人退出时冰箱连同邀请码一起删；个人冰箱不能退出 |
| `POST /api/fridges/join` | 用邀请码加入（不分大小写）；不存在返回 404"邀请码不存在"，已经是成员返回 `status: "already"` |

- 邀请码用 `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`（去掉了容易看错的 I、O、0、1），撞了自动重新生成。
- 小动物：按小猫、小熊、小兔、小企鹅、小狗、仓鼠的顺序，取第一只冰箱里还没人用的；6 只都有人用了就按人数从头循环。加入时在事务里锁住冰箱这一行（`SELECT … FOR UPDATE`），两个人同时加入也不会撞。

## 冷冻保质期规则（issue #6）

保质期表在 `lib/shelfLife.ts`，编辑面板、确认页和 `/api/items` 共用：整块红肉 6 个月、肉馅/香肠 3、禽类 9、鱼 3、虾贝 3，其他类别改成冷冻时清空过期日期让用户自己填。新加的东西从购买日期算，已经在冰箱里的东西从冷藏改成冷冻时从修改当天算；改回冷藏不动过期日期。接口也一样：冷冻却没传 `expiry_date` 时服务端按表自动填（传了 `null` 表示用户故意不填）。

```bash
npm test   # 单元测试（node --test，不需要装别的包）
```

## 小票识别（issue #7）

方案（Jasmine 2026-12-21 选定）：**手机上 OCR + 便宜的小模型整理**。

1. 手机浏览器里用 [Tesseract.js](https://github.com/naptha/tesseract.js) 把小票照片读成英文文字（`lib/ocr.ts`）。照片先缩到长边 2000px、转灰度加对比度。**照片不上传**。第一次使用会从 jsDelivr CDN 下载识别引擎和英文字库（约 5 MB），之后浏览器缓存。
2. 只把文字发给 `POST /api/receipts`（JSON `{ text, today }`），服务端用 **Claude Haiku（`claude-haiku-5-5`）** 按 JSON Schema 整理：还原缩写、翻成中文、去掉非食物和价格行、判断类别、读购买日期。每张小票成本不到 1 便士。想换模型就设 `AI_MODEL`。
3. 读不到小票日期用手机上的"今天"；OCR 读出的字太少、模型出错、返回不是 JSON，一律提示"没认出来，请重拍或手动添加"，详细原因打在服务器日志里。只识别不保存，保存在 #8。
- 环境变量：`ANTHROPIC_API_KEY`（在 [Claude Console](https://platform.claude.com) 创建），可选 `AI_MODEL`。只放在服务端，前端拿不到。

## 确认页保存（issue #8）

- `POST /api/items/batch`：`{ key, fridge_id, rows }`。所有行在一个事务里存进去，要么全存要么一样不存；owner 是当前用户，`receipt_text`、`category`、`purchase_date` 一起存。
- 某一行不合法（名称空、数量 ≤ 0）返回 400 和 `row`（从 0 开始），确认页把那一行标红。
- **防重复保存**：上传小票时给草稿生成一个随机 `key`，存进 `receipt_saves` 表（迁移 `0002_receipt_saves`），同一个 key 只能存一次。保存请求发出后刷新、返回再点保存，服务端都只会返回 `already: true`，不会重复存。

## 快过期提醒（issue #10）

- 每样食物多两个字段：`remind`（用户打开了提醒）、`reminded_at`（已经提醒过的时间）。新表 `push_subscriptions` 存每台设备的通知订阅。迁移 `0003_expiry_reminders`。
- 手机通知用 Web Push 标准（`web-push` 包），不经过第三方服务。前端 `public/sw.js` 收通知、点通知打开首页；`public/manifest.webmanifest` 让网站能添加到主屏幕（iPhone 必须这样才收得到通知）。
- 接口：`GET/POST/DELETE /api/push`（公钥、保存/删除这台设备的订阅），`POST /api/push/test`（给自己发一条试试）。
- 定时任务：`vercel.json` 里的 schedule `expiry-reminders` 每天英国时间 9:00 调 `GET /api/cron/reminders`（要带 `Authorization: Bearer $CRON_SECRET`，Vercel 会自动带）。它找出"打开了提醒、两天内到期（或已过期）、还没提醒过"的东西，每人合成一条通知；发出去了才记 `reminded_at`，没打开通知的人第二天会再试。
- 改了过期日期或重新打开提醒会清空 `reminded_at`，按新日期再提醒一次；只改数量、名称不会重复提醒。
- 环境变量：`VAPID_PUBLIC_KEY`、`VAPID_PRIVATE_KEY`（`npx web-push generate-vapid-keys` 生成）、`VAPID_SUBJECT`（`mailto:` 你的邮箱）、`CRON_SECRET`。
- 本地手动跑一次：`curl -H "Authorization: Bearer $CRON_SECRET" localhost:3000/api/cron/reminders`。规则的单元测试在 `tests/reminders.test.ts`。

## 部署到 Vercel（issue #9）

代码这边已经准备好：Vercel 构建时跑的是 `npm run vercel-build`，它会先用 `DATABASE_URL` 跑数据库迁移（`drizzle-kit migrate`），再 `next build`；没配数据库时跳过迁移，只构建页面。小票识别接口设了 `maxDuration = 120` 秒。

在 Vercel 上要做的（需要在 Vercel 网页上操作）：

1. **把 GitHub 连到 Vercel 账号**：Vercel → Account Settings → Authentication → Connect GitHub。然后 Add New → Project → 导入 `liannabel14-afk/fridge-buddy`，框架会自动识别成 Next.js。生产分支默认是 `main`，其他分支（比如 `front-design`、`issue-*`）每次推送都会生成预览网址。
2. **数据库**：项目的 Storage → Create Database → 选 **Neon**（免费档就够），连到这个项目。Vercel 会自动注入 `DATABASE_URL`；下一次部署时会自动跑迁移建表。
3. **环境变量**（Settings → Environment Variables，Production 和 Preview 都勾上）：
   - `ANTHROPIC_API_KEY`：小票识别必须
   - `APP_URL`：生产网址，比如 `https://fridge-buddy.vercel.app`
   - `GOOGLE_CLIENT_ID`、`GOOGLE_CLIENT_SECRET`：用 Google 登录时需要；Google 那边的重定向 URI 加上 `<APP_URL>/api/auth/google/callback`
   - `RESEND_API_KEY`、`MAIL_FROM`：发重设密码邮件
   - `VAPID_PUBLIC_KEY`、`VAPID_PRIVATE_KEY`、`VAPID_SUBJECT`、`CRON_SECRET`：快过期提醒（issue #10）
4. 部署好以后打开 `<网址>/api/health`，看到 `{"status":"ok","db":"connected"}` 就说明数据库连上了。
5. 用手机走一遍：注册 → 建共享冰箱 → 第二个账号用邀请码加入 → 拍小票 → 确认保存 → 编辑、删除 → 退出冰箱。

**生产网址**：还没部署（等上面第 1–3 步做完后填在这里）。

