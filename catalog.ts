import { applyScheduledPrices } from "./pricing";
import { db } from "./db";
import { Prisma } from "@prisma/client";
export const productInclude = {
  images: { orderBy: { position: "asc" as const } },
  variants: { orderBy: { price: "asc" as const } },
  brand: true,
  category: true,
  reviews: { where: { approved: true } },
};
export type CatalogProduct = Prisma.ProductGetPayload<{
  include: typeof productInclude;
}>;
export async function products(
  query: {
    q?: string;
    category?: string;
    brand?: string;
    sort?: string;
    min?: string;
    max?: string;
    stock?: string;
    rating?: string;
    page?: string;
  } = {},
) {
  await applyScheduledPrices();
  const where: Prisma.ProductWhereInput = {
    published: true,
    archived: false,
    category: { visible: true },
    ...(query.q
      ? {
          OR: [
            { name: { contains: query.q, mode: "insensitive" } },
            { description: { contains: query.q, mode: "insensitive" } },
          ],
        }
      : {}),
    ...(query.category
      ? {
          category: {
            visible: true,
            OR: [
              { slug: query.category },
              { parent: { slug: query.category } },
            ],
          },
        }
      : {}),
    ...(query.brand ? { brand: { name: query.brand } } : {}),
    variants: {
      some: {
        ...(query.stock ? { stock: { gt: 0 } } : {}),
        ...(query.min || query.max
          ? {
              OR: [
                {
                  salePrice: {
                    gte: Number(query.min || 0) * 100,
                    lte: Number(query.max || 10000000) * 100,
                  },
                },
                {
                  salePrice: null,
                  price: {
                    gte: Number(query.min || 0) * 100,
                    lte: Number(query.max || 10000000) * 100,
                  },
                },
              ],
            }
          : {}),
      },
    },
    ...(query.rating
      ? {
          reviews: {
            some: { approved: true, rating: { gte: Number(query.rating) } },
          },
        }
      : {}),
  };
  const page = Math.max(1, Number(query.page) || 1);
  const [items, count] = await Promise.all([
    db.product.findMany({
      where,
      include: productInclude,
      orderBy: query.sort === "name" ? { name: "asc" } : { createdAt: "desc" },
    }),
    db.product.count({ where }),
  ]);
  for (const item of items)
    item.variants.sort(
      (a, b) => (a.salePrice ?? a.price) - (b.salePrice ?? b.price),
    );
  if (query.sort === "price-asc")
    items.sort(
      (a, b) =>
        (a.variants[0]?.salePrice ?? a.variants[0]?.price ?? 0) -
        (b.variants[0]?.salePrice ?? b.variants[0]?.price ?? 0),
    );
  if (query.sort === "price-desc")
    items.sort(
      (a, b) =>
        (b.variants[0]?.salePrice ?? b.variants[0]?.price ?? 0) -
        (a.variants[0]?.salePrice ?? a.variants[0]?.price ?? 0),
    );
  return { items: items.slice((page - 1) * 12, page * 12), count, page };
}
export async function setting(key: string, fallback: string) {
  const c = await db.content.findUnique({ where: { key } });
  return typeof c?.value === "string" ? c.value : fallback;
}
