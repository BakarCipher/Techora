import "dotenv/config";
import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hash } from "bcryptjs";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { PDFDocument } from "pdf-lib";
const db = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL,
    max: 1,
    idleTimeoutMillis: 100,
  }),
});
const suffix = randomBytes(6).toString("hex");
const adminEmail = `qa-admin-${suffix}@example.invalid`,
  email = `qa-${suffix}@example.invalid`,
  password = randomBytes(18).toString("hex");
let orderId = "",
  variantId = "",
  originalPrice = 0,
  stock = 0,
  productId = "",
  productSlug = "";
test.describe.configure({ mode: "serial" });
test.beforeAll(async () => {
  if (process.env.DEMO_MODE !== "true")
    throw new Error(
      "Run browser tests only against a DEMO_MODE development database.",
    );
  await db.user.create({
    data: {
      email: adminEmail,
      name: "QA Administrator",
      passwordHash: await hash(password, 12),
      role: "SUPER_ADMIN",
      demo: true,
    },
  });
  const admin = await db.user.findUniqueOrThrow({
    where: { email: adminEmail },
  });
  await db.authAccount.create({
    data: {
      id: "credential-" + admin.id,
      providerId: "credential",
      accountId: admin.id,
      userId: admin.id,
      password: admin.passwordHash,
    },
  });
  const category = await db.category.findFirstOrThrow({
    where: { slug: "smart-gadgets" },
  });
  const brand = await db.brand.findFirstOrThrow();
  const p = await db.product.create({
    data: {
      name: "QA Checkout " + suffix,
      slug: "qa-checkout-" + suffix,
      description:
        "Isolated development fixture for the checkout and immutable-price test.",
      categoryId: category.id,
      brandId: brand.id,
      demo: true,
      published: false,
      images: {
        create: { url: "/products/headphones.svg", alt: "QA product" },
      },
      variants: {
        create: [
          {
            name: "Graphite",
            sku: "QA-ANCHOR-" + suffix,
            price: 1890000,
            salePrice: 1606500,
            stock: 10,
          },
          {
            name: "Cloud White",
            sku: "QA-ANCHOR-W-" + suffix,
            price: 1940000,
            stock: 10,
          },
        ],
      },
    },
    include: { variants: { orderBy: { price: "asc" } } },
  });
  productId = p.id;
  productSlug = p.slug;
  variantId = p.variants[0].id;
  originalPrice = p.variants[0].salePrice ?? p.variants[0].price;
  stock = p.variants[0].stock;
  await db.$disconnect();
});
test.afterAll(async () => {
  await db.promotion.updateMany({
    where: { code: ("QA-" + suffix).toUpperCase() },
    data: { active: false },
  });
  await db.product.updateMany({
    where: {
      OR: [
        { slug: "qa-checkout-" + suffix },
        { slug: "qa-integration-" + suffix },
      ],
    },
    data: { archived: true, published: false },
  });
  await db.user.updateMany({
    where: { email: { in: [adminEmail, email] } },
    data: { active: false, status: "SUSPENDED" },
  });
  await db.authSession.deleteMany({
    where: { user: { email: { in: [adminEmail, email] } } },
  });
  await db.$disconnect();
});
test("storefront, database catalog, mobile layout, and unauthorized exports", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Good tech|Small upgrades/ }),
  ).toBeVisible();
  expect(await page.locator(".product-card").count()).toBeGreaterThanOrEqual(8);
  await expect(page.locator(".hero-copy")).toHaveCSS("opacity", "1");
  await expect(page.locator(".hero-art")).toHaveCSS("opacity", "1");
  await page.screenshot({
    path: "docs/screenshots/home-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.reload();
  await expect(
    page.getByRole("heading", { name: /Good tech|Small upgrades/ }),
  ).toBeVisible();
  await page.locator(".hero-art").scrollIntoViewIfNeeded();
  await expect(page.locator(".hero-art")).toHaveCSS("opacity", "1");
  await page.evaluate(() => window.scrollTo(0, 0));
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "docs/screenshots/home-mobile.png",
    fullPage: true,
  });
  expect((await request.get("/admin/reports/export?format=csv")).status()).toBe(
    403,
  );
  await page.goto("/admin");
  await expect(
    page.getByRole("heading", { name: "Good to see you again." }),
  ).toBeVisible();
});
test("customer registration, cart, coupon validation, checkout and stock deduction", async ({
  page,
}) => {
  await db.product.update({
    where: { id: productId },
    data: { published: true },
  });
  await db.$disconnect();
  await page.goto("/account?register=1");
  await page.getByLabel("Your name").fill("QA Shopper");
  await page.getByLabel(/Email address/).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page.getByRole("heading", { name: "Hello, QA." })).toBeVisible();
  await page.goto("/products/" + productSlug);
  await page
    .getByRole("button", { name: "Save to wishlist", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Saved to your wishlist", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("link", { name: "Wishlist, 1 items" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Saved to your wishlist", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Save to wishlist", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Add to bag" }).click();
  await expect(
    page.getByRole("button", { name: "Shopping bag, 1 items" }),
  ).toBeVisible();
  await page.goto("/cart");
  await expect(page.locator(".cart-item")).toHaveCount(1);
  // A product becoming unavailable must never trap its line in a customer's cart.
  await db.product.update({
    where: { id: productId },
    data: { archived: true },
  });
  await db.$disconnect();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.locator(".cart-item")).toHaveCount(0);
  await db.product.update({
    where: { id: productId },
    data: { archived: false },
  });
  await db.$disconnect();
  await page.goto("/products/" + productSlug);
  await page.getByRole("button", { name: "Add to bag" }).click();
  await expect(
    page.getByRole("button", { name: "Shopping bag, 1 items" }),
  ).toBeVisible();
  await page.goto("/cart");
  await expect(page.locator(".cart-item")).toHaveCount(1);
  await page.getByRole("link", { name: "Continue to checkout" }).click();
  await page.getByLabel("Full name").fill("QA Shopper");
  await page.getByLabel("Mobile number").fill("03001234567");
  await page.getByLabel("Street address").fill("123 Test Street, Demo Block");
  await page.getByLabel("City", { exact: true }).fill("Lahore");
  await page.getByLabel("Postal code").fill("54000");
  await page.getByLabel("Coupon code").fill("INVALID");
  await page
    .getByRole("button", { name: "Place Cash on Delivery order" })
    .click();
  await expect(page.locator("p[role=alert]")).toContainText(
    "Coupon is invalid",
  );
  await page.getByLabel("Coupon code").fill("UPGRADE10");
  await page
    .getByRole("button", { name: "Place Cash on Delivery order" })
    .click();
  await expect(page).toHaveURL(/\/account\/orders\//);
  orderId = page.url().split("/").pop()!;
  await expect(
    page.getByText("PENDING", { exact: true }).first(),
  ).toBeVisible();
  const o = await db.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { items: true },
  });
  expect(o.items[0].unitPrice).toBe(originalPrice);
  expect(o.discount).toBe(Math.floor(o.subtotal * 0.1));
  expect(
    (await db.variant.findUniqueOrThrow({ where: { id: variantId } })).stock,
  ).toBe(stock - 1);
  await db.$disconnect();
  await page.goto("/admin");
  await expect(page).toHaveURL("/account");
  expect((await page.request.get("/admin/reports/export")).status()).toBe(403);
});
test("admin login, product creation/edit, order management and real report downloads", async ({
  page,
}) => {
  test.setTimeout(180000);
  await page.goto("/account");
  await page.getByLabel(/Email address/).fill(adminEmail);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/admin(?:\/inventory)?$/);
  await page.goto("/admin/products/" + productId);
  await page.getByLabel("Regular price (PKR)").fill("21900");
  await page.getByLabel("Sale price (PKR, optional)").fill("17900");
  await page
    .getByRole("button", { name: "Save changes", exact: true })
    .first()
    .click();
  await expect(page.locator("p.success[role=status]")).toContainText(
    "Changes saved",
  );
  await page.goto("/products/" + productSlug);
  await expect(page.locator(".detail-price")).toContainText("17,900");
  const snap = await db.orderItem.findFirstOrThrow({ where: { orderId } });
  expect(snap.unitPrice).toBe(originalPrice);
  expect(await db.priceChange.count({ where: { variantId } })).toBeGreaterThan(
    0,
  );
  await db.$disconnect();
  await page.goto("/admin/products/new");
  await page
    .getByLabel("Product name", { exact: true })
    .fill("QA Integration Product " + suffix);
  await page.getByLabel("URL slug").fill("qa-integration-" + suffix);
  await page
    .getByLabel("Description", { exact: true })
    .fill("A real database product created by end-to-end verification.");
  await page.getByLabel("SKU", { exact: true }).fill("QA-" + suffix);
  await page.getByLabel("Stock", { exact: true }).fill("8");
  await page.getByLabel("Regular price (PKR)").fill("5000");
  await page.getByLabel("Published", { exact: true }).check();
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.locator("p.success[role=status]")).toContainText(
    "Changes saved",
  );
  await page.goto("/products/qa-integration-" + suffix);
  await expect(
    page.getByRole("heading", {
      name: "QA Integration Product " + suffix,
      exact: true,
    }),
  ).toBeVisible();
  await page.goto("/account/orders/" + orderId);
  await page.getByLabel("Next status").selectOption("CONFIRMED");
  await page.getByRole("button", { name: "Update order" }).click();
  await expect(page.locator("p.success[role=status]")).toContainText(
    "Order updated",
  );
  await page.goto("/admin/reports?demo=1");
  await page.screenshot({
    path: "docs/screenshots/admin-reports.png",
    fullPage: true,
  });
  for (const format of ["csv", "pdf"]) {
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page
        .getByRole("link", {
          name: format === "csv" ? "Export CSV ↓" : "Export PDF ↓",
          exact: true,
        })
        .click(),
    ]);
    expect(download.suggestedFilename()).toBe("techora-sales." + format);
    expect(await download.failure()).toBeNull();
    const response = await page.request.get(
      "/admin/reports/export?demo=1&format=" + format,
    );
    expect(response.status()).toBe(200);
    const data = await response.body();
    expect(data.length).toBeGreaterThan(100);
    if (format === "pdf") {
      expect(data.subarray(0, 4).toString()).toBe("%PDF");
      expect((await PDFDocument.load(data)).getPageCount()).toBeGreaterThan(0);
    } else expect(data.toString()).toContain("Techora Sales Report");
  }
  await page.goto("/admin/promotions");
  const promotion = page.locator("form.form").first();
  await promotion
    .getByLabel("Name", { exact: true })
    .fill("QA Campaign " + suffix);
  await promotion
    .getByLabel("Coupon (leave empty for automatic)")
    .fill("QA-" + suffix);
  await promotion.getByRole("button", { name: "Save changes" }).click();
  await expect(promotion.locator("p.success")).toContainText("Changes saved");
  expect(
    await db.promotion.count({
      where: { code: ("QA-" + suffix).toUpperCase() },
    }),
  ).toBe(1);
  await db.$disconnect();
  const image = await sharp({
    create: { width: 24, height: 24, channels: 3, background: "#245eea" },
  })
    .png()
    .toBuffer();
  const upload = await page.request.post("/admin/upload", {
    headers: { Origin: "http://localhost:3000" },
    multipart: {
      image: { name: "qa.png", mimeType: "image/png", buffer: image },
    },
  });
  expect(upload.status()).toBe(200);
  const uploaded = await upload.json();
  expect((await page.request.get(uploaded.url)).headers()["content-type"]).toBe(
    "image/webp",
  );
  const rejected = await page.request.post("/admin/upload", {
    headers: { Origin: "http://localhost:3000" },
    multipart: {
      image: {
        name: "unsafe.svg",
        mimeType: "image/svg+xml",
        buffer: Buffer.from("<svg/>"),
      },
    },
  });
  expect(rejected.status()).toBe(400);
  for (const status of ["PROCESSING", "SHIPPED", "DELIVERED"]) {
    await page.goto("/account/orders/" + orderId);
    await page.getByLabel("Next status").selectOption(status);
    await page.getByRole("button", { name: "Update order" }).click();
    await expect(page.locator("main .status").first()).toHaveText(status);
  }
  await page.goto("/account/orders/" + orderId);
  const finance = page.locator("form.form").filter({
    has: page.getByRole("heading", {
      name: "Payment & refund records",
      exact: true,
    }),
  });
  await finance.locator('select[name="operation"]').selectOption("refund");
  await finance.getByLabel("Refund amount PKR").fill("100");
  await finance.getByLabel("Refund reason").fill("QA approved partial refund");
  await finance
    .getByRole("button", { name: "Record financial update" })
    .click();
  await expect(finance.locator("p.success")).toContainText(
    "Financial record updated",
  );
  await page.goto("/account/orders/" + orderId);
  await page.getByLabel("Next status").selectOption("RETURNED");
  await page.getByRole("button", { name: "Update order" }).click();
  await expect(page.locator("main .status").first()).toHaveText("RETURNED");
  expect(
    (await db.variant.findUniqueOrThrow({ where: { id: variantId } })).stock,
  ).toBe(stock);
  await db.$disconnect();
  await page.goto("/admin/products?q=QA+Integration+Product+" + suffix);
  await page
    .getByRole("button", { name: "Archive", exact: true })
    .first()
    .click();
  await expect(page.locator("tbody tr")).toHaveCount(0);
  await page.goto("/products/qa-integration-" + suffix);
  await expect(
    page.getByRole("heading", { name: "A little off the beaten path." }),
  ).toBeVisible();
});
test("inventory and order roles have server enforced boundaries", async ({
  page,
}) => {
  const staffEmail = "qa-inventory-" + suffix + "@example.invalid";
  await db.user.create({
    data: {
      email: staffEmail,
      name: "QA Inventory",
      passwordHash: await hash(password, 12),
      role: "INVENTORY_MANAGER",
      demo: true,
    },
  });
  const staff = await db.user.findUniqueOrThrow({
    where: { email: staffEmail },
  });
  await db.authAccount.create({
    data: {
      id: "credential-" + staff.id,
      providerId: "credential",
      accountId: staff.id,
      userId: staff.id,
      password: staff.passwordHash,
    },
  });
  await db.$disconnect();
  await page.goto("/account");
  await page.getByLabel(/Email address/).fill(staffEmail);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/admin(?:\/inventory)?$/);
  await page.goto("/admin/inventory");
  await expect(
    page.getByRole("heading", { name: "Inventory.", exact: true }),
  ).toBeVisible();
  expect(
    (await page.request.get("/admin/reports/export?format=csv")).status(),
  ).toBe(403);
  await page.goto("/admin/products");
  await expect(
    page.getByRole("heading", { name: "Something needs a quick reset." }),
  ).toBeVisible();
  await db.user.update({
    where: { email: staffEmail },
    data: { active: false, status: "SUSPENDED" },
  });
  await db.authSession.deleteMany({ where: { user: { email: staffEmail } } });
  await db.$disconnect();
});
