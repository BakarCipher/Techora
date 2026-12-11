import { db } from "./db";
export function reportRange(start?: string, end?: string) {
  const now = new Date();
  const from = start
    ? new Date(start + "T00:00:00+05:00")
    : new Date(now.getTime() - 30 * 86400000);
  const to = end ? new Date(end + "T23:59:59.999+05:00") : now;
  if (!Number.isFinite(+from) || !Number.isFinite(+to) || from > to)
    throw new Error("Invalid date range");
  return { from, to };
}
export async function salesReport(start?: string, end?: string, demo = false) {
  const { from, to } = reportRange(start, end);
  const orders = await db.order.findMany({
    where: { createdAt: { gte: from, lte: to }, demo },
    include: { items: true, payment: true, refunds: true },
    orderBy: { createdAt: "asc" },
  });
  const booked = orders.filter((o) => o.status !== "CANCELLED"),
    valid = booked.filter((o) => o.status !== "RETURNED");
  const gross = booked.reduce((s, o) => s + o.subtotal, 0),
    discounts = booked.reduce((s, o) => s + o.discount, 0);
  const returns = booked
    .filter((o) => o.status === "RETURNED")
    .reduce((s, o) => s + o.subtotal - o.discount, 0);
  // Returned merchandise has already been reversed. Do not subtract its cash refund twice.
  const refunds = valid.reduce(
    (s, o) =>
      s +
      Math.min(
        o.subtotal - o.discount,
        o.refunds.reduce((a, r) => a + r.amount, 0),
      ),
    0,
  );
  const cashRefunds = orders.reduce(
    (s, o) => s + o.refunds.reduce((a, r) => a + r.amount, 0),
    0,
  );
  const net = gross - discounts - returns - refunds,
    units = valid.reduce(
      (s, o) => s + o.items.reduce((a, i) => a + i.quantity, 0),
      0,
    );
  const daily = new Map<string, number>(),
    top = new Map<string, { name: string; units: number; revenue: number }>(),
    statuses: Record<string, number> = {};
  for (const o of orders) {
    statuses[o.status] = (statuses[o.status] ?? 0) + 1;
    if (!valid.includes(o)) continue;
    const day = o.createdAt.toLocaleDateString("en-CA", {
      timeZone: "Asia/Karachi",
    });
    const refund = Math.min(
      o.subtotal - o.discount,
      o.refunds.reduce((s, r) => s + r.amount, 0),
    );
    daily.set(day, (daily.get(day) ?? 0) + o.subtotal - o.discount - refund);
    for (const i of o.items) {
      const p = top.get(i.productId) ?? { name: i.name, units: 0, revenue: 0 };
      p.units += i.quantity;
      p.revenue += i.unitPrice * i.quantity;
      top.set(i.productId, p);
    }
  }
  const previous = await db.order.findMany({
    where: {
      demo,
      createdAt: { gte: new Date(+from - (+to - +from)), lt: from },
      status: { notIn: ["CANCELLED", "RETURNED"] },
    },
    include: { refunds: true },
  });
  const prev = previous.reduce(
    (s, o) =>
      s +
      o.subtotal -
      o.discount -
      Math.min(
        o.subtotal - o.discount,
        o.refunds.reduce((a, r) => a + r.amount, 0),
      ),
    0,
  );
  return {
    from,
    to,
    orders,
    gross,
    discounts,
    returns,
    refunds,
    cashRefunds,
    net,
    count: valid.length,
    units,
    aov: valid.length ? Math.round(net / valid.length) : 0,
    growth: prev ? ((net - prev) / prev) * 100 : null,
    daily: [...daily]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, revenue]) => ({ date, revenue: revenue / 100 })),
    top: [...top.values()].sort((a, b) => b.revenue - a.revenue),
    statuses,
  };
}
