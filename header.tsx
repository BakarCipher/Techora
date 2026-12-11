import { StoreNavigation } from "./store-navigation";
import { ArrowUpRight } from "lucide-react";
import { db } from "@/lib/db";
import { currentUser, rolePermissions } from "@/lib/auth";
import { setting } from "@/lib/catalog";
export async function Header() {
  const [categories, user, announcement, logo] = await Promise.all([
    db.category.findMany({
      where: { parentId: null, visible: true },
      include: {
        children: { where: { visible: true }, orderBy: { position: "asc" } },
      },
      orderBy: { position: "asc" },
    }),
    currentUser(),
    setting(
      "announcement",
      "Thoughtfully selected tech. Free delivery on orders over Rs 15,000.",
    ),
    setting("brandLogo", ""),
  ]);
  const items = user
    ? await db.cartItem.findMany({
        where: { userId: user.id },
        include: {
          variant: { include: { product: { include: { images: true } } } },
        },
      })
    : [];
  const wishlist = user
    ? await db.wishlist.count({ where: { userId: user.id } })
    : 0;
  const grants = user ? await rolePermissions(user.role) : [];
  return (
    <>
      <div className="announcement">
        <span>{announcement}</span>
        <ArrowUpRight size={13} />
      </div>
      <StoreNavigation
        categories={categories}
        name={user?.name ?? null}
        staff={grants.length > 0}
        wishlist={wishlist}
        logo={logo}
        cart={items.map((i) => ({
          id: i.id,
          variantId: i.variantId,
          quantity: i.quantity,
          name: i.variant.product.name,
          variant: i.variant.name,
          price: i.variant.salePrice ?? i.variant.price,
          image: i.variant.product.images[0]?.url ?? "",
        }))}
      />
    </>
  );
}
