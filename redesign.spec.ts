import "dotenv/config";
import { test, expect, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { randomBytes } from "node:crypto";
import { compare } from "bcryptjs";
import { provisionAdministrator } from "../../src/lib/admin-bootstrap";

// Never record credentials from the private local bootstrap configuration.
test.use({ trace: "off" });
const db = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL,
    max: 1,
    idleTimeoutMillis: 100,
  }),
});
const suffix = randomBytes(6).toString("hex"),
  username = "qa_owner_" + suffix,
  email = "qa-redesign-" + suffix + "@example.invalid";
const initialPassword = randomBytes(20).toString("hex"),
  newPassword = randomBytes(24).toString("hex");
let ownerId = "";
test.beforeAll(async () => {
  if (process.env.DEMO_MODE !== "true")
    throw new Error("Use a dedicated development database.");
  await provisionAdministrator(db, {
    ...process.env,
    NODE_ENV: "development",
    DEV_ADMIN_USERNAME: username,
    DEV_ADMIN_EMAIL: email,
    DEV_ADMIN_PASSWORD: initialPassword,
  });
  ownerId = (await db.user.findUniqueOrThrow({ where: { username } })).id;
  await db.$disconnect();
});
test.afterAll(async () => {
  await db.authSession.deleteMany({ where: { userId: ownerId } });
  await db.user.updateMany({
    where: { id: ownerId },
    data: { active: false, status: "SUSPENDED" },
  });
  await db.$disconnect();
});
async function signIn(page: Page) {
  await page.goto("/account");
  await page.getByLabel("Email address or username").fill(username);
  await page.getByLabel("Password", { exact: true }).fill(newPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/admin");
}
async function noOverflow(page: Page) {
  await expect
    .poll(
      () =>
        page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      {
        message: "Responsive content settles within the viewport after resize",
      },
    )
    .toBe(true);
}

test("every desktop dropdown closes on toggle, outside click, switching, Escape, scroll, and navigation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  const categories = page.locator(".desktop-primary-nav .nav-trigger");
  expect(await categories.count()).toBeGreaterThanOrEqual(4);
  for (let i = 0; i < (await categories.count()); i++) {
    const trigger = categories.nth(i);
    await trigger.click();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    const panel = page.locator(
      "#" + (await trigger.getAttribute("aria-controls")),
    );
    await expect(panel).toBeVisible();
    await trigger.click();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(panel).not.toBeVisible();
  }
  await categories.nth(0).click();
  await categories.nth(1).click();
  await expect(categories.nth(0)).toHaveAttribute("aria-expanded", "false");
  await expect(categories.nth(1)).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(".mega-panel")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(categories.nth(1)).toBeFocused();
  await expect(page.locator(".mega-panel")).toHaveCount(0);
  await categories.nth(0).click();
  await page.mouse.click(30, 700);
  await expect(categories.nth(0)).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator(".mega-panel")).toHaveCount(0);
  const account = page.getByRole("button", {
    name: "Your account",
    exact: true,
  });
  await account.click();
  await expect(page.locator(".account-panel")).toBeVisible();
  await account.click();
  await expect(page.locator(".account-panel")).toHaveCount(0);
  await account.click();
  await page.evaluate(() => window.scrollBy(0, 250));
  await expect(account).toHaveAttribute("aria-expanded", "false");
  await page.evaluate(() => window.scrollTo(0, 0));
  await categories.nth(0).focus();
  await page.keyboard.press("ArrowDown");
  const firstPanel = page.locator(
    "#" + (await categories.nth(0).getAttribute("aria-controls")),
  );
  await expect(firstPanel.getByRole("link").first()).toBeFocused();
  await page.keyboard.press("End");
  await expect(firstPanel.getByRole("link").last()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(categories.nth(0)).toBeFocused();
  await categories.nth(0).click();
  await firstPanel.getByRole("link").first().click();
  await expect(page).toHaveURL(/\/products\?category=/);
  await expect(page.locator(".mega-panel")).toHaveCount(0);
  await page.evaluate(() => {
    (
      window as unknown as { techoraNavigationMarker?: boolean }
    ).techoraNavigationMarker = true;
  });
  await page
    .getByRole("button", { name: "Search products", exact: true })
    .click();
  await page.getByLabel("Search catalog").fill("keyboard");
  await page.getByLabel("Search catalog").press("Enter");
  await expect(page).toHaveURL(/q=keyboard/);
  await expect(page.locator(".search-panel")).toHaveCount(0);
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { techoraNavigationMarker?: boolean })
          .techoraNavigationMarker,
    ),
  ).toBe(true);
  await account.click();
  await page
    .locator(".account-panel")
    .getByRole("link", { name: "Sign in / register" })
    .click();
  await expect(page).toHaveURL("/account");
  await expect(page.locator(".account-panel")).toHaveCount(0);
});

test("cart and mobile navigation handle Escape, backdrop clicks, interrupted animations, and route changes", async ({
  page,
}) => {
  await page.goto("/");
  await page.setViewportSize({ width: 1440, height: 1000 });
  const category = page.locator(".desktop-primary-nav .nav-trigger").first();
  await category.click();
  const bag = page.getByRole("button", { name: /Shopping bag,/ });
  await bag.click();
  await expect(
    page.getByRole("dialog", { name: /The good stuff/ }),
  ).toBeVisible();
  await expect(category).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator(".mega-panel")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("dialog", { name: /The good stuff/ }),
  ).not.toBeVisible();
  await expect(bag).toBeFocused();
  for (let i = 0; i < 3; i++) {
    await category.click();
    await category.click();
  }
  await expect(page.locator(".mega-panel")).toHaveCount(0);
  await expect(category).toHaveAttribute("aria-expanded", "false");
  await bag.click();
  await page.mouse.click(20, 350);
  await expect(
    page.getByRole("dialog", { name: /The good stuff/ }),
  ).not.toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  const opener = page.getByRole("button", {
    name: "Open navigation",
    exact: true,
  });
  await opener.click();
  const dialog = page.getByRole("dialog", {
    name: "Mobile navigation",
    exact: true,
  });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(opener).toBeFocused();
  await opener.click();
  await dialog
    .getByRole("button", { name: "Close navigation", exact: true })
    .click();
  await expect(dialog).not.toBeVisible();
  await opener.click();
  await page.mouse.click(374, 400);
  await expect(dialog).not.toBeVisible();
  await opener.click();
  await dialog.getByRole("link", { name: "Explore everything" }).click();
  await expect(page).toHaveURL("/products");
  await expect(dialog).not.toBeVisible();
  await noOverflow(page);
  const filters = page.getByRole("button", { name: "Filters & sort" });
  await filters.click();
  const filterDialog = page.getByRole("dialog", {
    name: "Find your kind of tech.",
  });
  await expect(filterDialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(filterDialog).not.toBeVisible();
  await filters.click();
  await filterDialog.getByLabel("Search", { exact: true }).fill("keyboard");
  await filterDialog.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(/q=keyboard/);
  await expect(filterDialog).not.toBeVisible();
  await noOverflow(page);
  await filters.click();
  await filterDialog.getByRole("link", { name: "Clear filters" }).click();
  await expect(page).toHaveURL("/products");
  await expect(filterDialog).not.toBeVisible();
  await filters.click();
  await expect(filterDialog.getByLabel("Search", { exact: true })).toHaveValue(
    "",
  );
  await page.keyboard.press("Escape");
});

test.describe.serial("Administrator onboarding", () => {
  test("requested development administrator authenticates, remains gated, and has every owner permission", async ({
    page,
  }) => {
    const configured = process.env.DEV_ADMIN_USERNAME;
    expect(configured).toBeTruthy();
    const user = await db.user.findUniqueOrThrow({
      where: { username: configured! },
      include: { authAccounts: true },
    });
    expect(user.role).toBe("SUPER_ADMIN");
    expect(user.active).toBe(true);
    expect(
      await db.rolePermission.count({ where: { roleCode: user.role } }),
    ).toBe(await db.permission.count());
    if (!user.mustChangePassword) {
      await db.$disconnect();
      return;
    }
    expect(
      await compare(
        process.env.DEV_ADMIN_PASSWORD!,
        user.authAccounts.find((a) => a.providerId === "credential")
          ?.password ?? "",
      ),
    ).toBe(true);
    expect(user.passwordHash.startsWith("$2")).toBe(true);
    await db.$disconnect();
    const response = await page.request.post("/api/auth/sign-in/email", {
      headers: { Origin: "http://localhost:3000" },
      data: { email: user.email, password: process.env.DEV_ADMIN_PASSWORD },
    });
    expect(response.status()).toBe(200);
    await page.goto("/admin");
    await expect(page).toHaveURL("/account/change-password");
    expect(
      (await page.request.get("/admin/reports/export?format=csv")).status(),
    ).toBe(403);
    expect(
      (await page.request.get("/admin/inventory/export?format=csv")).status(),
    ).toBe(403);
    expect(
      (
        await page.request.post("/admin/upload", {
          headers: { Origin: "http://localhost:3000" },
        })
      ).status(),
    ).toBe(403);
    await page.request.post("/api/auth/sign-out", {
      headers: { Origin: "http://localhost:3000" },
    });
    expect(
      (await db.user.findUniqueOrThrow({ where: { id: user.id } }))
        .mustChangePassword,
    ).toBe(true);
    await db.$disconnect();
  });

  test("username sign-in enforces password rotation, preserves idempotency, and unlocks all admin features", async ({
    page,
  }) => {
    test.setTimeout(180000);
    await page.goto("/account");
    await page.getByLabel("Email address or username").fill(username);
    await page.getByLabel("Password", { exact: true }).fill(initialPassword);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL("/account/change-password");
    await page.goto("/admin/products");
    await expect(page).toHaveURL("/account/change-password");
    await page.getByLabel("Current password").fill(initialPassword);
    await page.getByLabel("New password", { exact: true }).fill(newPassword);
    await page.getByLabel("Confirm new password").fill(newPassword);
    await page
      .getByRole("button", { name: "Update password and continue" })
      .click();
    await expect(page).toHaveURL("/admin");
    await expect(
      page.getByRole("heading", { name: "Store overview." }),
    ).toBeVisible();
    const updated = await db.user.findUniqueOrThrow({
      where: { id: ownerId },
      include: { authAccounts: true },
    });
    expect(updated.mustChangePassword).toBe(false);
    expect(
      await compare(newPassword, updated.authAccounts[0].password ?? ""),
    ).toBe(true);
    expect(
      await compare(initialPassword, updated.authAccounts[0].password ?? ""),
    ).toBe(false);
    expect(
      await provisionAdministrator(db, {
        ...process.env,
        NODE_ENV: "development",
        DEV_ADMIN_USERNAME: username,
        DEV_ADMIN_EMAIL: email,
        DEV_ADMIN_PASSWORD: initialPassword,
      }),
    ).toEqual({ created: false, disabled: false });
    expect(
      (await db.user.findUniqueOrThrow({ where: { id: ownerId } }))
        .mustChangePassword,
    ).toBe(false);
    await db.$disconnect();
    for (const path of [
      "products",
      "pricing",
      "categories",
      "inventory",
      "orders",
      "customers",
      "promotions",
      "content",
      "studio",
      "reviews",
      "reports",
      "users",
      "permissions",
    ]) {
      const response = await page.goto("/admin/" + path);
      expect(response?.status()).toBe(200);
      await expect(page.locator(".admin-content h1")).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Something needs a quick reset." }),
      ).toHaveCount(0);
    }
  });

  test("admin sidebar collapses persistently and mobile navigation closes reliably", async ({
    page,
  }) => {
    test.setTimeout(180000);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await signIn(page);
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await expect(page.locator(".studio-sidebar")).toHaveCSS("width", "84px");
    await page.reload();
    await expect(page.locator(".studio-sidebar")).toHaveCSS("width", "84px");
    await page.getByRole("button", { name: "Expand sidebar" }).click();
    await expect(page.locator(".studio-sidebar")).toHaveCSS("width", "258px");
    await page.goto("/admin?demo=1");
    await expect(page.locator(".recharts-area-curve")).toBeVisible();
    await page.screenshot({
      path: "docs/screenshots/redesign-admin-desktop.png",
      fullPage: true,
    });
    for (const width of [1024, 768, 375]) {
      await page.setViewportSize({ width, height: 900 });
      await noOverflow(page);
    }
    await page.setViewportSize({ width: 375, height: 812 });
    const open = page.getByRole("button", { name: "Open admin navigation" });
    await open.click();
    const menu = page.getByRole("dialog", {
      name: "Admin navigation",
      exact: true,
    });
    await expect(menu).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).not.toBeVisible();
    await open.click();
    await menu.getByRole("link", { name: "Orders", exact: true }).click();
    await expect(page).toHaveURL("/admin/orders");
    await expect(menu).not.toBeVisible();
    await open.click();
    await page.mouse.click(374, 350);
    await expect(menu).not.toBeVisible();
    await page.goto("/admin?demo=1");
    await expect(page.locator(".admin-content h1")).toBeVisible();
    await expect(page.locator(".recharts-area-curve")).toBeVisible();
    await page.screenshot({
      path: "docs/screenshots/redesign-admin-mobile.png",
      fullPage: true,
    });
    for (const width of [375, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of [
        "/admin/products",
        "/admin/inventory",
        "/admin/promotions",
        "/admin/reports",
      ]) {
        await page.goto(path);
        await expect(page.locator(".admin-content h1")).toBeVisible();
        await noOverflow(page);
      }
    }
  });
});

test("storefront, listings, and product details fit phone, tablet, laptop, and desktop with reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/");
    await expect(page.locator(".hero-copy")).toHaveCSS("opacity", "1");
    await page.locator(".hero-art").scrollIntoViewIfNeeded();
    await expect(page.locator(".hero-art")).toHaveCSS("opacity", "1");
    await noOverflow(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    if (width === 1440) {
      await page.screenshot({
        path: "docs/screenshots/redesign-home-desktop.png",
        fullPage: true,
      });
      await page.screenshot({
        path: "docs/screenshots/redesign-home-viewport.png",
      });
    }
    if (width === 375)
      await page.screenshot({
        path: "docs/screenshots/redesign-home-mobile.png",
        fullPage: true,
      });
    await page.goto("/products");
    await expect(page.locator(".product-card").first()).toBeVisible();
    await noOverflow(page);
    await page.locator(".product-card h3").first().click();
    await expect(page.locator(".detail-copy h1")).toBeVisible();
    await noOverflow(page);
  }
});
