import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hash } from "bcryptjs";
import { z } from "zod";
const db = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL,
    max: 1,
    idleTimeoutMillis: 1000,
  }),
});
try {
  const email = z.email().parse(process.env.ADMIN_EMAIL);
  const password = z
    .string()
    .min(14)
    .max(72)
    .parse(process.env.ADMIN_PASSWORD);
  if(Buffer.byteLength(password)>72)throw new Error('Password must be at most 72 UTF-8 bytes.');
  const existing = await db.user.findFirst();
  if (existing)
    throw new Error(
      "The administrator account already exists.",
    );
  const passwordHash=await hash(password,12);
  await db.$transaction(async tx=>{const user=await tx.user.create({
    data: {
      email,
      username: "administrator",
      name: process.env.ADMIN_NAME || "Store administrator",
      role: "ADMIN",
      passwordHash,
      demo:process.env.DEMO_MODE==='true',
    },
  });
  await tx.authAccount.create({
    data: {
      id: "credential-" + user.id,
      providerId: "credential",
      accountId: user.id,
      userId: user.id,
      password: user.passwordHash,
    },
  });
  });
  console.log("Administrator created. No plaintext credentials were written to disk.");
} finally {
  await db.$disconnect();
}
