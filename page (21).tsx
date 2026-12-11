import { Submit } from "@/components/forms";
import { MutationForm } from "@/components/mutation-form";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { money, totals } from "@/lib/money";
export default async function Cart() {
  const u = await requireUser();
  const items = await db.cartItem.findMany({
    where: { userId: u.id },
    include: {
      variant: { include: { product: { include: { images: true } } } },
    },
  });
  const amounts = totals(
    items.reduce(
      (s, i) => s + i.quantity * (i.variant.salePrice ?? i.variant.price),
      0,
    ),
    0,
  );
  return (
    <div className="wrap section">
      <p className="eyebrow blue">GOOD CHOICES, ALL IN ONE PLACE</p>
      <h1 className="page-title">Your shopping bag.</h1>
      {!items.length ? (
        <div className="empty">
          <h2>Your next upgrade is waiting.</h2>
          <p>Your bag is currently empty.</p>
          <Link className="button primary" href="/products">
            Explore the collection ↗
          </Link>
        </div>
      ) : (
        <div className="checkout-grid">
          <div>
            {items.map((i) => (
              <article className="cart-item" key={i.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={i.variant.product.images[0]?.url}
                  alt={i.variant.product.name}
                  width="110"
                  height="110"
                />
                <div>
                  <Link href={"/products/" + i.variant.product.slug}>
                    <h3>{i.variant.product.name}</h3>
                  </Link>
                  <p>
                    {i.variant.name} ·{" "}
                    {money(i.variant.salePrice ?? i.variant.price)}
                  </p>
                  <MutationForm operation="cart" className="inline-form">
                    <input type="hidden" name="variantId" value={i.variantId} />
                    <label>
                      Quantity
                      <input
                        aria-label={"Quantity for " + i.variant.product.name}
                        type="number"
                        name="quantity"
                        min="0"
                        max={Math.min(i.variant.stock, 99)}
                        defaultValue={i.quantity}
                      />
                    </label>
                    <Submit variant="outline" size="sm">
                      Update
                    </Submit>
                  </MutationForm>
                  <MutationForm operation="cart">
                    <input type="hidden" name="variantId" value={i.variantId} />
                    <input type="hidden" name="quantity" value="0" />
                    <Submit variant="ghost" size="sm" className="link-button">
                      Remove
                    </Submit>
                  </MutationForm>
                </div>
                <strong>
                  {money(i.quantity * (i.variant.salePrice ?? i.variant.price))}
                </strong>
              </article>
            ))}
          </div>
          <aside className="panel summary">
            <h2>The good stuff.</h2>
            <p>
              <span>Subtotal</span>
              <strong>{money(amounts.subtotal)}</strong>
            </p>
            <p>
              <span>Estimated shipping</span>
              <strong>{money(amounts.shipping)}</strong>
            </p>
            <p className="summary-total">
              <span>Total</span>
              <strong>{money(amounts.total)}</strong>
            </p>
            <small>
              Coupons and promotions calculated securely at checkout.
            </small>
            <Link href="/checkout" className="button primary">
              Continue to checkout ↗
            </Link>
            <Link href="/products" className="text-link">
              Keep exploring
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}
