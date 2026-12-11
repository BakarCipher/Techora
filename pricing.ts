import { db } from "./db";
export async function applyScheduledPrices() {
  const due = await db.priceSchedule.findMany({
    where: { appliedAt: null, scheduledAt: { lte: new Date() } },
    orderBy: { scheduledAt: "asc" },
    take: 100,
  });
  for (const s of due) {
    await db.$transaction(
      async (tx) => {
        const claimed = await tx.priceSchedule.updateMany({
          where: { id: s.id, appliedAt: null },
          data: { appliedAt: new Date() },
        });
        if (!claimed.count) return;
        const v = await tx.variant.findUniqueOrThrow({
          where: { id: s.variantId },
        });
        await tx.variant.update({
          where: { id: v.id },
          data: { price: s.price, salePrice: s.salePrice },
        });
        await tx.priceChange.create({
          data: {
            variantId: v.id,
            oldPrice: v.price,
            newPrice: s.price,
            actorId: s.actorId,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: s.actorId,
            action: "price.schedule.applied",
            entityId: v.id,
          },
        });
      },
      { isolationLevel: "Serializable" },
    );
  }
}
