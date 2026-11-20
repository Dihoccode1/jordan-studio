import fs from "node:fs/promises";
import path from "node:path";
import { pool, transaction } from "../src/db.js";
export async function migrate() {
  await transaction(async (c) => {
    await c.query("SELECT pg_advisory_xact_lock(440125)");
    await c.query(
      "CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())",
    );
    const files = (await fs.readdir(path.resolve(import.meta.dirname, "../db")))
      .filter((f) => f.endsWith(".sql"))
      .sort();
    for (const file of files) {
      if (
        (await c.query("SELECT 1 FROM schema_migrations WHERE name=$1", [file]))
          .rowCount
      )
        continue;
      await c.query(
        await fs.readFile(
          path.resolve(import.meta.dirname, "../db", file),
          "utf8",
        ),
      );
      await c.query("INSERT INTO schema_migrations(name) VALUES($1)", [file]);
      console.log("Applied", file);
    }
  });
}
if (process.argv[1] === import.meta.filename) {
  try {
    await migrate();
  } finally {
    await pool.end();
  }
}
