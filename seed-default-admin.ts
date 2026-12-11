import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { provisionAdministrator } from "../src/lib/admin-bootstrap";
const db = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL,
    max: 1,
    idleTimeoutMillis: 100,
  }),
});
try {
  const result = await provisionAdministrator(db, process.env);
  console.log(
    result.disabled
      ? "Default administrator provisioning is disabled."
      : result.created
        ? "Local administrator created. First-login password change is required."
        : "Administrator already exists. Existing password and onboarding state preserved.",
  );
} finally {
  await db.$disconnect();
}
