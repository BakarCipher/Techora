import { Submit } from "@/components/forms";
import { MutationForm } from "@/components/mutation-form";
import { applyScheduledPrices } from "@/lib/pricing";
import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { productInclude } from "@/lib/catalog";
import { ProductDetail } from "@/components/product-detail";
import { savedProductIds } from "@/lib/wishlist";
import { ProductCard, SectionHeading } from "@/components/catalog";
export default async function Detail({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await applyScheduledPrices();
  const { slug } = await params;
  const p = await db.product.findUnique({
    where: { slug },
    include: productInclude,
  });
  if (!p || p.archived || !p.published || !p.category.visible) notFound();
  const related = await db.product.findMany({
    where: {
      categoryId: p.categoryId,
      id: { not: p.id },
      published: true,
      archived: false,
    },
    include: productInclude,
    take: 4,
  });
  return (
    <div className="wrap section">
      <p className="breadcrumbs">
        <Link href="/">Home</Link> / <Link href="/products">Collection</Link> /{" "}
        {p.name}
      </p>
      <ProductDetail product={p} saved={(await savedProductIds()).has(p.id)} />
      <section className="section">
        <h2>Made for the details.</h2>
        <dl className="specs">
          {Object.entries(p.specifications as Record<string, string>).map(
            ([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{String(v)}</dd>
              </div>
            ),
          )}
        </dl>
      </section>
      <section className="section review-section">
        <div>
          <h2>From the community.</h2>
          {p.reviews.length ? (
            p.reviews.map((r) => (
              <article className="review" key={r.id}>
                <strong>
                  {r.rating}/5 {r.verified ? "· Verified purchase" : ""}
                </strong>
                <p>{r.body}</p>
              </article>
            ))
          ) : (
            <p className="muted">Be the first to share your experience.</p>
          )}
        </div>
        <MutationForm operation="review" className="form panel">
          <h3>Share your experience</h3>
          <p className="muted">
            Sign in to review. Reviews are moderated before publication.
          </p>
          <input type="hidden" name="productId" value={p.id} />
          <label>
            Rating
            <select name="rating">
              {[5, 4, 3, 2, 1].map((i) => (
                <option key={i}>{i}</option>
              ))}
            </select>
          </label>
          <label>
            Your review
            <textarea name="body" required minLength={10} maxLength={2000} />
          </label>
          <Submit variant="primary">Submit review</Submit>
        </MutationForm>
      </section>
      <section className="section">
        <SectionHeading
          eyebrow="COMPLETE YOUR EVERYDAY"
          title="Better together."
        />
        <div className="product-grid">
          {related.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>
    </div>
  );
}
