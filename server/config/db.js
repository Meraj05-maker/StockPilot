import pg from "pg";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

export async function connect(url, path = "./data") {
  let db;
  if (url) {
    const pool = new pg.Pool({ connectionString: url });
    db = {
      query: (...args) => pool.query(...args),
      exec: (sql) => pool.query(sql),
      close: () => pool.end(),
      async transaction(fn) {
        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          const result = await fn(client);
          await client.query("COMMIT");
          return result;
        } catch (e) {
          await client.query("ROLLBACK");
          throw e;
        } finally {
          client.release();
        }
      },
    };
  } else db = new PGlite(path);
  await db.transaction(async (tx) => {
    const run = (sql) => (tx.exec ? tx.exec(sql) : tx.query(sql));
    await run("SELECT pg_advisory_xact_lock(5739012)");
    await run(readFileSync(new URL("../../database/schema.sql", import.meta.url), "utf8"));
  });
  return db;
}
