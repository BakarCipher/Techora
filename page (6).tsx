import Link from "next/link";
import { authorize, rolePermissions, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { salesReport } from "@/lib/reports";
import { money } from "@/lib/money";
import { RevenueChart } from "@/components/charts";
import { QueryForm } from "@/components/query-form";
import { redirect } from "next/navigation";
import {
  ArrowUpRight,
  ArrowRight,
  Wallet,
  ShoppingBag,
  Users,
  ChartNoAxesCombined,
  Package,
  Clock3,
  CheckCheck,
  TriangleAlert,
  ArrowDownToLine,
} from "lucide-react";
export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ demo?: string; window?: string }>;
}) {
  const u = await requireUser();
  const grants = await rolePermissions(u.role);
  if (!grants.includes("reports"))
    redirect(
      grants.includes("inventory")
        ? "/admin/inventory"
        : grants.includes("orders")
          ? "/admin/orders"
          : grants.includes("products")
            ? "/admin/products"
            : grants.includes("content")
              ? "/admin/content"
              : "/account",
    );
  await authorize("reports");
  const query = await searchParams,
    demo = query.demo === "1",
    days = [7, 30, 90].includes(Number(query.window))
      ? Number(query.window)
      : 30;
  const since = new Date(new Date().getTime() - days * 86400000)
    .toISOString()
    .slice(0, 10);
  const [r, customers, variants] = await Promise.all([
    salesReport(since, undefined, demo),
    db.user.count({ where: { role: "CUSTOMER", demo } }),
    db.variant.findMany({
      where: { product: { archived: false } },
      include: { product: true },
    }),
  ]);
  const low = variants.filter((v) => v.stock <= v.lowStock);
  const metrics = [
    {
      label: "Net merchandise sales",
      value: money(r.net),
      Icon: Wallet,
      note:
        r.growth === null
          ? "No previous-period comparison"
          : r.growth.toFixed(1) + "% vs. previous period",
    },
    {
      label: "Total orders",
      value: r.count,
      Icon: ShoppingBag,
      note: "Eligible orders in this period",
    },
    {
      label: "Customers",
      value: customers,
      Icon: Users,
      note: "Active data source · all time",
    },
    {
      label: "Average order value",
      value: money(r.aov),
      Icon: ChartNoAxesCombined,
      note: "Net sales per eligible order",
    },
  ];
  return (
    <>
      <div className="section-heading dashboard-heading">
        <div>
          <p className="eyebrow blue">YOUR STORE, AT A GLANCE</p>
          <h1>Store overview.</h1>
          <p className="muted">A little clarity for your next big move.</p>
        </div>
        <QueryForm className="toolbar dashboard-scope">
          <select
            name="demo"
            aria-label="Dashboard data source"
            defaultValue={demo ? "1" : "0"}
          >
            <option value="0">Production records</option>
            <option value="1">Demo records only</option>
          </select>
          <select
            name="window"
            aria-label="Dashboard period"
            defaultValue={String(days)}
          >
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
          </select>
          <button className="button outline">
            <ArrowRight size={15} /> Apply
          </button>
        </QueryForm>
      </div>
      <div className={"data-scope" + (demo ? " is-demo" : "")}>
        <span />
        {demo
          ? "Demo records only — not production revenue."
          : "Production data · Demo transactions excluded."}
      </div>
      <div className="metric-grid">
        {metrics.map(({ label, value, Icon, note }, i) => (
          <div
            className={"metric" + (i === 0 ? " metric-revenue" : "")}
            key={label}
          >
            <span>{label}</span>
            <span className="metric-icon">
              <Icon size={17} />
            </span>
            <strong>{value}</strong>
            <small>{note}</small>
          </div>
        ))}
      </div>
      <div className="dashboard-secondary">
        {[
          [Package, "Units sold", r.units],
          [Clock3, "Pending orders", r.statuses.PENDING ?? 0],
          [CheckCheck, "Delivered orders", r.statuses.DELIVERED ?? 0],
          [TriangleAlert, "Cancelled orders", r.statuses.CANCELLED ?? 0],
        ].map(([Icon, label, value]) => {
          const I = Icon as typeof Package;
          return (
            <div key={String(label)}>
              <I size={16} />
              <span>{String(label)}</span>
              <strong>{String(value)}</strong>
            </div>
          );
        })}
      </div>
      <div className="dashboard-chart-grid">
        <section className="panel">
          <div className="dashboard-panel-title">
            <h2>Sales performance</h2>
            <small>PKR · Last {days} days</small>
          </div>
          <RevenueChart data={r.daily} />
          <div className="dashboard-chart-bottom">
            <span>Net merchandise sales, before shipping.</span>
            <Link
              className="text-link"
              href={"/admin/reports" + (demo ? "?demo=1" : "")}
            >
              Explore analytics <ArrowUpRight size={14} />
            </Link>
          </div>
        </section>
        <section className="panel">
          <div className="dashboard-panel-title">
            <h2>Inventory watch</h2>
            <span className="stock-badge">{low.length} need attention</span>
          </div>
          {low.length ? (
            low.slice(0, 5).map((v) => (
              <div className="low-stock-line" key={v.id}>
                <div>
                  <strong>{v.product.name}</strong>
                  <small>
                    {v.name} · {v.sku}
                  </small>
                </div>
                <span className="stock-badge">{v.stock} left</span>
              </div>
            ))
          ) : (
            <div className="dashboard-table-empty">
              <CheckCheck size={28} />
              <p>All stocked up. Looking good.</p>
            </div>
          )}
          {grants.includes("inventory") && (
            <Link
              href="/admin/inventory"
              className="text-link dashboard-panel-link"
            >
              Manage inventory <ArrowUpRight size={14} />
            </Link>
          )}
        </section>
      </div>
      <section className="panel recent-orders-panel">
        <div className="dashboard-panel-title">
          <div>
            <h2>Recent orders</h2>
            <small>The latest upgrades headed out into the world.</small>
          </div>
          {grants.includes("orders") && (
            <Link className="text-link" href="/admin/orders">
              View all orders <ArrowUpRight size={14} />
            </Link>
          )}
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order</th>
                <th>Placed</th>
                <th>Items</th>
                <th>Status</th>
                <th>Amount</th>
                <th>Payment</th>
              </tr>
            </thead>
            <tbody>
              {r.orders
                .slice(-6)
                .reverse()
                .map((o) => (
                  <tr key={o.id}>
                    <td>
                      {grants.includes("orders") ? (
                        <Link href={"/account/orders/" + o.id}>
                          <strong>{o.number}</strong>
                        </Link>
                      ) : (
                        o.number
                      )}
                    </td>
                    <td>
                      {o.createdAt.toLocaleDateString("en-PK", {
                        day: "numeric",
                        month: "short",
                        timeZone: "Asia/Karachi",
                      })}
                    </td>
                    <td>{o.items.reduce((s, i) => s + i.quantity, 0)} items</td>
                    <td>
                      <span className="status" data-state={o.status}>
                        {o.status}
                      </span>
                    </td>
                    <td>
                      <strong>{money(o.total)}</strong>
                    </td>
                    <td>{o.payment?.method ?? "COD"}</td>
                  </tr>
                ))}
            </tbody>
          </table>
          {!r.orders.length && (
            <div className="dashboard-table-empty">
              <ShoppingBag size={28} />
              <p>Your next order will appear here.</p>
            </div>
          )}
        </div>
      </section>
      <section className="studio-tip">
        <div>
          <span className="studio-tip-icon">
            <ArrowDownToLine size={20} />
          </span>
          <div>
            <h3>A clearer picture. In your hands.</h3>
            <p>Turn your store records into shareable PDF and CSV reports.</p>
          </div>
        </div>
        <Link
          href={"/admin/reports" + (demo ? "?demo=1" : "")}
          className="button outline"
        >
          Go to reports <ArrowUpRight size={15} />
        </Link>
      </section>
    </>
  );
}
