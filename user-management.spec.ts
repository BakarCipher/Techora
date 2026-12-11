import "dotenv/config";
import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { randomBytes, randomUUID } from "node:crypto";
import { hash, compare } from "bcryptjs";
test.use({ trace: "off" });
test.describe.configure({ mode: "serial" });
const db = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL,
    max: 1,
    idleTimeoutMillis: 100,
  }),
});
const suffix = randomBytes(5).toString("hex"),
  ownerEmail = `qa-management-${suffix}@example.invalid`,
  customerEmail = `qa-managed-customer-${suffix}@example.invalid`,
  staffEmail = `qa-managed-staff-${suffix}@example.invalid`,
  staffUsername = `team_${suffix}`;
const ownerPassword = randomBytes(20).toString("hex"),
  temporaryPassword = randomBytes(20).toString("hex"),
  staffPassword = randomBytes(22).toString("hex"),
  resetPassword = randomBytes(24).toString("hex");
let ownerId = "",
  customerId = "",
  staffId = "",
  orderId = "",
  customerContext: BrowserContext,
  staffContext: BrowserContext,
  ownerPage: Page;
type ActionRequest = { headers: Record<string, string>; body: Buffer };
let cartRequest: ActionRequest,
  statusRequest: ActionRequest,
  roleRequest: ActionRequest,
  productPath = "";
async function captureAction(
  page: Page,
  click: () => Promise<unknown>,
): Promise<ActionRequest> {
  const [request] = await Promise.all([
    page.waitForRequest(
      (r) => r.method() === "POST" && !!r.headers()["next-action"],
    ),
    click(),
  ]);
  const body = request.postDataBuffer();
  if (!body) throw new Error("Missing action request body");
  return {
    body,
    headers: {
      "next-action": request.headers()["next-action"],
      "content-type": request.headers()["content-type"],
      Origin: "http://localhost:3000",
    },
  };
}
async function signIn(page: Page, identifier: string, password: string) {
  await page.goto("/account");
  await page.getByLabel(/Email address or username/).fill(identifier);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}
async function apiSignIn(
  context: BrowserContext,
  email: string,
  password: string,
) {
  const request = () =>
    context.request.post("/api/auth/sign-in/email", {
      headers: { Origin: "http://localhost:3000" },
      data: { email, password },
    });
  let response = await request();
  if (response.status() === 429) {
    const seconds = Math.min(
      12,
      Math.max(1, Number(response.headers()["retry-after"]) || 10),
    );
    await new Promise((resolve) => setTimeout(resolve, (seconds + 1) * 1000));
    response = await request();
  }
  return response;
}
test.beforeAll(async ({ browser }) => {
  if (process.env.DEMO_MODE !== "true")
    throw new Error("Management tests require a development demo database.");
  for (const [email, name, role] of [
    [ownerEmail, "QA Management Owner", "SUPER_ADMIN"],
    [customerEmail, "QA Managed Customer", "CUSTOMER"],
  ]) {
    const user = await db.user.create({
      data: { email, name, role, demo: true },
    });
    await db.authAccount.create({
      data: {
        id: randomUUID(),
        userId: user.id,
        accountId: user.id,
        providerId: "credential",
        password: await hash(ownerPassword, 12),
      },
    });
    if (role === "SUPER_ADMIN") ownerId = user.id;
    else customerId = user.id;
  }
  const order = await db.order.create({
    data: {
      userId: customerId,
      number: "QA-MGMT-" + suffix,
      status: "PENDING",
      subtotal: 10000,
      total: 10000,
      shipping: 0,
      discount: 0,
      demo: true,
      address: {
        recipient: "QA Customer",
        street: "Demo address",
        city: "Lahore",
        phone: "03001234567",
      },
    },
  });
  orderId = order.id;
  const category = await db.category.findFirstOrThrow(),
    brand = await db.brand.findFirstOrThrow();
  const product = await db.product.create({
    data: {
      slug: "qa-management-cart-" + suffix,
      name: "QA Cart Management " + suffix,
      description: "Isolated demo fixture for live-session access checks.",
      categoryId: category.id,
      brandId: brand.id,
      demo: true,
      images: {
        create: { url: "/images/catalog-keyboard-v2.webp", alt: "QA keyboard" },
      },
      variants: {
        create: {
          name: "Standard",
          sku: "QA-MGMT-" + suffix,
          price: 10000,
          stock: 10,
        },
      },
    },
  });
  productPath = "/products/" + product.slug;
  await db.$disconnect();
  const ownerContext = await browser.newContext();
  ownerPage = await ownerContext.newPage();
  await signIn(ownerPage, ownerEmail, ownerPassword);
  await expect(ownerPage).toHaveURL("/admin");
  customerContext = await browser.newContext();
  const customer = await customerContext.newPage();
  await signIn(customer, customerEmail, ownerPassword);
  await expect(customer).toHaveURL("/account");
  await expect(
    customer.getByRole("heading", { name: "Hello, QA." }),
  ).toBeVisible();
  await customer.goto(productPath);
  cartRequest = await captureAction(customer, () =>
    customer.getByRole("button", { name: "Add to bag" }).click(),
  );
  await expect(
    customer.locator('.detail-copy form[aria-busy="true"]'),
  ).toHaveCount(0);
  await expect(customer.locator('.detail-copy [role="alert"]')).toHaveCount(0);
  await expect(
    customer.getByRole("button", { name: "Shopping bag, 1 items" }),
  ).toBeVisible();
  expect(await db.cartItem.count({ where: { userId: customerId } })).toBe(1);
  await db.$disconnect();
  staffContext = await browser.newContext();
});
test.afterAll(async () => {
  await db.product.updateMany({
    where: { slug: "qa-management-cart-" + suffix },
    data: { archived: true, published: false },
  });
  await db.user.updateMany({
    where: { email: { in: [ownerEmail, customerEmail, staffEmail] } },
    data: { active: false, status: "SUSPENDED" },
  });
  await db.authSession.deleteMany({
    where: { user: { email: { in: [ownerEmail, customerEmail, staffEmail] } } },
  });
  await db.$disconnect();
  await ownerPage?.context().close();
  await customerContext?.close();
  await staffContext?.close();
});
test("Super Admin creates staff with unique identity and mandatory temporary-password rotation", async () => {
  await ownerPage.goto("/admin/staff/new");
  await ownerPage
    .getByLabel("Full name", { exact: true })
    .fill("QA Support " + suffix);
  await ownerPage.getByLabel("Username", { exact: true }).fill(staffUsername);
  await ownerPage.getByLabel("Email", { exact: true }).fill(staffEmail);
  await ownerPage
    .getByRole("combobox", { name: "Role", exact: true })
    .selectOption("CUSTOMER_SUPPORT");
  await ownerPage
    .getByLabel("Temporary password", { exact: true })
    .fill(temporaryPassword);
  await ownerPage
    .getByRole("button", { name: "Create staff", exact: true })
    .click();
  await expect(ownerPage.locator("p.success")).toContainText("Account created");
  const staff = await db.user.findUniqueOrThrow({
    where: { email: staffEmail },
    include: { authAccounts: true, staffProfile: true },
  });
  staffId = staff.id;
  expect(staff.mustChangePassword).toBe(true);
  expect(staff.staffProfile?.createdById).toBe(ownerId);
  expect(staff.credentialExpiresAt).not.toBeNull();
  expect(
    await compare(temporaryPassword, staff.authAccounts[0].password!),
  ).toBe(true);
  expect(staff.authAccounts[0].password).not.toBe(temporaryPassword);
  await db.$disconnect();
  const page = await staffContext.newPage();
  await signIn(page, staffUsername, temporaryPassword);
  await expect(page).toHaveURL("/account/change-password");
  expect((await page.request.get("/admin/reports/export")).status()).toBe(403);
  await page.getByLabel("Current password").fill(temporaryPassword);
  await page.getByLabel("New password", { exact: true }).fill(staffPassword);
  await page.getByLabel("Confirm new password").fill(staffPassword);
  await page
    .getByRole("button", { name: "Update password and continue", exact: true })
    .click();
  await expect(page).toHaveURL("/admin/orders");
  const updated = await db.user.findUniqueOrThrow({ where: { id: staffId } });
  expect(updated.mustChangePassword).toBe(false);
  expect(updated.credentialExpiresAt).toBeNull();
  expect(updated.lastLoginAt).not.toBeNull();
  expect(
    await db.passwordResetRecord.count({
      where: { userId: staffId, usedAt: { not: null } },
    }),
  ).toBe(1);
  await db.$disconnect();
  // The unique constraints apply to server submissions as well as the form.
  await ownerPage
    .getByLabel("Full name", { exact: true })
    .fill("QA Duplicate " + suffix);
  await ownerPage.getByLabel("Username", { exact: true }).fill(staffUsername);
  await ownerPage.getByLabel("Email", { exact: true }).fill(staffEmail);
  await ownerPage
    .getByRole("button", { name: "Create staff", exact: true })
    .click();
  await expect(ownerPage.locator("p[role=alert]")).toContainText(
    "already in use",
  );
  expect(await db.user.count({ where: { email: staffEmail } })).toBe(1);
  await db.$disconnect();
});
test("blocking revokes live customer sessions, preserves orders, and unblocking restores login", async () => {
  await ownerPage.goto("/admin/users/" + customerId);
  await ownerPage
    .getByRole("button", { name: "Block User", exact: true })
    .click();
  let dialog = ownerPage.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await ownerPage.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await ownerPage
    .getByRole("button", { name: "Block User", exact: true })
    .click();
  await dialog.getByLabel("Reason").fill("QA account access review");
  statusRequest = await captureAction(ownerPage, () =>
    dialog.getByRole("button", { name: "Block User", exact: true }).click(),
  );
  await expect(dialog).not.toBeVisible();
  await expect(ownerPage.locator(".account-badge")).toHaveText("BLOCKED");
  const blocked = await db.user.findUniqueOrThrow({
    where: { id: customerId },
  });
  expect(blocked.blockedById).toBe(ownerId);
  expect(blocked.blockReason).toBe("QA account access review");
  expect(await db.authSession.count({ where: { userId: customerId } })).toBe(0);
  await db.$disconnect();
  await customerContext.request.post(productPath, {
    headers: cartRequest.headers,
    data: cartRequest.body,
  });
  expect(await db.cartItem.count({ where: { userId: customerId } })).toBe(1);
  expect(
    (await db.cartItem.findFirstOrThrow({ where: { userId: customerId } }))
      .quantity,
  ).toBe(1);
  expect(
    (await db.order.findUniqueOrThrow({ where: { id: orderId } })).total,
  ).toBe(10000);
  await db.$disconnect();
  let login = await apiSignIn(customerContext, customerEmail, ownerPassword);
  expect(login.status()).toBe(403);
  await ownerPage
    .getByRole("button", { name: "Unblock User", exact: true })
    .click();
  dialog = ownerPage.getByRole("dialog");
  await dialog
    .getByRole("button", { name: "Unblock User", exact: true })
    .click();
  await expect(dialog).not.toBeVisible();
  await expect(ownerPage.locator(".account-badge")).toHaveText("ACTIVE");
  login = await apiSignIn(customerContext, customerEmail, ownerPassword);
  expect(login.status()).toBe(200);
  expect(await db.order.count({ where: { userId: customerId } })).toBe(1);
  expect(
    await db.auditLog.count({
      where: {
        entityId: customerId,
        action: { in: ["user.blocked", "user.unblock"] },
      },
    }),
  ).toBe(2);
  await db.$disconnect();
});
test("staff cannot mutate owner access or escalate roles, and role changes revoke old sessions", async () => {
  await ownerPage.goto("/admin/users/" + staffId);
  const page = staffContext.pages()[0];
  await page.goto("/account/orders/" + orderId);
  await expect(
    page.getByRole("heading", { name: "QA-MGMT-" + suffix, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Update order", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Record financial update", exact: true }),
  ).toHaveCount(0);
  expect((await page.request.get("/admin/reports/export")).status()).toBe(403);
  for (const path of [
    "/admin/staff/new",
    "/admin/users",
    "/admin/audit",
    "/admin/pricing",
  ]) {
    await page.goto(path);
    await expect(
      page.getByRole("heading", { name: "Something needs a quick reset." }),
    ).toBeVisible();
  }
  await page.request.post("/admin/users/" + customerId, {
    headers: statusRequest.headers,
    data: Buffer.from(
      statusRequest.body.toString().replaceAll(customerId, ownerId),
    ),
  });
  expect(
    (await db.user.findUniqueOrThrow({ where: { id: ownerId } })).status,
  ).toBe("ACTIVE");
  expect(
    (await db.user.findUniqueOrThrow({ where: { id: staffId } })).role,
  ).toBe("CUSTOMER_SUPPORT");
  await db.$disconnect();
  await ownerPage
    .getByRole("combobox", { name: "Role", exact: true })
    .selectOption("INVENTORY_MANAGER");
  roleRequest = await captureAction(ownerPage, () =>
    ownerPage
      .getByRole("button", { name: "Save account", exact: true })
      .click(),
  );
  await expect(ownerPage.locator("p.success")).toContainText(
    "sessions were revoked",
  );
  expect(await db.authSession.count({ where: { userId: staffId } })).toBe(0);
  await db.$disconnect();
  await page.goto("/admin/inventory");
  await expect(page).toHaveURL(/\/account/);
  await signIn(page, staffUsername, staffPassword);
  await expect(page).toHaveURL("/admin/inventory");
  await page.request.post("/admin/users/" + staffId, {
    headers: roleRequest.headers,
    data: Buffer.from(
      roleRequest.body
        .toString()
        .replaceAll("INVENTORY_MANAGER", "SUPER_ADMIN"),
    ),
  });
  expect(
    (await db.user.findUniqueOrThrow({ where: { id: staffId } })).role,
  ).toBe("INVENTORY_MANAGER");
  await db.$disconnect();
  await page.goto("/admin/orders");
  await expect(
    page.getByRole("heading", { name: "Something needs a quick reset." }),
  ).toBeVisible();
});
test("staff reset credentials expire, revoke sessions and are consumed on rotation", async () => {
  await ownerPage.goto("/admin/users/" + staffId);
  for (const [button, status] of [
    ["Suspend Staff", "SUSPENDED"],
    ["Set Pending", "PENDING"],
  ]) {
    await ownerPage.getByRole("button", { name: button, exact: true }).click();
    let confirmation = ownerPage.getByRole("dialog");
    await confirmation.getByLabel("Reason").fill("QA temporary access review");
    await confirmation
      .getByRole("button", { name: button, exact: true })
      .click();
    await expect(confirmation).not.toBeVisible();
    await expect(ownerPage.locator(".account-badge")).toHaveText(status);
    const denied = await apiSignIn(staffContext, staffEmail, staffPassword);
    expect(denied.status()).toBe(403);
    await ownerPage
      .getByRole("button", { name: "Activate account", exact: true })
      .click();
    confirmation = ownerPage.getByRole("dialog");
    await confirmation
      .getByRole("button", { name: "Activate account", exact: true })
      .click();
    await expect(confirmation).not.toBeVisible();
  }
  await ownerPage
    .getByRole("button", { name: "Reset staff password", exact: true })
    .click();
  const dialog = ownerPage.getByRole("dialog");
  await dialog
    .getByLabel("Temporary password", { exact: true })
    .fill(resetPassword);
  await dialog
    .getByRole("button", { name: "Set temporary password", exact: true })
    .click();
  await expect(dialog).not.toBeVisible();
  expect(await db.authSession.count({ where: { userId: staffId } })).toBe(0);
  await db.user.update({
    where: { id: staffId },
    data: { credentialExpiresAt: new Date(Date.now() - 1000) },
  });
  await db.$disconnect();
  let login = await apiSignIn(staffContext, staffEmail, resetPassword);
  expect(login.status()).toBe(403);
  await db.user.update({
    where: { id: staffId },
    data: { credentialExpiresAt: new Date(Date.now() + 3600000) },
  });
  await db.$disconnect();
  const page = staffContext.pages()[0];
  await signIn(page, staffUsername, resetPassword);
  await expect(page).toHaveURL("/account/change-password");
  await page.getByLabel("Current password").fill(resetPassword);
  await page.getByLabel("New password", { exact: true }).fill(staffPassword);
  await page.getByLabel("Confirm new password").fill(staffPassword);
  await page
    .getByRole("button", { name: "Update password and continue", exact: true })
    .click();
  await expect(page).toHaveURL("/admin/inventory");
  login = await apiSignIn(staffContext, staffEmail, resetPassword);
  expect(login.status()).not.toBe(200);
  expect(
    await db.passwordResetRecord.count({
      where: { userId: staffId, usedAt: null },
    }),
  ).toBe(0);
  await db.$disconnect();
});
test("user search, status filters, audit details and responsive management layouts work", async () => {
  await ownerPage.goto("/admin/users");
  await ownerPage
    .getByLabel("Search users", { exact: true })
    .fill(staffUsername);
  await ownerPage
    .getByRole("button", { name: "Apply filters", exact: true })
    .click();
  await expect(ownerPage.locator(".management-table tbody tr")).toHaveCount(1);
  await expect(ownerPage.locator(".management-table tbody")).toContainText(
    staffEmail,
  );
  await ownerPage
    .getByRole("combobox", { name: "Account status", exact: true })
    .selectOption("PENDING");
  await ownerPage
    .getByRole("button", { name: "Apply filters", exact: true })
    .click();
  await expect(ownerPage.locator(".management-table tbody tr")).toHaveCount(0);
  await ownerPage
    .getByRole("combobox", { name: "Account status", exact: true })
    .selectOption("ACTIVE");
  await ownerPage
    .getByRole("combobox", { name: "Role", exact: true })
    .selectOption("INVENTORY_MANAGER");
  await ownerPage
    .getByRole("button", { name: "Apply filters", exact: true })
    .click();
  await expect(ownerPage.locator(".management-table tbody tr")).toHaveCount(1);
  await ownerPage.goto("/admin/users?sort=oldest");
  await ownerPage.getByRole("link", { name: "Next", exact: true }).click();
  await expect(ownerPage).toHaveURL(/page=2/);
  await expect(ownerPage.getByText(/Page 2 of/)).toBeVisible();
  await ownerPage.getByRole("link", { name: "Previous", exact: true }).click();
  await expect(ownerPage).toHaveURL(/page=1/);
  await ownerPage.goto("/admin/users/" + ownerId);
  await expect(
    ownerPage.getByText("Your own access is protected.", { exact: false }),
  ).toBeVisible();
  await expect(
    ownerPage.getByRole("button", { name: "Block User", exact: true }),
  ).toHaveCount(0);
  await ownerPage.goto("/admin/audit?target=" + staffId);
  await expect(ownerPage.locator(".management-table tbody")).toContainText(
    "staff.create",
  );
  await expect(ownerPage.locator(".management-table tbody")).toContainText(
    "user.role.change",
  );
  await expect(ownerPage.locator(".management-table tbody")).toContainText(
    "staff.password.reset",
  );
  await ownerPage.locator("summary").first().click();
  await expect(ownerPage.locator(".audit-details").first()).toBeVisible();
  const logs = await db.auditLog.findMany({
    where: { OR: [{ actorId: ownerId }, { entityId: staffId }] },
  });
  const serialized = JSON.stringify(logs);
  for (const secret of [
    temporaryPassword,
    staffPassword,
    resetPassword,
    ownerPassword,
  ])
    expect(serialized).not.toContain(secret);
  await db.$disconnect();
  for (const width of [375, 768, 1024, 1440]) {
    await ownerPage.setViewportSize({ width, height: 900 });
    for (const path of [
      "/admin/users",
      "/admin/staff",
      "/admin/staff/new",
      "/admin/users/" + staffId,
      "/admin/audit",
    ]) {
      await ownerPage.goto(path);
      await expect(ownerPage.locator(".admin-content h1")).toBeVisible();
      expect(
        await ownerPage.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    if (width === 1440) {
      await ownerPage.goto("/admin/users");
      await expect(ownerPage.locator(".management-table")).toBeVisible();
      expect(
        await ownerPage
          .locator(".user-management-table")
          .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      ).toBe(true);
      await ownerPage.screenshot({
        path: "docs/screenshots/user-management-desktop.png",
        fullPage: true,
      });
    }
    if (width === 375) {
      await ownerPage.goto("/admin/users/" + staffId);
      await expect(ownerPage.locator(".account-badge")).toBeVisible();
      await ownerPage.screenshot({
        path: "docs/screenshots/staff-details-mobile.png",
        fullPage: true,
      });
    }
  }
});
