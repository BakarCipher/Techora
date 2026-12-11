import { QueryForm } from "@/components/query-form";
import Link from "next/link";
import { authorize } from "@/lib/auth";
import { salesReport } from "@/lib/reports";
import { db } from "@/lib/db";
import { money } from "@/lib/money";
import { RevenueChart, StatusChart } from "@/components/charts";
export default async function Reports({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  await authorize("reports");
  const q = await searchParams;
  const r = await salesReport(q.from, q.to, q.demo === "1");
  const inventory = await db.variant.findMany({
    include: { product: { include: { category: true, brand: true } } },
  });
  const customers = await db.user.findMany({
    where: { role: "CUSTOMER", demo: q.demo === "1" },
    include: {
      orders: {
        where: {
          demo: q.demo === "1",
          status: { notIn: ["CANCELLED", "RETURNED"] },
        },
      },
    },
  });
  const returning = customers.filter((c) => c.orders.length > 1).length;
  const params = new URLSearchParams(q);
  return (
    <>
      <p className="eyebrow blue">INSIGHT INTO EVERY UPGRADE</p>
      <h1>Reports & analytics.</h1>
      <QueryForm className="toolbar">
        <label>
          From
          <input
            type="date"
            name="from"
            defaultValue={q.from ?? r.from.toISOString().slice(0, 10)}
          />
        </label>
        <label>
          To
          <input
            type="date"
            name="to"
            defaultValue={q.to ?? r.to.toISOString().slice(0, 10)}
          />
        </label>
        <label className="check">
          <input
            type="checkbox"
            name="demo"
            value="1"
            defaultChecked={q.demo === "1"}
          />{" "}
          Demo data only
        </label>
        <button className="button primary">Apply range</button>
      </QueryForm>
      <div className="toolbar">
        {[
          ["Today", 0],
          ["Week", 7],
          ["Month", 30],
          ["Year", 365],
        ].map(([label, days]) => (
          <Link
            className="button outline small"
            key={label}
            href={
              "?" +
              new URLSearchParams({
                from: new Date(new Date().getTime() - Number(days) * 86400000)
                  .toISOString()
                  .slice(0, 10),
                to: new Date().toISOString().slice(0, 10),
                ...(q.demo ? { demo: "1" } : {}),
              })
            }
          >
            {label}
          </Link>
        ))}
        <a
          download
          className="button outline"
          href={"/admin/reports/export?" + params + "&format=csv"}
        >
          Export CSV ↓
        </a>
        <a
          download
          className="button outline"
          href={"/admin/reports/export?" + params + "&format=pdf"}
        >
          Export PDF ↓
        </a>
      </div>
      <p className="muted">
        {q.demo === "1"
          ? "DEMO RECORDS ONLY — not production revenue."
          : "Production records only. Demo orders excluded."}{" "}
        Gross sales excludes cancelled orders and shipping. Net sales = gross −
        discounts − returned merchandise − non-returned merchandise refunds.
        Average order value = net sales / eligible orders. Dates use Pakistan
        time.
      </p>
      <div className="metric-grid">
        {[
          ["Gross sales", money(r.gross)],
          ["Discounts", money(r.discounts)],
          ["Returns", money(r.returns)],
          ["Refunds", money(r.refunds)],
          ["Net sales", money(r.net)],
          ["Orders", r.count],
          ["Units sold", r.units],
          ["Average order value", money(r.aov)],
          [
            "Previous period",
            r.growth === null ? "No comparison" : r.growth.toFixed(1) + "%",
          ],
        ].map(([k, v]) => (
          <div className="metric" key={k}>
            <span>{k}</span>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <div className="panel">
        <h2>Sales over time</h2>
        <RevenueChart data={r.daily} />
      </div>
      <div className="two-col">
        <div className="panel">
          <h2>Order status</h2>
          <StatusChart
            data={Object.entries(r.statuses).map(([name, count]) => ({
              name,
              count,
            }))}
          />
          {Object.entries(r.statuses).map(([s, c]) => (
            <p className="order-line" key={s}>
              <span>{s}</span>
              <strong>{c}</strong>
            </p>
          ))}
        </div>
        <div className="panel">
          <h2>Customer health · all time</h2>
          <p className="order-line">
            <span>New customers in period</span>
            {
              customers.filter(
                (c) => c.createdAt >= r.from && c.createdAt <= r.to,
              ).length
            }
          </p>
          <p className="order-line">
            <span>Returning customers</span>
            {returning}
          </p>
          <p className="order-line">
            <span>Repeat purchase rate</span>
            {customers.length
              ? ((returning / customers.length) * 100).toFixed(1)
              : 0}
            %
          </p>
          <h3>Top customer spending</h3>
          {customers
            .sort(
              (a, b) =>
                b.orders.reduce((s, o) => s + o.total, 0) -
                a.orders.reduce((s, o) => s + o.total, 0),
            )
            .slice(0, 5)
            .map((c) => (
              <p className="order-line" key={c.id}>
                <span>{c.name}</span>
                {money(c.orders.reduce((s, o) => s + o.total, 0))}
              </p>
            ))}
        </div>
      </div>
      <div className="panel">
        <h2>Product performance</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Units</th>
                <th>Gross revenue</th>
              </tr>
            </thead>
            <tbody>
              {r.top.map((p) => (
                <tr key={p.name}>
                  <td>{p.name}</td>
                  <td>{p.units}</td>
                  <td>{money(p.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="panel">
        <h2>Inventory snapshot · all time</h2>
        <p>
          {inventory.reduce((s, v) => s + v.stock, 0)} units ·{" "}
          {inventory.filter((v) => v.stock <= v.lowStock).length} low stock ·{" "}
          {inventory.filter((v) => !v.stock).length} out of stock ·{" "}
          {money(inventory.reduce((s, v) => s + v.stock * v.price, 0))} retail
          valuation
        </p>
        <h3>Category performance</h3>
        {[...new Set(inventory.map((v) => v.product.category.name))].map(
          (name) => {
            const productIds = new Set(
              inventory
                .filter((v) => v.product.category.name === name)
                .map((v) => v.productId),
            );
            const units = r.orders
              .filter((o) => !["CANCELLED", "RETURNED"].includes(o.status))
              .flatMap((o) => o.items)
              .filter((i) => productIds.has(i.productId))
              .reduce((s, i) => s + i.quantity, 0);
            return (
              <p className="order-line" key={name}>
                <span>{name}</span>
                {units} units
              </p>
            );
          },
        )}
        <h3>Brand performance</h3>
        {[...new Set(inventory.map((v) => v.product.brand.name))].map(
          (name) => {
            const ids = new Set(
              inventory
                .filter((v) => v.product.brand.name === name)
                .map((v) => v.productId),
            );
            const items = r.orders
              .filter((o) => !["CANCELLED", "RETURNED"].includes(o.status))
              .flatMap((o) => o.items)
              .filter((i) => ids.has(i.productId));
            return (
              <p className="order-line" key={name}>
                <span>{name}</span>
                {items.reduce((s, i) => s + i.quantity, 0)} units ·{" "}
                {money(items.reduce((s, i) => s + i.unitPrice * i.quantity, 0))}{" "}
                gross
              </p>
            );
          },
        )}
        <h3>Products with no sales in range</h3>
        {[
          ...new Map(
            inventory
              .filter(
                (v) =>
                  !r.orders
                    .filter(
                      (o) => !["CANCELLED", "RETURNED"].includes(o.status),
                    )
                    .flatMap((o) => o.items)
                    .some((i) => i.productId === v.productId),
              )
              .map((v) => [v.productId, v.product.name]),
          ).values(),
        ]
          .slice(0, 10)
          .map((name) => (
            <p className="order-line" key={name}>
              <span>{name}</span>0 units
            </p>
          ))}
      </div>
      <div className="panel">
        <h2>Promotion attribution</h2>
        {[...new Set(r.orders.map((o) => o.couponCode).filter(Boolean))].map(
          (code) => {
            const orders = r.orders.filter(
              (o) =>
                o.couponCode === code &&
                !["CANCELLED", "RETURNED"].includes(o.status),
            );
            return (
              <p className="order-line" key={code}>
                <span>
                  {code} · {orders.length} orders
                </span>
                {money(orders.reduce((s, o) => s + o.discount, 0))} discounts ·{" "}
                {money(orders.reduce((s, o) => s + o.total, 0))} order value
              </p>
            );
          },
        )}
        <p className="muted">
          Payment method: Cash on Delivery · {r.orders.length} orders. Inventory
          valuation uses current retail price; cost-based turnover requires
          supplier cost records.
        </p>
      </div>
    </>
  );
}
