// 服务端用的数据库连接（只在服务端代码里 import）
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { sql?: postgres.Sql };

function getSql() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("缺少环境变量 DATABASE_URL（见 .env.example）");
  // 开发时热更新会重复执行模块，复用同一个连接池
  globalForDb.sql ??= postgres(url, { max: 5, prepare: false });
  return globalForDb.sql;
}

export function getDb() {
  return drizzle(getSql(), { schema });
}

export { schema };
