import { describe, it, expect } from "vitest";
import { totals, canTransition, money } from "../../src/lib/money";
describe("server money calculations", () => {
  it("uses integer minor units and adds shipping", () =>
    expect(totals(100000, 10000)).toEqual({
      subtotal: 100000,
      discount: 10000,
      shipping: 25000,
      total: 115000,
    }));
  it("never creates a negative total", () =>
    expect(totals(100000, 999999).total).toBe(25000));
  it("waives shipping above threshold", () =>
    expect(totals(1500000, 0).shipping).toBe(0));
  it("honors free shipping promotions", () =>
    expect(totals(500000, 0, true).total).toBe(500000));
  it("rejects fractional or negative amounts", () => {
    expect(() => totals(-1, 0)).toThrow();
    expect(() => totals(1.5, 0)).toThrow();
    expect(() => totals(5000, -1)).toThrow();
  });
  it("formats PKR from minor units", () =>
    expect(money(199900)).toContain("1,999"));
  it("preserves paisa in displayed prices", () =>
    expect(money(199950)).toContain("1,999.5"));
});
describe("order lifecycle", () => {
  it("allows controlled fulfillment transitions", () => {
    expect(canTransition("PENDING", "CONFIRMED")).toBe(true);
    expect(canTransition("PROCESSING", "SHIPPED")).toBe(true);
  });
  it("prevents skipping fulfillment or restoring cancelled orders", () => {
    expect(canTransition("PENDING", "DELIVERED")).toBe(false);
    expect(canTransition("CANCELLED", "PENDING")).toBe(false);
    expect(canTransition("RETURNED", "RETURNED")).toBe(false);
  });
});
