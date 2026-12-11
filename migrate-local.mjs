import "dotenv/config";
import pg from "pg";
import { readFile, readdir } from "node:fs/promises";
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
await client.query(
  "CREATE TABLE IF NOT EXISTS _techora_local_migrations (name TEXT PRIMARY KEY)",
);
for (const name of (await readdir("prisma/migrations"))
  .filter((n) => !n.endsWith(".toml"))
  .sort()) {
  const found = await client.query(
    "SELECT name FROM _techora_local_migrations WHERE name=$1",
    [name],
  );
  if (found.rowCount) continue;
  if (name.endsWith("_initial")) {
    const exists = await client.query(
      `SELECT tablename FROM pg_tables WHERE tablename='Product'`,
    );
    if (exists.rowCount) {
      await client.query(
        "INSERT INTO _techora_local_migrations(name) VALUES($1)",
        [name],
      );
      continue;
    }
  }
  await client.query("BEGIN");
  try {
    await client.query(
      await readFile("prisma/migrations/" + name + "/migration.sql", "utf8"),
    );
    await client.query(
      "INSERT INTO _techora_local_migrations(name) VALUES($1)",
      [name],
    );
    await client.query("COMMIT");
    console.log("Applied " + name);
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  }
}
await client.end();
