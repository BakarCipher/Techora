import { describe, it, expect, vi, beforeEach } from "vitest";
const { findMany } = vi.hoisted(() => ({ findMany: vi.fn() }));
vi.mock("../../src/lib/db", () => ({ db: { order: { findMany } } }));
import { salesReport, reportRange } from "../../src/lib/reports";
const order = (
  status: string,
  subtotal: number,
  discount = 0,
  refunds: { amount: number }[] = [],
) => ({
  id: status,
  number: status,
  status,
  subtotal,
  discount,
  shipping: 25000,
  total: subtotal - discount + 25000,
  createdAt: new Date("2026-11-01T12:00:00Z"),
  refunds,
  items: [
    {
      productId: "p",
      name: "Product snapshot",
      quantity: 2,
      unitPrice: subtotal / 2,
    },
  ],
  payment: { method: "COD" },
});
beforeEach(() => findMany.mockReset());
describe("real report aggregation", () => {
  it("reconciles net revenue and charts without double deducting returned refunds", async () => {
    findMany
      .mockResolvedValueOnce([
        order("DELIVERED", 100000, 10000, [{ amount: 5000 }]),
        order("RETURNED", 200000, 20000, [{ amount: 180000 }]),
        order("CANCELLED", 400000),
      ])
      .mockResolvedValueOnce([]);
    const r = await salesReport("2026-11-01", "2026-11-02", true);
    expect(r.gross).toBe(300000);
    expect(r.discounts).toBe(30000);
    expect(r.returns).toBe(180000);
    expect(r.refunds).toBe(5000);
    expect(r.net).toBe(85000);
    expect(r.daily.reduce((s, d) => s + d.revenue * 100, 0)).toBe(r.net);
    expect(r.count).toBe(1);
    expect(r.units).toBe(2);
    expect(r.aov).toBe(85000);
    expect(findMany.mock.calls[0][0].where.demo).toBe(true);
  });
  it("excludes demo data by default and handles empty periods", async () => {
    findMany.mockResolvedValue([]);
    const r = await salesReport();
    expect(r.net).toBe(0);
    expect(r.aov).toBe(0);
    expect(r.growth).toBeNull();
    expect(findMany.mock.calls[0][0].where.demo).toBe(false);
  });
  it("uses inclusive Pakistan calendar days and rejects reversed ranges", () => {
    const r = reportRange("2026-11-01", "2026-11-01");
    expect(r.from.toISOString()).toBe("2026-10-31T19:00:00.000Z");
    expect(r.to.toISOString()).toBe("2026-11-01T18:59:59.999Z");
    expect(() => reportRange("2026-11-03", "2026-11-01")).toThrow();
  });
});
