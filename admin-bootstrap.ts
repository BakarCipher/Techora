import { hash } from "bcryptjs";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
export function adminProvisioning(env: NodeJS.ProcessEnv) {
  const production = env.NODE_ENV === "production";
  if (production && env.ALLOW_DEFAULT_ADMIN_PROVISIONING !== "true")
    return null;
  const username = production ? env.ADMIN_USERNAME : env.DEV_ADMIN_USERNAME;
  const password = production ? env.ADMIN_PASSWORD : env.DEV_ADMIN_PASSWORD;
  if (!username || !password) return null;
  const email = production
    ? env.ADMIN_EMAIL
    : env.DEV_ADMIN_EMAIL || `${username}@techora.local`;
  if (!email)
    throw new Error(
      "An explicit administrator email is required in production.",
    );
  const values = {
    username: z
      .string()
      .regex(/^[a-z][a-z0-9_]{2,31}$/)
      .parse(username.toLowerCase()),
    email: z.email().parse(email.toLowerCase()),
    password: z.string().min(10).max(72).parse(password),
    demo: !production && env.DEMO_MODE === "true",
  };
  if (Buffer.byteLength(values.password) > 72)
    throw new Error("Administrator password exceeds bcrypt byte limit.");
  return values;
}
export async function provisionAdministrator(
  db: PrismaClient,
  env: NodeJS.ProcessEnv,
) {
  const config = adminProvisioning(env);
  if (!config) return { created: false, disabled: true };
  return db.$transaction(
    async (tx) => {
      // Serialize first-time provisioning across simultaneous setup processes.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(781413027)`;
      const existing = await tx.user.findFirst();
      if (existing) {
        if (
          existing.role !== "ADMIN" ||
          existing.username !== config.username ||
          existing.email !== config.email
        ) {
          throw new Error(
            "Administrator identity conflicts with an existing account.",
          );
        }
        await grantAdministratorPermissions(tx);
        return { created: false, disabled: false };
      }
      const passwordHash = await hash(config.password, 12);
      const user = await tx.user.create({
        data: {
          email: config.email,
          username: config.username,
          name: "Administrator",
          role: "ADMIN",
          passwordHash,
          mustChangePassword: true,
          active: true,
          status: "ACTIVE",
          demo: config.demo,
          authAccounts: {
            create: {
              id: crypto.randomUUID(),
              accountId: crypto.randomUUID(),
              providerId: "credential",
              password: passwordHash,
            },
          },
        },
      });
      await tx.authAccount.updateMany({
        where: { userId: user.id, providerId: "credential" },
        data: { accountId: user.id },
      });
      await grantAdministratorPermissions(tx);
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "administrator.bootstrap",
          resource: "administrator",
          entityId: user.id,
        },
      });
      return { created: true, disabled: false };
    },
    { timeout: 15000 },
  );
}

async function grantAdministratorPermissions(
  tx: import("@prisma/client").Prisma.TransactionClient,
) {
  await tx.role.update({
    where: { code: "ADMIN" },
    data: { name: "Super Admin" },
  });
  const permissions = await tx.permission.findMany();
  await tx.rolePermission.createMany({
    data: permissions.map((p) => ({
      roleCode: "ADMIN",
      permissionCode: p.code,
    })),
    skipDuplicates: true,
  });
}
