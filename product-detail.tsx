"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { MutationForm } from "./mutation-form";
import { Heart } from "lucide-react";
import { Button } from "./ui/button";
import { money } from "@/lib/money";
import { Submit } from "./forms";
import type { CatalogProduct } from "@/lib/catalog";
export function ProductDetail({
  product: p,
  saved = false,
}: {
  product: CatalogProduct;
  saved?: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [variant, setVariant] = useState(
    [...p.variants].sort(
      (a, b) => (a.salePrice ?? a.price) - (b.salePrice ?? b.price),
    )[0]?.id,
  );
  const v = p.variants.find((x) => x.id === variant);
  return (
    <div className="detail-grid">
      <div>
        <div className="detail-image">
          <AnimatePresence mode="wait">
            <motion.img
              key={index}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              src={p.images[index]?.url}
              alt={p.images[index]?.alt || p.name}
              width="650"
              height="580"
            />
          </AnimatePresence>
        </div>
        <div className="thumbnails">
          {p.images.map((i, n) => (
            <button
              key={i.id}
              onClick={() => setIndex(n)}
              aria-label={"View image " + (n + 1)}
              aria-pressed={index === n}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={i.url} alt="" width="80" height="80" />
            </button>
          ))}
        </div>
      </div>
      <div className="detail-copy">
        <p className="eyebrow blue">
          {p.brand.name} / {p.category.name}
        </p>
        <h1>{p.name}</h1>
        <p className="detail-price">
          {money(v?.salePrice ?? v?.price ?? 0)}{" "}
          {v?.salePrice && <del>{money(v.price)}</del>}
        </p>
        <p>{p.description}</p>
        <MutationForm
          operation="cart"
          success="Added to your bag"
          className="form"
        >
          <label>
            Choose your variant
            <select
              name="variantId"
              value={variant}
              onChange={(e) => setVariant(e.target.value)}
            >
              {p.variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} — {money(v.salePrice ?? v.price)}
                </option>
              ))}
            </select>
          </label>
          <p className={v?.stock ? "success" : "error"}>
            {v?.stock
              ? `${v.stock} available · Ready for your next upgrade`
              : "Currently out of stock"}
          </p>
          <label>
            Quantity
            <input
              type="number"
              name="quantity"
              min="1"
              max={Math.min(v?.stock ?? 1, 99)}
              defaultValue="1"
              required
            />
          </label>
          <input type="hidden" name="add" value="1" />
          {v?.stock ? (
            <Submit>Add to bag ↗</Submit>
          ) : (
            <button className="button primary" disabled>
              Out of stock
            </button>
          )}
        </MutationForm>
        <MutationForm operation="wishlist" success="Wishlist updated">
          <input type="hidden" name="productId" value={p.id} />
          <Button variant="outline" aria-pressed={saved}>
            <Heart size={17} fill={saved ? "currentColor" : "none"} />
            {saved ? "Saved to your wishlist" : "Save to wishlist"}
          </Button>
        </MutationForm>
        <div className="detail-facts">
          <p>
            <strong>SKU</strong> {v?.sku}
          </p>
          <p>
            <strong>Warranty</strong> {p.warranty}
          </p>
          <p>
            <strong>Compatibility</strong> {p.compatibility}
          </p>
          <p>
            <strong>Payment</strong> Cash on Delivery
          </p>
        </div>
      </div>
    </div>
  );
}
