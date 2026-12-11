/* eslint-disable @next/next/no-img-element -- Local optimized product assets and validated browser-loaded media. */
import Link from "next/link";
import { ArrowUpRight, Heart, ShoppingBag, Star } from "lucide-react";
import type { CatalogProduct } from "@/lib/catalog";
import { savedProductIds } from "@/lib/wishlist";
import { money } from "@/lib/money";
import { Button } from "./ui/button";
import { MutationForm } from "./mutation-form";
import { ProductSurface } from "./product-surface";
export async function ProductCard({ product: p }: { product: CatalogProduct }) {
  const v = [...p.variants].sort(
    (a, b) => (a.salePrice ?? a.price) - (b.salePrice ?? b.price),
  )[0];
  if (!v) return null;
  const saved = (await savedProductIds()).has(p.id);
  const rating = p.reviews.length
    ? p.reviews.reduce((s, r) => s + r.rating, 0) / p.reviews.length
    : 0;
  const onSale = v.salePrice !== null && v.salePrice < v.price;
  return (
    <ProductSurface>
      <div className="product-visual">
        <Link href={"/products/" + p.slug} className="product-image-link">
          <img
            src={p.images[0]?.url || "/products/headphones.svg"}
            alt={p.images[0]?.alt || p.name}
            width={400}
            height={400}
            loading="lazy"
          />
        </Link>
        {(onSale || p.featured) && (
          <span className={"product-badge" + (onSale ? " sale-badge" : "")}>
            {onSale
              ? "-" + Math.round((1 - (v.salePrice ?? 0) / v.price) * 100) + "%"
              : "THE TECHORA EDIT"}
          </span>
        )}
        <MutationForm
          operation="wishlist"
          className="wish-form"
          success="Wishlist updated"
        >
          <input type="hidden" name="productId" value={p.id} />
          <Button
            size="icon"
            variant="ghost"
            className={"wishlist-button" + (saved ? " is-saved" : "")}
            aria-label={"Toggle wishlist for " + p.name}
            aria-pressed={saved}
          >
            <Heart size={18} fill={saved ? "currentColor" : "none"} />
          </Button>
        </MutationForm>
      </div>
      <div className="product-info">
        <div className="product-meta">
          <span>{p.brand.name}</span>
          {rating > 0 && (
            <span className="rating">
              <Star size={12} fill="currentColor" />
              {rating.toFixed(1)} <small>({p.reviews.length})</small>
            </span>
          )}
        </div>
        <Link href={"/products/" + p.slug}>
          <h3>{p.name}</h3>
        </Link>
        <p
          className={"product-availability" + (!v.stock ? " unavailable" : "")}
        >
          <span />
          {v.stock
            ? v.stock <= v.lowStock
              ? "Only " + v.stock + " left in stock"
              : "In stock · Ready for your everyday"
            : "Currently out of stock"}
        </p>
        <div className="product-bottom">
          <div className="product-price">
            <strong>{money(v.salePrice ?? v.price)}</strong>
            {onSale && <del>{money(v.price)}</del>}
          </div>
          <MutationForm operation="cart" success="Added to your bag">
            <input type="hidden" name="variantId" value={v.id} />
            <input type="hidden" name="quantity" value="1" />
            <input type="hidden" name="add" value="1" />
            <Button
              size="icon"
              variant="secondary"
              disabled={!v.stock}
              aria-label={"Add " + p.name + " to cart"}
            >
              <ShoppingBag size={17} />
            </Button>
          </MutationForm>
        </div>
      </div>
    </ProductSurface>
  );
}
export function SectionHeading({
  eyebrow,
  title,
  href = "/products",
  link = "Explore the collection",
}: {
  eyebrow: string;
  title: string;
  href?: string;
  link?: string;
}) {
  return (
    <div className="section-heading">
      <div>
        <p className="eyebrow blue">{eyebrow}</p>
        <h2>{title}</h2>
      </div>
      <Link className="text-link" href={href}>
        {link}
        <ArrowUpRight size={17} />
      </Link>
    </div>
  );
}
