// 数据库表结构：和 PRD 第 4 节一致（4 张表：users / fridges / fridge_members / items）
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const fridgeType = pgEnum("fridge_type", ["personal", "shared"]);
export const animal = pgEnum("animal", ["cat", "bear", "bunny", "penguin", "dog", "hamster"]);
export const category = pgEnum("category", ["red_meat", "mince", "poultry", "fish", "seafood", "other"]);
export const storage = pgEnum("storage", ["chilled", "frozen"]);

/**
 * 用户。PRD 的 4 个字段之外，为登录（issue #2）预留了：
 * - password_hash：邮箱 + 密码登录时存密码哈希（Google 登录的用户可以为空）
 * - google_id：Google 登录时存 Google 账号的 sub（唯一）
 * - email_verified_at：邮箱验证时间（Google 登录直接算已验证）
 * 两种登录方式至少要有一种。邮箱不区分大小写唯一，同一个邮箱两种方式登录是同一个账号。
 */
export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    displayName: text("display_name").notNull(),
    passwordHash: text("password_hash"),
    googleId: text("google_id").unique(),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("users_email_lower_unique").on(sql`lower(${t.email})`),
    check("users_has_login_method", sql`${t.passwordHash} IS NOT NULL OR ${t.googleId} IS NOT NULL`),
  ],
);

/** 冰箱。共享冰箱必须有邀请码（6 位，由应用生成），个人冰箱没有。 */
export const fridges = pgTable(
  "fridges",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull().default("我的冰箱"),
    type: fridgeType("type").notNull(),
    inviteCode: text("invite_code").unique(),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check(
      "fridges_invite_code_only_shared",
      sql`(${t.type} = 'shared') = (${t.inviteCode} IS NOT NULL)`,
    ),
  ],
);

/** 冰箱成员。fridge_id + user_id 联合唯一；删除冰箱时一起删。小动物按加入顺序由应用分配。 */
export const fridgeMembers = pgTable(
  "fridge_members",
  {
    fridgeId: uuid("fridge_id")
      .notNull()
      .references(() => fridges.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    animal: animal("animal").notNull(),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ name: "fridge_members_fridge_user_pk", columns: [t.fridgeId, t.userId] })],
);

/** 食物。删除冰箱时一起删。数量必须大于 0，可以是小数（比如 0.5 kg）。 */
export const items = pgTable(
  "items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fridgeId: uuid("fridge_id")
      .notNull()
      .references(() => fridges.id, { onDelete: "cascade" }),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id),
    name: text("name").notNull(),
    receiptText: text("receipt_text"),
    category: category("category").notNull().default("other"),
    quantity: numeric("quantity", { mode: "number" }).notNull().default(1),
    unit: text("unit"),
    storage: storage("storage").notNull().default("chilled"),
    purchaseDate: date("purchase_date").notNull().default(sql`CURRENT_DATE`),
    expiryDate: date("expiry_date"),
    // 快过期提醒（issue #10）：用户打开了提醒，到期前一天发手机通知；发过一次记下时间，改了日期再清空
    remind: boolean("remind").notNull().default(false),
    remindedAt: timestamp("reminded_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("items_quantity_positive", sql`${t.quantity} > 0`)],
);

/**
 * 登录会话（issue #2）。浏览器 cookie 里放随机令牌，这里只存它的 SHA-256，
 * 数据库泄露也拿不到能直接用的令牌。过期或退出登录就删掉。
 */
export const sessions = pgTable(
  "sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/** 重设密码令牌（issue #2）。同样只存哈希；1 小时有效，用过一次就作废（used_at 有值）。 */
export const passwordResetTokens = pgTable(
  "password_reset_tokens",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("password_reset_tokens_user_idx").on(t.userId)],
);

/**
 * 确认页每次保存的记录（issue #8），用来防重复保存：确认页的草稿带一个随机 id，
 * 同一个 id 只能存一次。保存请求发出去后刷新页面、返回再点保存，都不会再存一遍。
 */
export const receiptSaves = pgTable("receipt_saves", {
  id: uuid("id").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  fridgeId: uuid("fridge_id").notNull(),
  itemCount: numeric("item_count", { mode: "number" }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * 手机通知订阅（issue #10）。一个用户可以在几台手机 / 电脑上都打开通知，每台一行。
 * endpoint 是浏览器推送服务给的地址（唯一）；p256dh、auth 是加密通知内容用的公钥。
 * 推送服务说这个订阅失效了（404 / 410）就删掉。
 */
export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    endpoint: text("endpoint").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("push_subscriptions_user_idx").on(t.userId)],
);
