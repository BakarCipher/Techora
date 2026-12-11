import { describe, it, expect, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import {
  adminProvisioning,
  provisionAdministrator,
} from "../../src/lib/admin-bootstrap";
describe("development administrator provisioning", () => {
  it("is disabled in production even when development credentials are configured", () =>
    expect(
      adminProvisioning({
        NODE_ENV: "production",
        DEV_ADMIN_USERNAME: "administrator",
        DEV_ADMIN_PASSWORD: "a-development-only-test-secret",
      }),
    ).toBeNull());
  it("requires explicit production opt-in and production environment values", () => {
    expect(
      adminProvisioning({
        NODE_ENV: "production",
        ALLOW_DEFAULT_ADMIN_PROVISIONING: "true",
      }),
    ).toBeNull();
    expect(() =>
      adminProvisioning({
        NODE_ENV: "production",
        ALLOW_DEFAULT_ADMIN_PROVISIONING: "true",
        ADMIN_USERNAME: "owner",
        ADMIN_PASSWORD: "a-production-test-secret",
      }),
    ).toThrow("email");
  });
  it("validates local identities and never contains a built-in password", () => {
    expect(
      adminProvisioning({
        NODE_ENV: "development",
        DEV_ADMIN_USERNAME: "administrator",
      }),
    ).toBeNull();
    const result = adminProvisioning({
      NODE_ENV: "development",
      DEMO_MODE: "true",
      DEV_ADMIN_USERNAME: "administrator",
      DEV_ADMIN_PASSWORD: "a-development-only-test-secret",
    });
    expect(result?.username).toBe("administrator");
    expect(result?.email).toBe("administrator@techora.local");
    expect(result?.demo).toBe(true);
  });
  it("rejects passwords that exceed bcrypt’s byte limit", () =>
    expect(() =>
      adminProvisioning({
        NODE_ENV: "development",
        DEV_ADMIN_USERNAME: "owner",
        DEV_ADMIN_PASSWORD: "🧑".repeat(25),
      }),
    ).toThrow());
  function database(existing: unknown) {
    const tx = {
      $executeRaw: vi.fn().mockResolvedValue(0),
      user: {
        findFirst: vi.fn().mockResolvedValue(existing),
        create: vi
          .fn<
            (args: {
              data: {
                email: string;
                role: string;
                active: boolean;
                status: string;
                mustChangePassword: boolean;
                passwordHash: string;
                authAccounts: { create: { password: string } };
              };
            }) => Promise<{ id: string }>
          >()
          .mockResolvedValue({ id: "new-owner" }),
      },
      role: { update: vi.fn().mockResolvedValue({}) },
      permission: {
        findMany: vi
          .fn()
          .mockResolvedValue([
            { code: "reports.export" },
            { code: "products.update" },
          ]),
      },
      rolePermission: { createMany: vi.fn().mockResolvedValue({ count: 2 }) },
      authAccount: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    };
    return {
      tx,
      db: {
        $transaction: vi.fn(async (callback: (tx: unknown) => unknown) =>
          callback(tx),
        ),
      } as unknown as PrismaClient,
    };
  }
  const environment = {
    NODE_ENV: "development",
    DEV_ADMIN_USERNAME: "administrator",
    DEV_ADMIN_EMAIL: "owner@example.invalid",
    DEV_ADMIN_PASSWORD: "a-development-only-test-secret",
  } as const;
  it("preserves an existing owner's changed password and onboarding state", async () => {
    const { db, tx } = database({
      id: "existing",
      username: "administrator",
      email: environment.DEV_ADMIN_EMAIL,
      role: "ADMIN",
      mustChangePassword: false,
    });
    expect(await provisionAdministrator(db, environment)).toEqual({
      created: false,
      disabled: false,
    });
    expect(tx.user.create).not.toHaveBeenCalled();
    expect(tx.authAccount.updateMany).not.toHaveBeenCalled();
    expect(tx.rolePermission.createMany).toHaveBeenCalledWith(
      expect.objectContaining({ skipDuplicates: true }),
    );
  });
  it("refuses an identity conflict", async () => {
    const { db } = database({
      username: "administrator",
      email: "another@example.invalid",
      role: "ADMIN",
    });
    await expect(provisionAdministrator(db, environment)).rejects.toThrow(
      "conflicts",
    );
  });
  it("creates an active owner with a bcrypt hash and mandatory rotation", async () => {
    const { db, tx } = database(null);
    expect(await provisionAdministrator(db, environment)).toEqual({
      created: true,
      disabled: false,
    });
    const data = tx.user.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      email: environment.DEV_ADMIN_EMAIL,
      role: "ADMIN",
      active: true,
      status: "ACTIVE",
      mustChangePassword: true,
    });
    expect(data.passwordHash).not.toBe(environment.DEV_ADMIN_PASSWORD);
    const { compare } = await import("bcryptjs");
    expect(
      await compare(environment.DEV_ADMIN_PASSWORD, data.passwordHash),
    ).toBe(true);
    expect(data.authAccounts.create.password).toBe(data.passwordHash);
  });
});
