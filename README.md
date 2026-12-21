# 冰箱管家 fridge-buddy

合租冰箱管理网页（手机优先、中文界面）。需求见 [PRD.md](PRD.md)，视觉规范见 [DESIGN.md](DESIGN.md)。

## 现在的状态

第 3 步：所有页面的前端已经做好，**用的是假数据**（存在浏览器 localStorage 里），还没有后端和真实的 AI 识别。

| 页面 | 路径 |
|---|---|
| 登录 / 注册 | `/login` |
| 冰箱清单（首页，带冰箱切换器、编辑面板、删除弹窗） | `/` |
| 上传小票（含识别中动画、识别失败提示） | `/upload` |
| 确认页 | `/confirm` |
| 冰箱设置 | `/settings` |

演示小技巧：登录随便填一个邮箱和 6 位密码；上传页底部可以直接演示"正常 / 一样都没认出 / 识别失败"三种结果；设置页输入邀请码 `JOIN42` 可以加入一个新冰箱；首页底部"重置"恢复演示数据。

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

为登录（issue #2：邮箱 + 密码、Google 登录、注册、忘记密码）预留：`users` 表多了 `password_hash`（Google 用户可为空）、`google_id`（唯一）、`email_verified_at`，并要求两种登录方式至少有一种。同一个邮箱用两种方式登录会是同一个账号。登录会话、重置密码令牌等表等 #2 选定登录方案时再加。

## 代码结构

- `app/` 各页面（Next.js App Router）
- `components/` 共用组件：小动物贴纸、图标、编辑面板、确认弹窗、冰箱切换器、清单
- `lib/` 类型、日期与冷冻保质期规则、假数据、数据层（`store.tsx`，接后端时替换这里）
- `db/` 数据库表结构（`schema.ts`）、连接（`index.ts`）、迁移文件（`migrations/`）
- `app/api/health` 数据库健康检查
