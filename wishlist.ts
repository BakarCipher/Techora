import "server-only";
import { cache } from "react";
import { currentUser } from "./auth";
import { db } from "./db";
export const savedProductIds = cache(async () => {
  const user = await currentUser();
  if (!user) return new Set<string>();
  const items = await db.wishlist.findMany({
    where: { userId: user.id },
    select: { productId: true },
  });
  return new Set(items.map((i) => i.productId));
});
