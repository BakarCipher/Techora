import { MutationForm } from "@/components/mutation-form";
import { SavedAddresses } from "@/components/addresses";
import Link from "next/link";
import { currentUser, rolePermissions } from "@/lib/auth";
import { db } from "@/lib/db";
import { money } from "@/lib/money";
import { authenticate, logout } from "@/app/actions";
import { ActionForm, Field, Submit } from "@/components/forms";
import { redirect } from "next/navigation";
export default async function Account() {
  const u = await currentUser();
  if (u?.mustChangePassword) redirect("/account/change-password");
  if (!u)
    return (
      <div className="auth-wrap section">
        <p className="eyebrow blue">YOUR WORLD OF BETTER TECH</p>
        <h1>Good to see you again.</h1>
        <ActionForm action={authenticate} label="Sign in" className="panel">
          <Field
            label="Email address or username"
            name="email"
            type="text"
            required
            autoComplete="username"
          />
          <Field
            label="Password"
            name="password"
            type="password"
            minLength={10}
            maxLength={72}
            autoComplete="current-password"
            required
          />
          <small>Use at least 10 characters.</small>
        </ActionForm>
      </div>
    );
  const [orders, addresses] = await Promise.all([
    db.order.findMany({
      where: { userId: u.id },
      orderBy: { createdAt: "desc" },
    }),
    db.address.findMany({ where: { userId: u.id } }),
  ]);
  return (
    <div className="wrap section">
      <p className="eyebrow blue">YOUR TECHORA</p>
      <div className="section-heading">
        <h1 className="page-title">Hello, {u.name.split(" ")[0]}.</h1>
        <form action={logout}>
          <Submit variant="outline">Sign out</Submit>
        </form>
      </div>
      <div className="account-links">
        <Link href="/account/wishlist">Your wishlist ↗</Link>
        {(await rolePermissions(u.role)).length > 0 && (
          <Link href="/admin">Store administration ↗</Link>
        )}
      </div>
      <section className="section">
        <h2>Your orders</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order</th>
                <th>Placed</th>
                <th>Status</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td>
                    <Link href={"/account/orders/" + o.id}>{o.number} ↗</Link>
                    {o.demo && <small>Demo order</small>}
                  </td>
                  <td>{o.createdAt.toLocaleDateString("en-PK")}</td>
                  <td>
                    <span className="status">{o.status}</span>
                  </td>
                  <td>{money(o.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!orders.length && (
            <p className="empty">
              Your first upgrade is just around the corner.{" "}
              <Link href="/products">Start exploring →</Link>
            </p>
          )}
        </div>
      </section>
      <div className="two-col">
        <MutationForm operation="profile" className="form panel">
          <h2>Your profile</h2>
          <Field label="Name" name="name" required defaultValue={u.name} />
          <p>{u.email}</p>
          <Submit variant="primary">Save profile</Submit>
        </MutationForm>
        <div className="panel">
          <h2>Saved addresses</h2>
          <SavedAddresses addresses={addresses} />
          <MutationForm operation="address" className="form">
            <Field label="Recipient" name="recipient" required />
            <Field
              label="Mobile number"
              name="phone"
              required
              placeholder="03001234567"
            />
            <Field
              label="Street address"
              name="street"
              minLength={8}
              required
            />
            <div className="two-col">
              <Field label="City" name="city" required />
              <Field
                label="Postal code"
                name="postalCode"
                pattern="[0-9]{5}"
                required
              />
            </div>
            <Submit variant="outline">Save address</Submit>
          </MutationForm>
        </div>
      </div>
    </div>
  );
}
