import { spawn } from "node:child_process";
const commands = {
  dev: ["node_modules/next/dist/bin/next", "dev", "--webpack"],
  build: ["node_modules/next/dist/bin/next", "build", "--webpack"],
  start: ["node_modules/next/dist/bin/next", "start"],
  lint: ["node_modules/eslint/bin/eslint.js", "."],
  typecheck: ["node_modules/typescript/bin/tsc", "--noEmit"],
  test: ["node_modules/vitest/vitest.mjs", "run"],
  "test:e2e": ["node_modules/@playwright/test/cli.js", "test"],
  "db:generate": ["node_modules/prisma/build/index.js", "generate"],
  "db:migrate": ["node_modules/prisma/build/index.js", "migrate", "deploy"],
  "db:seed": ["--import", "tsx", "prisma/seed.ts"],
  "admin:create": ["--import", "tsx", "scripts/create-admin.ts"],
  "admin:seed": ["--import", "tsx", "scripts/seed-default-admin.ts"],
  "db:local": ["scripts/local-db.mjs"],
  "db:local:setup": ["scripts/setup-local.mjs"],
};
const command = commands[process.argv[2]];
if (!command) throw new Error("Unknown command");
const child = spawn(process.execPath, [...command, ...process.argv.slice(3)], {
  stdio: "inherit",
  shell: false,
});
child.on("exit", (code) => {
  if (code === 0 && process.argv[2] === "db:migrate") {
    const seed = spawn(
      process.execPath,
      ["--import", "tsx", "scripts/seed-default-admin.ts"],
      { stdio: "inherit", shell: false },
    );
    seed.on("exit", (seedCode) => process.exit(seedCode ?? 1));
  } else process.exit(code ?? 1);
});
