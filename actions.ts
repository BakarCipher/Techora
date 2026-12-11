"use server";
import { z } from "zod";
import { headers } from "next/headers";
import { auth } from "@/lib/identity";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import {
  authorize,
  rateLimit,
  requireUser,
  currentUser,
  rolePermissions,
} from "@/lib/auth";
import { canTransition, totals } from "@/lib/money";
const str = (f: FormData, k: string) => String(f.get(k) ?? "");
const integer = (f: FormData, k: string, min = 0) =>
  z.coerce.number().int().min(min).max(1000000000).parse(f.get(k));
const rupees = (f: FormData, k: string) =>
  Math.round(z.coerce.number().min(0).max(10000000).parse(f.get(k)) * 100);
export type Result = { error?: string; success?: string };
export type MutationOperation =
  | "cart"
  | "wishlist"
  | "archive"
  | "duplicate"
  | "moderate"
  | "profile"
  | "address"
  | "review"
  | "delete-address";
export async function mutate(_: Result, f: FormData): Promise<Result> {
  try {
    const operation = z
      .enum([
        "cart",
        "wishlist",
        "archive",
        "duplicate",
        "moderate",
        "profile",
        "address",
        "review",
        "delete-address",
      ])
      .parse(f.get("operation"));
    if (operation === "cart") await cartUpdate(f);
    else if (operation === "wishlist") await toggleWishlist(f);
    else if (operation === "archive") await archiveProduct(f);
    else if (operation === "duplicate") await duplicateProduct(f);
    else if (operation === "profile") await saveProfile(f);
    else if (operation === "address") await saveAddress(f);
    else if (operation === "review") await review(f);
    else if (operation === "delete-address") await deleteAddress(f);
    else await moderateReview(f);
    return { success: "Updated" };
  } catch (e) {
    unstable_rethrow(e);
    return {
      error:
        e instanceof Error
          ? e.message
          : "Unable to complete that action. Please try again.",
    };
  }
}
export async function authenticate(_: Result, f: FormData): Promise<Result> {
  if (str(f, "mode") === "register")
    return { error: "Account registration is closed." };
  let authenticatedId: string | undefined;
  try {
    const identifier = z
      .string()
      .min(3)
      .max(254)
      .parse(str(f, "email").trim().toLowerCase());
    await rateLimit("auth:" + identifier);
    const email = identifier.includes("@")
      ? z.email().parse(identifier)
      : ((await db.user.findUnique({ where: { username: identifier } }))
          ?.email ?? "unavailable@techora.local");
    const password = z.string().min(10).max(72).parse(str(f, "password"));
    if (Buffer.byteLength(password) > 72)
      return { error: "Password must be at most 72 bytes." };
    {
      const result = await auth.api.signInEmail({
        headers: await headers(),
        body: { email, password },
      });
      authenticatedId = result.user.id;
    }
  } catch (error) {
    unstable_rethrow(error);
    return {
      error:
        "Check your username or email and password. Disabled accounts or expired temporary passwords require store assistance. Too many attempts may temporarily block sign-in.",
    };
  }
  // Read the verified identity returned by authentication: incoming request
  // headers do not contain the session cookie that was just set on this response.
  const user = authenticatedId
    ? await db.user.findUnique({ where: { id: authenticatedId } })
    : null;
  if (user?.mustChangePassword) redirect("/account/change-password");
  redirect(
    user && (await rolePermissions(user.role)).length ? "/admin" : "/account",
  );
}
export async function changePassword(_: Result, f: FormData): Promise<Result> {
  const user = await currentUser();
  if (!user) redirect("/account");
  try {
    await rateLimit("password:" + user.id, 10);
    const currentPassword = z
      .string()
      .min(1)
      .max(72)
      .parse(str(f, "currentPassword"));
    const newPassword = z.string().min(12).max(72).parse(str(f, "newPassword"));
    if (newPassword !== str(f, "confirmPassword"))
      return { error: "Your new passwords do not match." };
    if (newPassword === currentPassword || Buffer.byteLength(newPassword) > 72)
      return { error: "Choose a different password of 12–72 bytes." };
    await auth.api.changePassword({
      headers: await headers(),
      body: { currentPassword, newPassword, revokeOtherSessions: true },
    });
    await db.$transaction([
      db.user.update({
        where: { id: user.id },
        data: {
          mustChangePassword: false,
          passwordHash: "",
          credentialExpiresAt: null,
        },
      }),
      db.passwordResetRecord.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      }),
      db.auditLog.create({
        data: {
          actorId: user.id,
          action: "password.changed",
          resource: "password",
          entityId: user.id,
        },
      }),
    ]);
  } catch (error) {
    unstable_rethrow(error);
    return {
      error:
        "Check your current password and choose a new password of at least 12 characters.",
    };
  }
  redirect((await rolePermissions(user.role)).length ? "/admin" : "/account");
}
export async function logout() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/");
}
export async function cartUpdate(f: FormData) {
  const u = await requireUser();
  const variantId = str(f, "variantId");
  const quantity = integer(f, "quantity");
  if (quantity > 99) throw new Error("Maximum quantity is 99");
  if (quantity === 0) {
    await db.cartItem.deleteMany({ where: { userId: u.id, variantId } });
    revalidatePath("/", "layout");
    return;
  }
  const v = await db.variant.findUniqueOrThrow({
    where: { id: variantId },
    include: { product: true },
  });
  if (!v.product.published || v.product.archived || quantity > v.stock)
    throw new Error("Requested quantity is unavailable.");
  if (str(f, "add") === "1") {
    await db.$transaction(
      async (tx) => {
        const old = await tx.cartItem.findUnique({
          where: { userId_variantId: { userId: u.id, variantId } },
        });
        const next = (old?.quantity ?? 0) + quantity;
        if (next > v.stock || next > 99)
          throw new Error("Requested quantity is unavailable.");
        await tx.cartItem.upsert({
          where: { userId_variantId: { userId: u.id, variantId } },
          create: { userId: u.id, variantId, quantity: next },
          update: { quantity: next },
        });
      },
      { isolationLevel: "Serializable" },
    );
  } else
    await db.cartItem.upsert({
      where: { userId_variantId: { userId: u.id, variantId } },
      create: { userId: u.id, variantId, quantity },
      update: { quantity },
    });
  revalidatePath("/", "layout");
}
export async function toggleWishlist(f: FormData) {
  const u = await requireUser();
  const productId = str(f, "productId");
  const where = { userId_productId: { userId: u.id, productId } };
  const old = await db.wishlist.findUnique({ where });
  if (old) await db.wishlist.delete({ where });
  else await db.wishlist.create({ data: { userId: u.id, productId } });
  revalidatePath("/", "layout");
}
const addressSchema = z.object({
  recipient: z.string().min(2).max(80),
  phone: z.string().regex(/^(\+92|0)3\d{9}$/, "Use a Pakistani mobile number"),
  street: z.string().min(8).max(250),
  city: z.string().min(2).max(80),
  postalCode: z.string().regex(/^\d{5}$/),
});
export async function checkout(_: Result, f: FormData): Promise<Result> {
  const u = await requireUser();
  let id = "";
  try {
    await rateLimit("checkout:" + u.id, 20);
    const address = addressSchema.parse(Object.fromEntries(f));
    const code = str(f, "coupon").trim().toUpperCase();
    const order = await db.$transaction(
      async (tx) => {
        const cart = await tx.cartItem.findMany({
          where: { userId: u.id },
          include: {
            variant: { include: { product: { include: { category: true } } } },
          },
        });
        if (!cart.length) throw new Error("Your cart is empty.");
        let subtotal = 0;
        for (const item of cart) {
          const v = item.variant;
          if (
            !v.product.published ||
            v.product.archived ||
            !v.product.category.visible
          )
            throw new Error("A product is no longer available.");
          const changed = await tx.variant.updateMany({
            where: { id: v.id, stock: { gte: item.quantity } },
            data: { stock: { decrement: item.quantity } },
          });
          if (changed.count !== 1)
            throw new Error("Insufficient stock for " + v.product.name);
          subtotal += (v.salePrice ?? v.price) * item.quantity;
          await tx.inventoryMovement.create({
            data: {
              variantId: v.id,
              delta: -item.quantity,
              reason: "Checkout",
              actorId: u.id,
            },
          });
        }
        const now = new Date();
        const available = await tx.promotion.findMany({
          where: {
            active: true,
            startsAt: { lte: now },
            endsAt: { gte: now },
            ...(code ? { OR: [{ code }, { code: null }] } : { code: null }),
          },
        });
        let discount = 0,
          free = false,
          applied: string | undefined;
        const offers = [];
        for (const p of available) {
          if (subtotal < p.minimum || p.used >= p.usageLimit) continue;
          const eligible = cart.filter(
            (i) =>
              (!p.productIds.length && !p.categoryIds.length) ||
              p.productIds.includes(i.variant.productId) ||
              p.categoryIds.includes(i.variant.product.categoryId),
          );
          const eligibleTotal = eligible.reduce(
            (s, i) => s + (i.variant.salePrice ?? i.variant.price) * i.quantity,
            0,
          );
          if (!eligibleTotal) continue;
          const value =
            p.type === "PERCENT"
              ? Math.floor((eligibleTotal * p.amount) / 100)
              : p.type === "FIXED"
                ? Math.min(p.amount, eligibleTotal)
                : 0;
          offers.push({ p, value, free: p.type === "FREE_SHIPPING" });
        }
        if (code && !offers.some((o) => o.p.code === code))
          throw new Error("Coupon is invalid, expired, or not eligible.");
        const best = offers
          .filter((o) => !code || o.p.code === code)
          .sort(
            (a, b) =>
              b.value + (b.free ? 25000 : 0) - (a.value + (a.free ? 25000 : 0)),
          )[0];
        if (best) {
          const used = await tx.promotion.updateMany({
            where: { id: best.p.id, used: { lt: best.p.usageLimit } },
            data: { used: { increment: 1 } },
          });
          if (!used.count) throw new Error("Promotion usage limit reached.");
          discount = best.value;
          free = best.free;
          applied = best.p.code ?? best.p.name;
        }
        const amounts = totals(subtotal, discount, free);
        const o = await tx.order.create({
          data: {
            number:
              "TEC-" +
              Date.now().toString(36).toUpperCase() +
              "-" +
              randomBytes(3).toString("hex").toUpperCase(),
            userId: u.id,
            address,
            ...amounts,
            couponCode: applied,
            demo: process.env.DEMO_MODE === "true",
            items: {
              create: cart.map((i) => ({
                productId: i.variant.productId,
                variantId: i.variantId,
                name: i.variant.product.name + " — " + i.variant.name,
                sku: i.variant.sku,
                unitPrice: i.variant.salePrice ?? i.variant.price,
                quantity: i.quantity,
              })),
            },
            history: {
              create: {
                status: "PENDING",
                note: "Cash on Delivery order placed",
                actorId: u.id,
              },
            },
            payment: { create: { amount: amounts.total } },
          },
        });
        await tx.cartItem.deleteMany({ where: { userId: u.id } });
        return o;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    id = order.id;
  } catch (e) {
    unstable_rethrow(e);
    return {
      error:
        e instanceof z.ZodError
          ? e.issues.map((i) => i.message).join(". ")
          : e instanceof Error
            ? e.message
            : "Checkout failed. Please retry.",
    };
  }
  revalidatePath("/", "layout");
  redirect("/account/orders/" + id);
}
export async function saveAddress(f: FormData) {
  const u = await requireUser();
  const a = addressSchema.parse(Object.fromEntries(f));
  const id = str(f, "id");
  if (id) {
    await db.address.updateMany({ where: { id, userId: u.id }, data: a });
  } else
    await db.address.create({
      data: { ...a, label: "Shipping", userId: u.id },
    });
  revalidatePath("/account");
}
export async function deleteAddress(f: FormData) {
  const u = await requireUser();
  await db.address.deleteMany({ where: { id: str(f, "id"), userId: u.id } });
  revalidatePath("/account");
}
export async function saveProfile(f: FormData) {
  const u = await requireUser();
  await db.user.update({
    where: { id: u.id },
    data: { name: z.string().min(2).max(80).parse(str(f, "name")) },
  });
  revalidatePath("/account");
}
export async function review(f: FormData) {
  const u = await requireUser();
  const productId = str(f, "productId");
  const purchased = await db.orderItem.findFirst({
    where: { productId, order: { userId: u.id, status: "DELIVERED" } },
  });
  await db.review.upsert({
    where: { userId_productId: { userId: u.id, productId } },
    create: {
      userId: u.id,
      productId,
      rating: z.coerce.number().int().min(1).max(5).parse(f.get("rating")),
      body: z.string().min(10).max(2000).parse(str(f, "body")),
      verified: !!purchased,
    },
    update: {
      rating: z.coerce.number().int().min(1).max(5).parse(f.get("rating")),
      body: z.string().min(10).max(2000).parse(str(f, "body")),
      approved: false,
      verified: !!purchased,
    },
  });
  revalidatePath("/products");
}
export async function subscribe(_: Result, f: FormData): Promise<Result> {
  try {
    const email = z.email().parse(str(f, "email").toLowerCase());
    await rateLimit("newsletter:" + email, 3);
    await db.subscriber.upsert({
      where: { email },
      create: { email },
      update: {},
    });
    return { success: "You’re on the list. Welcome to Techora." };
  } catch (error) {
    unstable_rethrow(error);
    return { error: "Enter a valid email or try again later." };
  }
}
export async function adminSave(_: Result, f: FormData): Promise<Result> {
  try {
    const entity = str(f, "entity");
    const permission =
      entity === "product"
        ? str(f, "id")
          ? "products.update"
          : "products.create"
        : entity === "category" || entity === "brand"
          ? "products.update"
          : entity === "inventory"
            ? "inventory.manage"
            : entity === "promotions"
              ? "promotions.manage"
              : entity === "content"
                ? "settings.manage"
                : "users.block";
    if (entity === "users" || entity === "customers")
      throw new Error(
        "Use User Management and its confirmation controls to change account access.",
      );
    const u = await authorize(permission);
    const id = str(f, "id");
    await db.$transaction(async (tx) => {
      let targetId = id;
      if (entity === "product") {
        const data = {
          name: z.string().min(2).max(200).parse(str(f, "name")),
          slug: z
            .string()
            .regex(/^[a-z0-9-]+$/)
            .parse(str(f, "slug")),
          description: z
            .string()
            .min(10)
            .max(10000)
            .parse(str(f, "description")),
          categoryId: str(f, "categoryId"),
          brandId: str(f, "brandId"),
          published: f.get("published") === "on",
          featured: f.get("featured") === "on",
          warranty: str(f, "warranty"),
          compatibility: str(f, "compatibility"),
          specifications: JSON.parse(str(f, "specifications") || "{}"),
        };
        const p = id
          ? await tx.product.update({ where: { id }, data })
          : await tx.product.create({ data });
        targetId = p.id;
        const old = await tx.variant.findFirst({
          where: { productId: p.id },
          orderBy: { price: "asc" },
        });
        const price = rupees(f, "price"),
          salePrice = str(f, "salePrice") ? rupees(f, "salePrice") : null;
        if (salePrice !== null && salePrice > price)
          throw new Error("Sale price must not exceed regular price.");
        const stock = integer(f, "stock");
        if (old) {
          for (const [changed, permission] of [
            [
              old.price !== price || old.salePrice !== salePrice,
              "pricing.manage",
            ],
            [old.stock !== stock, "inventory.manage"],
          ] as const) {
            if (
              changed &&
              !(await tx.rolePermission.findUnique({
                where: {
                  roleCode_permissionCode: {
                    roleCode: u.role,
                    permissionCode: permission,
                  },
                },
              }))
            )
              throw new Error(
                "You do not have permission to change " +
                  (permission === "pricing.manage" ? "prices." : "stock."),
              );
          }
          await tx.variant.update({
            where: { id: old.id },
            data: { price, salePrice, stock, sku: str(f, "sku") },
          });
          if (old.price !== price)
            await tx.priceChange.create({
              data: {
                variantId: old.id,
                oldPrice: old.price,
                newPrice: price,
                actorId: u.id,
              },
            });
          if (old.stock !== stock)
            await tx.inventoryMovement.create({
              data: {
                variantId: old.id,
                delta: stock - old.stock,
                reason: "Product edit",
                actorId: u.id,
              },
            });
        } else
          await tx.variant.create({
            data: {
              productId: p.id,
              name: "Standard",
              sku: str(f, "sku"),
              price,
              salePrice,
              stock,
            },
          });
        const urls = str(f, "images")
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean);
        for (const url of urls)
          if (
            !/^(\/products\/[a-z0-9-]+\.svg|\/media\/[a-f0-9]{40}\.webp|\/images\/[a-z0-9-]+\.(webp|png|jpg))$/.test(
              url,
            ) &&
            !/^https:\/\//.test(url)
          )
            throw new Error("Use HTTPS image URLs or local product assets.");
        await tx.productImage.deleteMany({ where: { productId: p.id } });
        await tx.productImage.createMany({
          data: urls.map((url, position) => ({
            productId: p.id,
            url,
            alt: data.name,
            position,
          })),
        });
      } else if (entity === "inventory") {
        const v = await tx.variant.findUniqueOrThrow({ where: { id } });
        const stock = integer(f, "stock");
        await tx.variant.update({
          where: { id },
          data: { stock, lowStock: integer(f, "lowStock") },
        });
        await tx.inventoryMovement.create({
          data: {
            variantId: id,
            delta: stock - v.stock,
            reason: z.string().min(3).parse(str(f, "reason")),
            actorId: u.id,
          },
        });
      } else if (entity === "category") {
        const data = {
          name: z.string().min(2).parse(str(f, "name")),
          slug: z
            .string()
            .regex(/^[a-z0-9-]+$/)
            .parse(str(f, "slug")),
          parentId: str(f, "parentId") || null,
          visible: f.get("visible") === "on",
          position: integer(f, "position"),
          image: str(f, "image") || "/products/headphones.svg",
        };
        if (data.parentId === id && id)
          throw new Error("Category cannot be its own parent.");
        targetId = (
          id
            ? await tx.category.update({ where: { id }, data })
            : await tx.category.create({ data })
        ).id;
      } else if (entity === "brand") {
        const name = z.string().min(2).max(80).parse(str(f, "name"));
        targetId = (
          id
            ? await tx.brand.update({ where: { id }, data: { name } })
            : await tx.brand.create({ data: { name } })
        ).id;
      } else if (entity === "promotions") {
        const type = z
          .enum(["PERCENT", "FIXED", "FREE_SHIPPING"])
          .parse(str(f, "type"));
        const amount =
          type === "PERCENT"
            ? z.coerce.number().int().min(0).max(100).parse(f.get("amount"))
            : rupees(f, "amount");
        const startsAt = z.coerce.date().parse(f.get("startsAt")),
          endsAt = z.coerce.date().parse(f.get("endsAt"));
        if (endsAt <= startsAt) throw new Error("End must be after start.");
        const data = {
          name: z.string().min(2).parse(str(f, "name")),
          description: str(f, "description"),
          code: str(f, "code").toUpperCase() || null,
          type,
          amount,
          minimum: rupees(f, "minimum"),
          startsAt,
          endsAt,
          usageLimit: integer(f, "usageLimit", 1),
          active: f.get("active") === "on",
          productIds: f.getAll("productIds").map(String).filter(Boolean),
          categoryIds: f.getAll("categoryIds").map(String).filter(Boolean),
        };
        targetId = (
          id
            ? await tx.promotion.update({ where: { id }, data })
            : await tx.promotion.create({ data })
        ).id;
      } else if (entity === "content") {
        const key = z
          .enum([
            "announcement",
            "heroTitle",
            "heroSubtitle",
            "heroEyebrow",
            "contact",
            "footer",
            "shipping",
            "returns",
            "showTrending",
            "showCategories",
            "heroImage",
            "heroLink",
            "brandLogo",
            "showNewArrivals",
          ])
          .parse(str(f, "key"));
        targetId = key;
        await tx.content.upsert({
          where: { key },
          create: { key, value: z.string().max(2000).parse(str(f, "value")) },
          update: { value: z.string().max(2000).parse(str(f, "value")) },
        });
      } else throw new Error("Unsupported operation");
      await tx.auditLog.create({
        data: {
          actorId: u.id,
          action: entity + (id ? ".update" : ".create"),
          resource: entity,
          entityId: targetId,
          details: {
            operation: id ? "update" : "create",
            ...(entity === "inventory"
              ? {
                  stock: integer(f, "stock"),
                  lowStock: integer(f, "lowStock"),
                  reason: str(f, "reason"),
                }
              : entity === "product"
                ? {
                    name: str(f, "name"),
                    price: rupees(f, "price"),
                    salePrice: str(f, "salePrice")
                      ? rupees(f, "salePrice")
                      : null,
                    published: f.get("published") === "on",
                  }
                : entity === "promotions"
                  ? {
                      name: str(f, "name"),
                      active: f.get("active") === "on",
                      type: str(f, "type"),
                    }
                  : entity === "content"
                    ? { key: str(f, "key") }
                    : { name: str(f, "name") }),
          },
        },
      });
    });
    revalidatePath("/", "layout");
    return { success: "Changes saved." };
  } catch (e) {
    unstable_rethrow(e);
    return {
      error:
        e instanceof z.ZodError
          ? "Please check the form values."
          : e instanceof Error
            ? e.message
            : "Unable to save.",
    };
  }
}
export async function archiveProduct(f: FormData) {
  const u = await authorize("products.delete");
  await db.$transaction([
    db.product.update({
      where: { id: str(f, "id") },
      data: { archived: true, published: false },
    }),
    db.auditLog.create({
      data: {
        actorId: u.id,
        action: "product.archive",
        resource: "product",
        entityId: str(f, "id"),
      },
    }),
  ]);
  revalidatePath("/", "layout");
}
export async function duplicateProduct(f: FormData) {
  const u = await authorize("products.create");
  const p = await db.product.findUniqueOrThrow({
    where: { id: str(f, "id") },
    include: { variants: true, images: true },
  });
  const suffix = randomBytes(3).toString("hex");
  await db.$transaction(async (tx) => {
    const clone = await tx.product.create({
      data: {
        name: p.name + " (copy)",
        slug: p.slug + "-" + suffix,
        description: p.description,
        categoryId: p.categoryId,
        brandId: p.brandId,
        published: false,
        specifications: p.specifications as Prisma.InputJsonValue,
        variants: {
          create: p.variants.map((v) => ({
            name: v.name,
            sku: v.sku + "-" + suffix,
            price: v.price,
            salePrice: v.salePrice,
            stock: 0,
          })),
        },
        images: {
          create: p.images.map((i) => ({
            url: i.url,
            alt: i.alt,
            position: i.position,
          })),
        },
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: u.id,
        action: "product.duplicate",
        resource: "product",
        entityId: clone.id,
      },
    });
  });
  revalidatePath("/admin/products");
}
export async function moderateReview(f: FormData) {
  const u = await authorize("products.update");
  await db.$transaction([
    db.review.update({
      where: { id: str(f, "id") },
      data: { approved: f.get("approved") === "1" },
    }),
    db.auditLog.create({
      data: {
        actorId: u.id,
        action: "review.moderate",
        resource: "review",
        entityId: str(f, "id"),
      },
    }),
  ]);
  revalidatePath("/", "layout");
}
export async function updateOrder(_: Result, f: FormData): Promise<Result> {
  try {
    const u = await requireUser();
    const id = str(f, "id"),
      status = str(f, "status");
    const staff = str(f, "staff") === "1";
    if (staff) await authorize("orders.update");
    await db.$transaction(
      async (tx) => {
        const o = await tx.order.findUniqueOrThrow({
          where: { id },
          include: { items: true },
        });
        if (
          !staff &&
          (o.userId !== u.id ||
            status !== "CANCELLED" ||
            !["PENDING", "CONFIRMED"].includes(o.status))
        )
          throw new Error("This order cannot be cancelled.");
        if (!canTransition(o.status, status))
          throw new Error("This status transition is not permitted.");
        await tx.order.update({ where: { id }, data: { status } });
        if (status === "CANCELLED" || status === "RETURNED")
          for (const i of o.items) {
            await tx.variant.update({
              where: { id: i.variantId },
              data: { stock: { increment: i.quantity } },
            });
            await tx.inventoryMovement.create({
              data: {
                variantId: i.variantId,
                delta: i.quantity,
                reason: "Order " + status,
                actorId: u.id,
              },
            });
          }
        if (staff && status === "DELIVERED")
          await tx.payment.update({
            where: { orderId: id },
            data: { status: "PAID" },
          });
        if (staff && str(f, "tracking"))
          await tx.shipment.upsert({
            where: { orderId: id },
            create: {
              orderId: id,
              carrier: str(f, "carrier"),
              tracking: str(f, "tracking"),
            },
            update: {
              carrier: str(f, "carrier"),
              tracking: str(f, "tracking"),
            },
          });
        await tx.orderHistory.create({
          data: {
            orderId: id,
            status,
            note: str(f, "note").slice(0, 1000) || "Status updated",
            actorId: u.id,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: u.id,
            action: "order." + status,
            resource: "order",
            details: { fromStatus: o.status, toStatus: status },
            entityId: id,
          },
        });
      },
      { isolationLevel: "Serializable" },
    );
    revalidatePath("/", "layout");
    return { success: "Order updated." };
  } catch (e) {
    unstable_rethrow(e);
    return {
      error: e instanceof Error ? e.message : "Unable to update order.",
    };
  }
}
export async function addVariant(_: Result, f: FormData): Promise<Result> {
  try {
    const u = await authorize("products.update");
    await authorize("pricing.manage");
    await authorize("inventory.manage");
    await db.$transaction(async (tx) => {
      const v = await tx.variant.create({
        data: {
          productId: str(f, "productId"),
          name: z.string().min(1).max(80).parse(str(f, "name")),
          sku: z.string().min(2).max(80).parse(str(f, "sku")),
          price: rupees(f, "price"),
          stock: integer(f, "stock"),
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: u.id,
          action: "variant.create",
          resource: "variant",
          entityId: v.id,
        },
      });
    });
    revalidatePath("/", "layout");
    return { success: "Variant added." };
  } catch (error) {
    unstable_rethrow(error);
    return { error: "Check values. SKU must be unique." };
  }
}
