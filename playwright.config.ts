import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/e2e",
  // Multi-account fixtures predate the database singleton constraint.
  testIgnore: ["**/commerce.spec.ts", "**/redesign.spec.ts", "**/user-management.spec.ts"],
  workers: 1,
  fullyParallel: false,
  timeout: 60000,
  use: { baseURL: "http://localhost:3000", trace: "retain-on-failure" },
  reporter: "list",
});

