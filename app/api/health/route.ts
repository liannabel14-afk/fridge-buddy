// 健康检查：能连上数据库、所有表都在就返回 ok
import { sql } from "drizzle-orm";
import { getDb } from "@/db";

export const dynamic = "force-dynamic";

const TABLES = ["users", "fridges", "fridge_members", "items", "sessions", "password_reset_tokens"];

export async function GET() {
  try {
    const rows = await getDb().execute<{ table_name: string }>(sql`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name IN ${TABLES}
    `);
    const found = new Set(rows.map((r) => r.table_name));
    const missing = TABLES.filter((t) => !found.has(t));
    if (missing.length) {
      return Response.json({ status: "error", db: "connected", missing_tables: missing }, { status: 503 });
    }
    return Response.json({ status: "ok", db: "connected" });
  } catch (err) {
    console.error("health check failed", err);
    return Response.json({ status: "error", db: "unreachable" }, { status: 503 });
  }
}
