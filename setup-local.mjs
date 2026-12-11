import { writeFile, readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
try {
  await readFile(".env");
} catch {
  await writeFile(
    ".env",
    `DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5433/postgres?connection_limit=1"\nSESSION_SECRET="${randomBytes(32).toString("hex")}"\nAPP_URL="http://localhost:3000"\nDEMO_MODE="true"\n`,
  );
}
await import("./migrate-local.mjs");
const seed = spawnSync(
  process.execPath,
  ["--import", "tsx", "scripts/seed-default-admin.ts"],
  { stdio: "inherit" },
);
if (seed.status !== 0) process.exit(seed.status ?? 1);
console.log("Local environment and PostgreSQL schema ready.");
