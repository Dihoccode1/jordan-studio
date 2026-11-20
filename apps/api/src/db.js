import pg from "pg";
import fs from "node:fs";
import { config } from "./config.js";
pg.types.setTypeParser(1700, Number);
pg.types.setTypeParser(20, Number);
export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  max: 10,
  ssl:
    process.env.DB_SSL === "true"
      ? {
          rejectUnauthorized: true,
          ...(process.env.DB_SSL_CA
            ? { ca: process.env.DB_SSL_CA.replaceAll("\\n", "\n") }
            : /\.supabase\.(co|com)(:|\/|$)/.test(config.databaseUrl || "")
              ? {
                  ca: fs.readFileSync(
                    new URL("../certs/supabase-ca.crt", import.meta.url),
                    "utf8",
                  ),
                }
              : {}),
        }
      : false,
  connectionTimeoutMillis: 10000,
});
export async function transaction(fn) {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const result = await fn(c);
    await c.query("COMMIT");
    return result;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
export const one = async (db, sql, params = []) =>
  (await db.query(sql, params)).rows[0];
