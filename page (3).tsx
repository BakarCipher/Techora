import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { productInclude } from "@/lib/catalog";
import { ProductCard } from "@/components/catalog";
export default async function Wishlist() {
  const u = await requireUser();
  const items = await db.wishlist.findMany({
    where: { userId: u.id, product: { published: true, archived: false } },
    include: { product: { include: productInclude } },
  });
  return (
    <div className="wrap section">
      <p className="eyebrow blue">SAVED FOR SOMEDAY. OR TODAY.</p>
      <h1 className="page-title">Your wishlist.</h1>
      <div className="product-grid">
        {items.map((i) => (
          <ProductCard product={i.product} key={i.productId} />
        ))}
      </div>
      {!items.length && (
        <p className="empty">
          Save products you love using the heart on any product card.
        </p>
      )}
    </div>
  );
}
