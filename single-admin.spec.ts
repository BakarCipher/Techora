import "dotenv/config";
import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
test.use({ trace: "off" });

test("sign-up is closed and the database allows only the active administrator", async ({
  page,
  request,
}) => {
  await page.goto("/account?register=1");
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Create account" }),
  ).toHaveCount(0);
  const signup = await request.post("/api/auth/sign-up/email", {
    headers: { Origin: "http://localhost:3000" },
    data: {
      name: "QA Signup",
      email: "qa-single-admin@example.invalid",
      password: "Fixture-password-1234",
    },
  });
  expect(signup.status()).toBe(400);
  await page.goto("/admin/users");
  await expect(page).toHaveURL(/\/account\?login=1/);

  const db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
  try {
    expect(
      await db.user.findMany({
        select: { role: true, active: true, status: true },
      }),
    ).toEqual([{ role: "ADMIN", active: true, status: "ACTIVE" }]);
    expect(
      await db.role.findMany({ select: { code: true, name: true } }),
    ).toEqual([{ code: "ADMIN", name: "Super Admin" }]);
    expect(
      await db.rolePermission.count({ where: { roleCode: "ADMIN" } }),
    ).toBe(await db.permission.count());
    await expect(
      db.user.create({
        data: {
          name: "QA Duplicate",
          email: "qa-single-admin@example.invalid",
        },
      }),
    ).rejects.toMatchObject({ code: "P2002" });
  } finally {
    await db.$disconnect();
  }
});

test("configured initial admin credential signs in and requires password rotation", async ({
  page,
}) => {
  const response = await page.request.post("/api/auth/sign-in/email", {
    headers: { Origin: "http://localhost:3000" },
    data: {
      email: process.env.DEV_ADMIN_EMAIL,
      password: process.env.DEV_ADMIN_PASSWORD,
    },
  });
  expect(response.status()).toBe(200);
  await page.goto("/admin");
  await expect(page).toHaveURL("/account/change-password");
  expect((await page.request.get("/admin/reports/export")).status()).toBe(403);
  await page.request.post("/api/auth/sign-out", {
    headers: { Origin: "http://localhost:3000" },
  });
});
