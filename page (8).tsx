import { QueryForm } from "@/components/query-form";
import { authorize } from "@/lib/auth";
import { db } from "@/lib/db";
import { money } from "@/lib/money";
import { ActionForm, Field } from "@/components/forms";
import { variantSave, bulkProducts } from "../operations";
import { applyScheduledPrices } from "@/lib/pricing";
export default async function Pricing({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await authorize("pricing.manage");
  await applyScheduledPrices();
  const q = await searchParams;
  const [variants, history, scheduled, products] = await Promise.all([
    db.variant.findMany({
      where: {
        product: {
          archived: false,
          ...(q.q
            ? { name: { contains: q.q, mode: "insensitive" as const } }
            : {}),
        },
      },
      include: { product: true },
      take: 100,
    }),
    db.priceChange.findMany({
      include: { variant: true },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    db.priceSchedule.findMany({
      where: { appliedAt: null },
      orderBy: { scheduledAt: "asc" },
    }),
    db.product.findMany({
      where: { archived: false },
      include: { category: true },
      orderBy: { category: { name: "asc" } },
    }),
  ]);
  return (
    <>
      <p className="eyebrow blue">EVERY PRICE, ACCOUNTED FOR</p>
      <h1>Pricing & bulk operations.</h1>
      <ActionForm
        action={bulkProducts}
        className="panel"
        label="Apply to selected products"
      >
        <h2>Bulk update</h2>
        <label>
          Select products (grouped by category)
          <select multiple name="productIds" required size={8}>
            {[...new Set(products.map((p) => p.category.name))].map((c) => (
              <optgroup label={c} key={c}>
                {products
                  .filter((p) => p.category.name === c)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        <div className="two-col">
          <label>
            Operation
            <select name="operation">
              <option value="publish">Publish</option>
              <option value="hide">Hide</option>
              <option value="archive">Archive</option>
              <option value="discount">
                Set sale discount across variants
              </option>
            </select>
          </label>
          <Field
            label="Discount percentage"
            name="percent"
            type="number"
            min="0"
            max="100"
            defaultValue="10"
          />
        </div>
      </ActionForm>
      <QueryForm className="toolbar">
        <input
          name="q"
          placeholder="Search products to edit variants…"
          defaultValue={q.q}
          aria-label="Search variants"
        />
        <button className="button outline">Search</button>
      </QueryForm>
      <div className="editor-grid">
        {variants.map((v) => (
          <ActionForm key={v.id} action={variantSave} className="panel">
            <input type="hidden" name="id" value={v.id} />
            <h3>{v.product.name}</h3>
            <div className="two-col">
              <Field
                label="Variant name"
                name="name"
                defaultValue={v.name}
                required
              />
              <Field label="SKU" name="sku" defaultValue={v.sku} required />
              <Field
                label="Regular price PKR"
                name="price"
                type="number"
                min="0"
                step="0.01"
                defaultValue={v.price / 100}
                required
              />
              <Field
                label="Sale price PKR (optional)"
                name="salePrice"
                type="number"
                min="0"
                step="0.01"
                defaultValue={v.salePrice === null ? "" : v.salePrice / 100}
              />
            </div>
            <Field
              label="Schedule for (optional, device local time)"
              name="scheduledAt"
              type="datetime-local"
            />
            <small>
              Leave scheduling empty to save immediately. Due prices apply when
              the storefront or pricing page is accessed.
            </small>
          </ActionForm>
        ))}
      </div>
      <div className="panel">
        <h2>Upcoming price changes</h2>
        {scheduled.map((s) => (
          <p key={s.id}>
            {variants.find((v) => v.id === s.variantId)?.sku ?? s.variantId} →{" "}
            {money(s.price)} ·{" "}
            {s.scheduledAt.toLocaleString("en-PK", {
              timeZone: "Asia/Karachi",
            })}
          </p>
        ))}
        <h2>Price history</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>SKU</th>
                <th>Previous</th>
                <th>New</th>
                <th>Actor</th>
                <th>When (Pakistan)</th>
              </tr>
            </thead>
            <tbody>
              {history.map((h) => (
                <tr key={h.id}>
                  <td>{h.variant.sku}</td>
                  <td>{money(h.oldPrice)}</td>
                  <td>{money(h.newPrice)}</td>
                  <td>{h.actorId}</td>
                  <td>
                    {h.createdAt.toLocaleString("en-PK", {
                      timeZone: "Asia/Karachi",
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
