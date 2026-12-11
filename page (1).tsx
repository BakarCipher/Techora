import { PrintInvoice } from "@/components/print";
import { financialUpdate } from "@/app/admin/operations";
import { notFound } from "next/navigation";
import { requireUser, hasPermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { money, transitions } from "@/lib/money";
import { ActionForm, Field } from "@/components/forms";
import { updateOrder } from "@/app/actions";
export default async function OrderDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const u = await requireUser();
  const { id } = await params;
  const o = await db.order.findUnique({
    where: { id },
    include: {
      items: true,
      history: { orderBy: { createdAt: "asc" } },
      shipment: true,
      payment: true,
    },
  });
  const staff = await hasPermission(u.role, "orders");
  if (!o || (!staff && o.userId !== u.id)) notFound();
  const canUpdate = await hasPermission(u.role, "orders.update");
  const canRefund = await hasPermission(u.role, "refunds.manage");
  const address = o.address as Record<string, string>;
  return (
    <div className="wrap section">
      <p className="eyebrow blue">{o.demo ? "DEMO ORDER" : "YOUR ORDER"}</p>
      <h1 className="page-title">{o.number}</h1>
      <p className="status">{o.status}</p>
      <div className="checkout-grid">
        <div className="panel">
          <h2>Your upgrades are on their way.</h2>
          {o.items.map((i) => (
            <div className="order-line" key={i.id}>
              <span>
                {i.quantity} × {i.name}
                <small>{i.sku}</small>
              </span>
              <strong>{money(i.unitPrice * i.quantity)}</strong>
            </div>
          ))}
          <div className="summary">
            <p>
              <span>Subtotal</span>
              {money(o.subtotal)}
            </p>
            <p>
              <span>Discount</span>−{money(o.discount)}
            </p>
            <p>
              <span>Shipping</span>
              {money(o.shipping)}
            </p>
            <p className="summary-total">
              <span>Total · {o.payment?.method}</span>
              {money(o.total)}
            </p>
          </div>
          <h3>Delivery address</h3>
          <p>
            {address.recipient}
            <br />
            {address.street}
            <br />
            {address.city} {address.postalCode}
            <br />
            {address.phone}
          </p>
          {o.shipment && (
            <p>
              Tracking: {o.shipment.carrier} · {o.shipment.tracking}
            </p>
          )}
          <PrintInvoice />
        </div>
        <aside>
          <div className="panel">
            <h2>Order journey</h2>
            {o.history.map((h) => (
              <div className="timeline" key={h.id}>
                <strong>{h.status}</strong>
                <p>{h.note}</p>
                <small>
                  {h.createdAt.toLocaleString("en-PK", {
                    timeZone: "Asia/Karachi",
                  })}
                </small>
              </div>
            ))}
          </div>
          {(canUpdate ||
            (o.userId === u.id &&
              ["PENDING", "CONFIRMED"].includes(o.status))) &&
            transitions[o.status]?.length > 0 && (
              <ActionForm
                action={updateOrder}
                label={staff ? "Update order" : "Cancel order"}
                className="panel"
              >
                <input type="hidden" name="id" value={o.id} />
                <input type="hidden" name="staff" value={staff ? "1" : "0"} />
                {staff ? (
                  <label>
                    Next status
                    <select name="status">
                      {transitions[o.status].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <input type="hidden" name="status" value="CANCELLED" />
                )}
                {staff && (
                  <>
                    <Field label="Courier" name="carrier" />
                    <Field label="Tracking number" name="tracking" />
                    <Field label="Note" name="note" />
                  </>
                )}
              </ActionForm>
            )}
          {canRefund && (
            <ActionForm
              action={financialUpdate}
              className="panel"
              label="Record financial update"
            >
              <h3>Payment & refund records</h3>
              <input type="hidden" name="id" value={o.id} />
              <p className="muted">
                Current payment: {o.payment?.status}. Record confirmed cash
                transactions only.
              </p>
              <label>
                Operation
                <select name="operation">
                  <option value="collected">Mark COD collected</option>
                  <option value="refund">Record approved refund</option>
                </select>
              </label>
              <Field
                label="Refund amount PKR"
                name="amount"
                type="number"
                min="0"
                step="0.01"
              />
              <Field label="Refund reason" name="reason" />
            </ActionForm>
          )}
        </aside>
      </div>
    </div>
  );
}
