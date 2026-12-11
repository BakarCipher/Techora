export const money = (amount: number) =>
  new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount / 100);
export function totals(
  subtotal: number,
  discount: number,
  freeShipping = false,
) {
  if (
    !Number.isSafeInteger(subtotal) ||
    subtotal < 0 ||
    !Number.isSafeInteger(discount) ||
    discount < 0
  )
    throw new Error("Invalid money");
  const shipping = freeShipping || subtotal >= 1500000 ? 0 : 25000;
  const safeDiscount = Math.min(discount, subtotal);
  return {
    subtotal,
    discount: safeDiscount,
    shipping,
    total: subtotal - safeDiscount + shipping,
  };
}
export const transitions: Record<string, string[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "RETURNED"],
  DELIVERED: ["RETURNED"],
  CANCELLED: [],
  RETURNED: [],
};
export function canTransition(from: string, to: string) {
  return transitions[from]?.includes(to) ?? false;
}
