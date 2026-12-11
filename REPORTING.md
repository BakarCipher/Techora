# Reporting definitions

Money is stored as integer paisa and displayed in PKR. Reports use the order’s immutable unit-price snapshot, subtotal, discount, shipping, and total; current catalog prices never revalue historical sales.

- The date range selects order creation timestamps, including the entire start/end date in Asia/Karachi (UTC+05:00).
- Gross merchandise sales: sum of non-cancelled order subtotals, including subsequently returned orders; excludes shipping.
- Discounts: discounts on the same non-cancelled orders.
- Returns: net merchandise value (subtotal minus discount) of returned orders.
- Refund adjustment: recorded refunds on non-returned orders, capped at each order’s net merchandise value. Returned-order refunds are not subtracted twice. Shipping-only attribution is not modeled separately.
- Net merchandise sales: gross minus discounts minus returns minus refund adjustments.
- Eligible order count/units: excludes cancelled and returned orders.
- Average order value: net merchandise sales divided by eligible order count, rounded to paisa.
- Daily chart: eligible order merchandise value minus its refund adjustment, grouped by Pakistan date. Its sum matches net sales.
- Product/category/brand tables: gross item revenue and units before order-level discount allocation; do not expect gross item revenue to equal net merchandise sales.
- Previous period: same duration immediately preceding the selected range. No comparison is displayed when prior net sales are zero.
- Customer repeat purchase rate: customers with more than one eligible lifetime order divided by the selected demo/production customer population. New customers uses the report range; lifetime measures are explicitly labeled.
- Inventory valuation: current stock multiplied by current regular retail price. This is not cost valuation or accounting inventory turnover; supplier cost and cost-of-goods records are not implemented.
- Promotion attribution: current eligible orders bearing the applied coupon or automatic promotion name, their discounts, and order totals including shipping. It measures attributed order value, not incremental lift.

Reports are order-cohort sales reports, not cash-basis financial statements: pending unpaid COD orders contribute booked sales; a refund changes the original order’s cohort when the report is rerun. Refund-date cash reporting and immutable accounting-period ledgers are future work. Refunds are recorded offline transactions, not automatic money transfers.

Demo orders are excluded from production reports and can be inspected only by selecting Demo data. Seed revenue is never presented as production revenue. CSV/PDF exports query the same report function as the dashboard.
