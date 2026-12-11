// Shared permission vocabulary; the database holds the editable grants.
export const permissionDefinitions = {
  "users.view": "View all user accounts and account details",
  "users.create": "Create customer accounts",
  "users.block": "Block or suspend accounts",
  "users.unblock": "Reactivate accounts",
  "staff.create": "Create staff accounts",
  "staff.update": "Edit staff identities, roles and temporary credentials",
  "staff.disable": "Disable staff access",
  "audit.view": "Read administrative audit history",
  "products.view": "View the product catalog",
  "products.create": "Create or duplicate products",
  "products.update": "Edit products, categories and brands",
  "products.delete": "Archive products or delete empty categories",
  "pricing.manage": "Change and schedule prices",
  "promotions.manage": "Manage deals and coupons",
  "inventory.manage": "Adjust stock and view inventory reports",
  "orders.view": "View orders and fulfillment information",
  "orders.update": "Process orders and shipments",
  "customers.view": "View customer order information",
  "support.view": "View support contacts and order inquiries",
  "refunds.manage": "Record confirmed collection and refunds",
  "reports.view": "View sales and product performance",
  "reports.export": "Download sales reports",
  "settings.manage": "Manage store content and settings",
} as const;
export type PermissionCode = keyof typeof permissionDefinitions;
export const permissionAliases: Record<string, PermissionCode> = {
  products: "products.view",
  inventory: "inventory.manage",
  orders: "orders.view",
  customers: "customers.view",
  content: "settings.manage",
  promotions: "promotions.manage",
  reports: "reports.view",
  users: "users.view",
};
export const defaultRoleGrants: Record<string, PermissionCode[]> = {
  ADMIN: Object.keys(permissionDefinitions) as PermissionCode[],
};
export function navigationGrants(grants: string[]) {
  return [
    ...grants.filter((g) => g.includes(".")),
    ...Object.entries(permissionAliases)
      .filter(([, fine]) => grants.includes(fine))
      .map(([coarse]) => coarse),
  ];
}
