import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { productInclude } from "@/lib/catalog";
import { ProductCard, SectionHeading } from "./catalog";
export async function HomeCollections() {
  const demo = process.env.DEMO_MODE === "true";
  const leaders = await db.orderItem.groupBy({
    by: ["productId"],
    where: { order: { demo, status: { notIn: ["CANCELLED", "RETURNED"] } } },
    _sum: { quantity: true },
    orderBy: { _sum: { quantity: "desc" } },
    take: 4,
  });
  const best = await db.product.findMany({
    where: {
      id: { in: leaders.map((l) => l.productId) },
      published: true,
      archived: false,
      category: { visible: true },
    },
    include: productInclude,
  });
  const u = await currentUser();
  const wishes = u
    ? await db.wishlist.findMany({
        where: { userId: u.id },
        include: { product: true },
        take: 10,
      })
    : [];
  const recommended = await db.product.findMany({
    where: {
      published: true,
      archived: false,
      category: { visible: true },
      ...(wishes.length
        ? {
            categoryId: { in: wishes.map((w) => w.product.categoryId) },
            id: { notIn: wishes.map((w) => w.productId) },
          }
        : { featured: true }),
    },
    include: productInclude,
    take: 4,
  });
  return (
    <>
      {best.length > 0 && (
        <section className="section wrap">
          <SectionHeading
            eyebrow={
              demo
                ? "BASED ON CLEARLY MARKED DEMO ORDERS"
                : "CHOSEN BY OUR CUSTOMERS"
            }
            title={demo ? "Demo best sellers." : "The everyday favourites."}
          />
          <div className="product-grid">
            {best.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
      {recommended.length > 0 && (
        <section className="section wrap">
          <SectionHeading
            eyebrow={
              wishes.length
                ? "INSPIRED BY YOUR WISHLIST"
                : "A FEW THOUGHTFUL PICKS"
            }
            title="A little more your style."
          />
          <div className="product-grid">
            {recommended.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
