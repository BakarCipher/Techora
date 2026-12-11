import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { money, totals } from "@/lib/money";
import { redirect } from "next/navigation";
import { ActionForm, Field } from "@/components/forms";
import { checkout } from "@/app/actions";
export default async function Checkout() {
  const u = await requireUser();
  const [items, address] = await Promise.all([
    db.cartItem.findMany({
      where: { userId: u.id },
      include: { variant: { include: { product: true } } },
    }),
    db.address.findFirst({ where: { userId: u.id } }),
  ]);
  if (!items.length) redirect("/cart");
  const total = totals(
    items.reduce(
      (s, i) => s + (i.variant.salePrice ?? i.variant.price) * i.quantity,
      0,
    ),
    0,
  );
  return (
    <div className="wrap section">
      <p className="eyebrow blue">ONE STEP CLOSER</p>
      <h1 className="page-title">Make it yours.</h1>
      <div className="checkout-grid">
        <ActionForm
          action={checkout}
          label="Place Cash on Delivery order ↗"
          className="panel"
        >
          <h2>Delivery details</h2>
          <Field
            label="Full name"
            name="recipient"
            autoComplete="name"
            required
            defaultValue={address?.recipient ?? u.name}
          />
          <Field
            label="Mobile number"
            name="phone"
            type="tel"
            autoComplete="tel"
            required
            placeholder="03001234567"
            defaultValue={address?.phone}
          />
          <Field
            label="Street address"
            name="street"
            autoComplete="street-address"
            required
            minLength={8}
            defaultValue={address?.street}
          />
          <div className="two-col">
            <Field
              label="City"
              name="city"
              autoComplete="address-level2"
              required
              defaultValue={address?.city}
            />
            <Field
              label="Postal code"
              name="postalCode"
              autoComplete="postal-code"
              pattern="[0-9]{5}"
              required
              defaultValue={address?.postalCode}
            />
          </div>
          <p className="muted">
            Billing address is the same as delivery. Standard delivery across
            Pakistan. Cash on Delivery only.
          </p>
          <Field
            label="Coupon code (optional)"
            name="coupon"
            placeholder="Enter your code"
          />
          <p className="muted">
            The final total, including eligible discounts, is calculated when
            you place your order.
          </p>
        </ActionForm>
        <aside className="panel summary">
          <h2>Your upgrades</h2>
          {items.map((i) => (
            <p key={i.id}>
              <span>
                {i.quantity} × {i.variant.product.name}
                <small>{i.variant.name}</small>
              </span>
              <strong>
                {money((i.variant.salePrice ?? i.variant.price) * i.quantity)}
              </strong>
            </p>
          ))}
          <p>
            <span>Subtotal</span>
            <strong>{money(total.subtotal)}</strong>
          </p>
          <p>
            <span>Shipping</span>
            <strong>{money(total.shipping)}</strong>
          </p>
          <p className="summary-total">
            <span>Before promotions</span>
            <strong>{money(total.total)}</strong>
          </p>
        </aside>
      </div>
    </div>
  );
}
