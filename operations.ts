"use server";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { authorize } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Result } from "@/app/actions";
const str = (f: FormData, k: string) => String(f.get(k) ?? "");
const amount = (f: FormData, k: string) =>
  Math.round(z.coerce.number().min(0).max(10000000).parse(f.get(k)) * 100);
const safePath = (value: string) =>
  z
    .string()
    .regex(/^\/(?!\/)[a-zA-Z0-9/?.=&%_-]*$/)
    .parse(value);
export async function variantSave(_: Result, f: FormData): Promise<Result> {
  try {
    const u = await authorize("pricing.manage");
    const id = str(f, "id");
    const price = amount(f, "price"),
      salePrice = str(f, "salePrice") ? amount(f, "salePrice") : null;
    if (salePrice !== null && salePrice > price)
      throw new Error("Sale price cannot exceed regular price.");
    if (str(f, "scheduledAt")) {
      await db.$transaction(async (tx) => {
        await tx.priceSchedule.create({
          data: {
            variantId: id,
            price,
            salePrice,
            scheduledAt: z.coerce
              .date()
              .min(new Date())
              .parse(f.get("scheduledAt")),
            actorId: u.id,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: u.id,
            action: "price.schedule",
            resource: "variant",
            entityId: id,
            details: { price, salePrice, scheduledAt: str(f, "scheduledAt") },
          },
        });
      });
    } else
      await db.$transaction(async (tx) => {
        const old = await tx.variant.findUniqueOrThrow({ where: { id } });
        await tx.variant.update({
          where: { id },
          data: {
            name: z.string().min(1).max(100).parse(str(f, "name")),
            sku: z.string().min(2).max(80).parse(str(f, "sku")),
            price,
            salePrice,
          },
        });
        await tx.priceChange.create({
          data: {
            variantId: id,
            oldPrice: old.price,
            newPrice: price,
            actorId: u.id,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: u.id,
            action: "variant.update",
            resource: "variant",
            entityId: id,
            details: {
              oldPrice: old.price,
              newPrice: price,
              oldSalePrice: old.salePrice,
              newSalePrice: salePrice,
            },
          },
        });
      });
    revalidatePath("/", "layout");
    return { success: "Variant saved or price change scheduled." };
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : "Invalid input" };
  }
}
export async function bulkProducts(_: Result, f: FormData): Promise<Result> {
  try {
    const u = await authorize("products.update");
    const ids = z
      .array(z.string())
      .min(1)
      .max(100)
      .parse(f.getAll("productIds"));
    const operation = z
      .enum(["publish", "hide", "archive", "discount"])
      .parse(f.get("operation"));
    if (operation === "discount") await authorize("pricing.manage");
    if (operation === "archive") await authorize("products.delete");
    await db.$transaction(async (tx) => {
      if (operation === "discount") {
        const percent = z.coerce
          .number()
          .int()
          .min(0)
          .max(100)
          .parse(f.get("percent"));
        const variants = await tx.variant.findMany({
          where: { productId: { in: ids } },
        });
        for (const v of variants) {
          await tx.variant.update({
            where: { id: v.id },
            data: { salePrice: Math.round(v.price * (1 - percent / 100)) },
          });
          await tx.priceChange.create({
            data: {
              variantId: v.id,
              oldPrice: v.salePrice ?? v.price,
              newPrice: Math.round(v.price * (1 - percent / 100)),
              actorId: u.id,
            },
          });
        }
      } else
        await tx.product.updateMany({
          where: { id: { in: ids } },
          data:
            operation === "archive"
              ? { archived: true, published: false }
              : { published: operation === "publish" },
        });
      await tx.auditLog.create({
        data: {
          actorId: u.id,
          action: "products.bulk." + operation,
          resource: "product",
          details: { operation, productCount: ids.length },
          entityId: ids.join(","),
        },
      });
    });
    revalidatePath("/", "layout");
    return { success: "Selected products updated." };
  } catch (error) {
    unstable_rethrow(error);
    return { error: "Select products and valid operation values." };
  }
}
export async function deleteCategory(_: Result, f: FormData): Promise<Result> {
  try {
    const u = await authorize("products.delete");
    await db.$transaction(async (tx) => {
      const id = str(f, "id");
      if (
        (await tx.product.count({ where: { categoryId: id } })) ||
        (await tx.category.count({ where: { parentId: id } }))
      )
        throw new Error(
          "Move products and child categories before deleting. You can hide this category instead.",
        );
      await tx.category.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          actorId: u.id,
          action: "category.delete",
          resource: "category",
          entityId: id,
        },
      });
    });
    revalidatePath("/", "layout");
    return { success: "Category deleted." };
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : "Unable to delete" };
  }
}
export async function financialUpdate(_: Result, f: FormData): Promise<Result> {
  try {
    const u = await authorize("refunds.manage");
    const id = str(f, "id");
    await db.$transaction(
      async (tx) => {
        const order = await tx.order.findUniqueOrThrow({
          where: { id },
          include: { payment: true, refunds: true },
        });
        if (str(f, "operation") === "refund") {
          if (
            order.payment?.status !== "PAID" &&
            order.payment?.status !== "PARTIALLY_REFUNDED"
          )
            throw new Error("Only received payments may be refunded.");
          const refund = amount(f, "amount");
          if (
            refund <= 0 ||
            refund + order.refunds.reduce((s, r) => s + r.amount, 0) >
              order.total
          )
            throw new Error("Refund exceeds received payment.");
          await tx.refund.create({
            data: {
              orderId: id,
              amount: refund,
              reason: z.string().min(5).max(500).parse(str(f, "reason")),
              actorId: u.id,
            },
          });
          await tx.payment.update({
            where: { orderId: id },
            data: {
              status:
                refund + order.refunds.reduce((s, r) => s + r.amount, 0) ===
                order.total
                  ? "REFUNDED"
                  : "PARTIALLY_REFUNDED",
            },
          });
        } else {
          if (!["SHIPPED", "DELIVERED"].includes(order.status))
            throw new Error(
              "Record collection only for shipped or delivered orders.",
            );
          if (order.refunds.length)
            throw new Error("Refunded payments cannot be marked paid again.");
          await tx.payment.update({
            where: { orderId: id },
            data: { status: "PAID" },
          });
        }
        await tx.auditLog.create({
          data: {
            actorId: u.id,
            action: "order.finance." + str(f, "operation"),
            resource: "order",
            details: {
              operation: str(f, "operation"),
              ...(str(f, "operation") === "refund"
                ? { amount: amount(f, "amount"), reason: str(f, "reason") }
                : {}),
            },
            entityId: id,
          },
        });
      },
      { isolationLevel: "Serializable" },
    );
    revalidatePath("/", "layout");
    return {
      success:
        "Financial record updated. Record only confirmed cash collection or refunds.",
    };
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : "Update failed" };
  }
}
export async function saveBanner(_: Result, f: FormData): Promise<Result> {
  try {
    const u = await authorize("settings.manage");
    const data = {
      name: z.string().min(2).max(100).parse(str(f, "name")),
      title: z.string().min(2).max(150).parse(str(f, "title")),
      description: z.string().max(500).parse(str(f, "description")),
      image: z
        .string()
        .regex(/^(\/media\/|\/products\/|\/images\/|https:\/\/)/)
        .parse(str(f, "image")),
      href: safePath(str(f, "href")),
      active: f.get("active") === "on",
      position: z.coerce.number().int().min(0).parse(f.get("position")),
      startsAt: z.coerce.date().parse(f.get("startsAt")),
      endsAt: z.coerce.date().parse(f.get("endsAt")),
    };
    if (data.endsAt <= data.startsAt) throw new Error("End must follow start");
    await db.$transaction(async (tx) => {
      const id = str(f, "id");
      const b = id
        ? await tx.banner.update({ where: { id }, data })
        : await tx.banner.create({ data });
      await tx.auditLog.create({
        data: {
          actorId: u.id,
          action: "banner.save",
          resource: "banner",
          entityId: b.id,
        },
      });
    });
    revalidatePath("/", "layout");
    return { success: "Banner saved." };
  } catch (error) {
    unstable_rethrow(error);
    return { error: "Check banner fields, URL, and dates." };
  }
}
export async function savePage(_: Result, f: FormData): Promise<Result> {
  try {
    const u = await authorize("settings.manage");
    const slug = z
      .string()
      .regex(/^[a-z0-9-]+$/)
      .parse(str(f, "slug"));
    const data = {
      slug,
      title: z.string().min(2).max(150).parse(str(f, "title")),
      body: z.string().min(10).max(20000).parse(str(f, "body")),
      image: str(f, "image") || null,
      categoryId: str(f, "categoryId") || null,
      published: f.get("published") === "on",
    };
    await db.$transaction(async (tx) => {
      const p = await tx.contentPage.upsert({
        where: { slug },
        create: data,
        update: data,
      });
      await tx.auditLog.create({
        data: {
          actorId: u.id,
          action: "page.save",
          resource: "page",
          entityId: p.id,
        },
      });
    });
    revalidatePath("/", "layout");
    return { success: "Campaign page saved." };
  } catch (error) {
    unstable_rethrow(error);
    return { error: "Check campaign fields." };
  }
}
