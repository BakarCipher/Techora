import { MutationForm } from "@/components/mutation-form";
import { QueryForm } from "@/components/query-form";
import { deleteCategory } from "../operations";
import Link from "next/link";
import { notFound } from "next/navigation";
import { authorize } from "@/lib/auth";
import { db } from "@/lib/db";
import { money } from "@/lib/money";
import { ActionForm, Field, Submit } from "@/components/forms";
import { adminSave } from "@/app/actions";
export default async function AdminSection({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<Record<string, string>>;
}) {
  const { section } = await params;
  const q = await searchParams;
  const rights: Record<string, string> = {
    categories: "products",
    inventory: "inventory",
    orders: "orders",
    promotions: "promotions",
    content: "content",
    reviews: "products",
  };
  if (!rights[section]) notFound();
  await authorize(rights[section]);
  let content: React.ReactNode;
  if (section === "categories") {
    const [categories, brands] = await Promise.all([
      db.category.findMany({ orderBy: { position: "asc" } }),
      db.brand.findMany(),
    ]);
    content = (
      <>
        <h2>Categories</h2>
        <div className="editor-grid">
          {[null, ...categories].map((c, i) => (
            <ActionForm
              key={c?.id ?? "new"}
              action={adminSave}
              className="panel"
              label={c ? "Save category" : "Add category"}
            >
              <input type="hidden" name="entity" value="category" />
              <input type="hidden" name="id" value={c?.id ?? ""} />
              <h3>{c?.name ?? "New category"}</h3>
              <Field label="Name" name="name" defaultValue={c?.name} required />
              <Field label="Slug" name="slug" defaultValue={c?.slug} required />
              <label>
                Parent
                <select name="parentId" defaultValue={c?.parentId ?? ""}>
                  <option value="">Top level</option>
                  {categories
                    .filter((p) => !p.parentId && p.id !== c?.id)
                    .map((p) => (
                      <option value={p.id} key={p.id}>
                        {p.name}
                      </option>
                    ))}
                </select>
              </label>
              <Field
                label="Sort order"
                name="position"
                type="number"
                min="0"
                defaultValue={c?.position ?? i}
              />
              <Field
                label="Category image URL"
                name="image"
                defaultValue={c?.image ?? "/products/headphones.svg"}
              />
              <label className="check">
                <input
                  type="checkbox"
                  name="visible"
                  defaultChecked={c?.visible ?? true}
                />{" "}
                Visible in store
              </label>
            </ActionForm>
          ))}
        </div>
        <div className="panel">
          <h3>Delete an empty category</h3>
          <ActionForm action={deleteCategory} label="Delete category">
            <label>
              Category
              <select name="id">
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <p className="muted">
              Categories with products or child categories are protected.
            </p>
          </ActionForm>
        </div>
        <h2>Brands</h2>
        <div className="editor-grid">
          {[null, ...brands].map((b) => (
            <ActionForm
              key={b?.id ?? "new"}
              action={adminSave}
              className="panel"
              label={b ? "Save brand" : "Add brand"}
            >
              <input type="hidden" name="entity" value="brand" />
              <input type="hidden" name="id" value={b?.id ?? ""} />
              <Field
                label="Brand name"
                name="name"
                required
                defaultValue={b?.name}
              />
            </ActionForm>
          ))}
        </div>
      </>
    );
  } else if (section === "inventory") {
    const variants = await db.variant.findMany({
      where: {
        product: {
          archived: false,
          ...(q.q
            ? { name: { contains: q.q, mode: "insensitive" as const } }
            : {}),
        },
      },
      include: { product: true },
      orderBy: { stock: "asc" },
      take: 100,
    });
    const movements = await db.inventoryMovement.findMany({
      take: 20,
      orderBy: { createdAt: "desc" },
      include: { variant: true },
    });
    content = (
      <>
        <Search q={q.q} />
        <div className="editor-grid">
          {variants.map((v) => (
            <ActionForm key={v.id} action={adminSave} className="panel">
              <input type="hidden" name="entity" value="inventory" />
              <input type="hidden" name="id" value={v.id} />
              <h3>{v.product.name}</h3>
              <small>
                {v.name} · {v.sku}
              </small>
              <div className="two-col">
                <Field
                  label="Stock"
                  name="stock"
                  type="number"
                  min="0"
                  required
                  defaultValue={v.stock}
                />
                <Field
                  label="Low-stock threshold"
                  name="lowStock"
                  type="number"
                  min="0"
                  defaultValue={v.lowStock}
                />
              </div>
              <Field
                label="Adjustment reason"
                name="reason"
                minLength={3}
                required
              />
            </ActionForm>
          ))}
        </div>
        <div className="panel">
          <h2>Stock movement history</h2>
          {movements.map((m) => (
            <p className="order-line" key={m.id}>
              <span>
                {m.variant.sku} · {m.reason}
              </span>
              <strong>
                {m.delta > 0 ? "+" : ""}
                {m.delta}
              </strong>
            </p>
          ))}
        </div>
      </>
    );
  } else if (section === "orders") {
    const orders = await db.order.findMany({
      where: {
        ...(q.q
          ? { number: { contains: q.q, mode: "insensitive" as const } }
          : {}),
        ...(q.status ? { status: q.status } : {}),
        ...(q.from ? { createdAt: { gte: new Date(q.from) } } : {}),
      },
      include: { user: true, payment: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    content = (
      <>
        <QueryForm className="toolbar">
          <input
            name="q"
            aria-label="Order number"
            placeholder="Order number"
            defaultValue={q.q}
          />
          <select
            name="status"
            aria-label="Order status"
            defaultValue={q.status}
          >
            <option value="">All statuses</option>
            {[
              "PENDING",
              "CONFIRMED",
              "PROCESSING",
              "SHIPPED",
              "DELIVERED",
              "CANCELLED",
              "RETURNED",
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <input
            type="date"
            name="from"
            aria-label="Orders since"
            defaultValue={q.from}
          />
          <button className="button outline">Filter</button>
        </QueryForm>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Status</th>
                <th>Payment</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td>
                    <Link href={"/account/orders/" + o.id}>{o.number} ↗</Link>
                    <small>
                      {o.createdAt.toLocaleDateString("en-PK")}
                      {o.demo ? " · DEMO" : ""}
                    </small>
                  </td>
                  <td>{o.user?.name ?? "Historical order"}</td>
                  <td>
                    <span className="status">{o.status}</span>
                  </td>
                  <td>{o.payment?.status}</td>
                  <td>{money(o.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!orders.length && <p className="empty">No matching orders.</p>}
        </div>
      </>
    );
  } else if (section === "content") {
    const records = await db.content.findMany();
    const keys = [
      "announcement",
      "heroTitle",
      "heroSubtitle",
      "heroEyebrow",
      "footer",
      "contact",
      "shipping",
      "returns",
      "showCategories",
      "showTrending",
      "heroImage",
      "heroLink",
      "brandLogo",
      "showNewArrivals",
    ];
    content = (
      <>
        <p className="muted">
          Changes appear on the storefront immediately. Use true / false for
          section visibility. Mark products Featured in the product editor.
        </p>
        <div className="editor-grid">
          {keys.map((key) => (
            <ActionForm key={key} action={adminSave} className="panel">
              <input type="hidden" name="entity" value="content" />
              <input type="hidden" name="key" value={key} />
              <label>
                {key}
                <textarea
                  name="value"
                  maxLength={2000}
                  defaultValue={String(
                    records.find((r) => r.key === key)?.value ?? "",
                  )}
                />
              </label>
            </ActionForm>
          ))}
        </div>
      </>
    );
  } else if (section === "reviews") {
    const reviews = await db.review.findMany({
      include: { product: true, user: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    content = (
      <div className="editor-grid">
        {reviews.map((r) => (
          <div className="panel" key={r.id}>
            <h3>{r.product.name}</h3>
            <p>
              {r.rating}/5 · {(r.user?.name ?? "Former reviewer")}{" "}
              {r.verified ? "· Verified purchase" : ""}
            </p>
            <p>{r.body}</p>
            <span className="status">
              {r.approved ? "Approved" : "Pending / hidden"}
            </span>
            <div className="table-actions">
              {["1", "0"].map((a) => (
                <MutationForm operation="moderate" key={a}>
                  <input type="hidden" name="id" value={r.id} />
                  <input type="hidden" name="approved" value={a} />
                  <Submit variant="outline">
                    {a === "1" ? "Approve" : "Hide / reject"}
                  </Submit>
                </MutationForm>
              ))}
            </div>
          </div>
        ))}
        {!reviews.length && (
          <p className="empty">Reviews will appear here for moderation.</p>
        )}
      </div>
    );
  } else {
    const [promotions, categories, products] = await Promise.all([
      db.promotion.findMany(),
      db.category.findMany(),
      db.product.findMany({ where: { archived: false } }),
    ]);
    content = (
      <>
        <p className="muted">
          Percent values use 0–100. Fixed discounts and minimums use PKR.
          Checkout applies one eligible promotion, preventing stacking. Leave
          eligibility empty for storewide offers.
        </p>
        <div className="editor-grid">
          {[null, ...promotions].map((p) => (
            <ActionForm
              key={p?.id ?? "new"}
              action={adminSave}
              className="panel"
            >
              <input type="hidden" name="entity" value="promotions" />
              <input type="hidden" name="id" value={p?.id ?? ""} />
              <h3>{p?.name ?? "New promotion"}</h3>
              <Field label="Name" name="name" required defaultValue={p?.name} />
              <Field
                label="Description"
                name="description"
                defaultValue={p?.description}
              />
              <Field
                label="Coupon (leave empty for automatic)"
                name="code"
                defaultValue={p?.code ?? ""}
              />
              <label>
                Discount type
                <select name="type" defaultValue={p?.type}>
                  <option value="PERCENT">Percentage</option>
                  <option value="FIXED">Fixed PKR</option>
                  <option value="FREE_SHIPPING">Free shipping</option>
                </select>
              </label>
              <div className="two-col">
                <Field
                  label="Discount value"
                  name="amount"
                  type="number"
                  min="0"
                  step="0.01"
                  defaultValue={
                    p ? (p.type === "PERCENT" ? p.amount : p.amount / 100) : 10
                  }
                />
                <Field
                  label="Minimum order PKR"
                  name="minimum"
                  type="number"
                  min="0"
                  defaultValue={(p?.minimum ?? 0) / 100}
                />
                <Field
                  label="Starts"
                  name="startsAt"
                  type="datetime-local"
                  required
                  defaultValue={(p?.startsAt ?? new Date())
                    .toISOString()
                    .slice(0, 16)}
                />
                <Field
                  label="Ends"
                  name="endsAt"
                  type="datetime-local"
                  required
                  defaultValue={(
                    p?.endsAt ?? new Date(new Date().getTime() + 30 * 86400000)
                  )
                    .toISOString()
                    .slice(0, 16)}
                />
              </div>
              <Field
                label="Usage limit"
                name="usageLimit"
                type="number"
                min="1"
                defaultValue={p?.usageLimit ?? 100}
              />
              <label>
                Eligible categories
                <select
                  multiple
                  name="categoryIds"
                  defaultValue={p?.categoryIds}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Eligible products
                <select multiple name="productIds" defaultValue={p?.productIds}>
                  {products.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  name="active"
                  defaultChecked={p?.active ?? true}
                />{" "}
                Active
              </label>
              <small>{p?.used ?? 0} uses so far</small>
            </ActionForm>
          ))}
        </div>
      </>
    );
  }
  return (
    <>
      {section === "inventory" && (
        <div className="toolbar">
          <a
            download
            className="button outline"
            href="/admin/inventory/export?format=csv"
          >
            Export inventory CSV ↓
          </a>
          <a
            download
            className="button outline"
            href="/admin/inventory/export?format=pdf"
          >
            Export inventory PDF ↓
          </a>
        </div>
      )}
      <p className="eyebrow blue">STORE OPERATIONS</p>
      <h1>
        {section === "content"
          ? "Your storefront, your way."
          : section.charAt(0).toUpperCase() + section.slice(1) + "."}
      </h1>
      {content}
    </>
  );
}
function Search({ q }: { q?: string }) {
  return (
    <QueryForm className="toolbar">
      <input
        name="q"
        defaultValue={q}
        aria-label="Search"
        placeholder="Search…"
      />
      <button className="button outline">Search</button>
    </QueryForm>
  );
}
