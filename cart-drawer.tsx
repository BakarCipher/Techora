/* eslint-disable @next/next/no-img-element -- Local optimized product assets and validated browser-loaded media. */
"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { ShoppingBag, X, ArrowUpRight, ShieldCheck } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { money } from "@/lib/money";
import { MutationForm } from "./mutation-form";
export type CartItem = {
  id: string;
  variantId: string;
  quantity: number;
  name: string;
  variant: string;
  price: number;
  image: string;
};
export function CartDrawer({
  items,
  signedIn,
  open,
  onOpenChange,
  triggerRef,
}: {
  items: CartItem[];
  signedIn: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  triggerRef?: (node: HTMLButtonElement | null) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
  }, [open]);
  useEffect(
    () => () => {
      dialog.current?.close();
    },
    [],
  );
  const count = items.reduce((s, i) => s + i.quantity, 0);
  const close = () => onOpenChange(false);
  return (
    <>
      <button
        type="button"
        ref={triggerRef}
        id="nav-trigger-cart"
        className="nav-icon cart-trigger"
        aria-label={"Shopping bag, " + count + " items"}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="cart-panel"
        onClick={() => onOpenChange(!open)}
      >
        <ShoppingBag size={21} />
        <span className="cart-count">{count}</span>
      </button>
      <dialog
        ref={dialog}
        id="cart-panel"
        className="cart-dialog"
        aria-labelledby="bag-title"
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <motion.div
          className="drawer-inner"
          initial={false}
          animate={{ x: open ? 0 : reduced ? 0 : 35, opacity: open ? 1 : 0 }}
          transition={{ duration: reduced ? 0 : 0.18 }}
          onAnimationComplete={() => {
            if (!open) dialog.current?.close();
          }}
          inert={!open}
        >
          <div className="overlay-heading">
            <div>
              <p className="eyebrow blue">YOUR NEXT UPGRADES</p>
              <h2 id="bag-title">
                The good stuff. <span>({count})</span>
              </h2>
            </div>
            <button
              type="button"
              className="nav-icon"
              aria-label="Close bag"
              onClick={close}
            >
              <X size={22} />
            </button>
          </div>
          {!signedIn ? (
            <div className="drawer-empty">
              <ShoppingBag size={42} strokeWidth={1} />
              <h3>Good things are worth saving.</h3>
              <p>Sign in to keep your upgrades with you, across devices.</p>
              <Link className="button primary" href="/account" onClick={close}>
                Sign in to Techora <ArrowUpRight size={17} />
              </Link>
            </div>
          ) : !items.length ? (
            <div className="drawer-empty">
              <ShoppingBag size={42} strokeWidth={1} />
              <h3>Room for something great.</h3>
              <p>Your bag is empty. Let’s find your next everyday essential.</p>
              <Link className="button primary" href="/products" onClick={close}>
                Explore the collection <ArrowUpRight size={17} />
              </Link>
            </div>
          ) : (
            <>
              <div className="drawer-items">
                {items.map((i) => (
                  <article className="drawer-item" key={i.id}>
                    <img src={i.image} alt={i.name} width={88} height={100} />
                    <div>
                      <strong>{i.name}</strong>
                      <p>
                        {i.variant} · Quantity {i.quantity}
                      </p>
                      <span>{money(i.price * i.quantity)}</span>
                    </div>
                    <MutationForm operation="cart" className="drawer-remove">
                      <input
                        name="variantId"
                        type="hidden"
                        value={i.variantId}
                      />
                      <input name="quantity" type="hidden" value="0" />
                      <button
                        className="nav-icon"
                        aria-label={"Remove " + i.name}
                      >
                        <X size={16} />
                      </button>
                    </MutationForm>
                  </article>
                ))}
              </div>
              <div className="drawer-checkout">
                <div className="drawer-total">
                  <span>Subtotal</span>
                  <strong>
                    {money(items.reduce((s, i) => s + i.price * i.quantity, 0))}
                  </strong>
                </div>
                <p className="muted">
                  Shipping and eligible offers calculated at checkout.
                </p>
                <Link
                  href="/checkout"
                  className="button primary"
                  onClick={close}
                >
                  Continue to checkout <ArrowUpRight size={18} />
                </Link>
                <Link href="/cart" className="button outline" onClick={close}>
                  Review your bag
                </Link>
                <p className="drawer-secure">
                  <ShieldCheck size={15} /> Secure checkout · Cash on Delivery
                </p>
              </div>
            </>
          )}
        </motion.div>
      </dialog>
    </>
  );
}
