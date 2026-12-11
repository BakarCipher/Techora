"use client";
/* eslint-disable @next/next/no-img-element -- Store media is browser-loaded and never fetched through an arbitrary server proxy. */
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useIsPresent,
  type HTMLMotionProps,
} from "motion/react";
import {
  Search,
  Heart,
  User,
  ArrowUpRight,
  Zap,
  ChevronDown,
  Menu,
  X,
  ArrowRight,
  ShoppingBag,
} from "lucide-react";
import { CartDrawer, type CartItem } from "./cart-drawer";
type Category = {
  id: string;
  name: string;
  slug: string;
  image: string;
  children: { id: string; name: string; slug: string }[];
};
type Props = {
  categories: Category[];
  name: string | null;
  wishlist: number;
  cart: CartItem[];
  logo: string;
  staff: boolean;
};
export function StoreNavigation({
  categories,
  name,
  wishlist,
  cart,
  logo,
  staff,
}: Props) {
  const [active, setActive] = useState<string | null>(null);
  const [keyboardTarget, setKeyboardTarget] = useState<string | null>(null);
  const pathname = usePathname();
  const params = useSearchParams();
  const route = pathname + "?" + params.toString();
  const [openRoute, setOpenRoute] = useState(route);
  const router = useRouter();
  const reduced = useReducedMotion();
  // Derive visibility from the route, so a navigation dismisses overlays before effects run.
  const visible = openRoute === route ? active : null;
  const dismiss = (restore = false) => {
    if (restore && active)
      document.getElementById("nav-trigger-" + active)?.focus();
    setActive(null);
  };
  const toggle = (id: string) => {
    setKeyboardTarget(null);
    setOpenRoute(route);
    setActive(visible === id ? null : id);
  };
  useEffect(() => {
    if (!visible) return;
    const outside = (e: PointerEvent) => {
      if (visible === "cart" || visible === "mobile") return;
      const panel = document.getElementById("nav-panel-" + visible),
        trigger = document.getElementById("nav-trigger-" + visible);
      if (
        !panel?.contains(e.target as Node) &&
        !trigger?.contains(e.target as Node)
      )
        setActive(null);
    };
    const escape = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        document.getElementById("nav-trigger-" + visible)?.focus();
        setActive(null);
      }
    };
    const origin = { x: window.scrollX, y: window.scrollY };
    const scroll = () => {
      // Ignore a queued scroll event from before this panel opened.
      if (
        visible !== "mobile" &&
        visible !== "cart" &&
        (window.scrollX !== origin.x || window.scrollY !== origin.y)
      )
        setActive(null);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
      window.removeEventListener("scroll", scroll);
    };
  }, [visible]);
  const trigger = (id: string) => ({
    id: "nav-trigger-" + id,
    "aria-expanded": visible === id,
    "aria-controls": `nav-panel-${id}`,
    onClick: () => toggle(id),
    onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setOpenRoute(route);
        setKeyboardTarget(id);
        setActive(id);
      }
    },
  });
  const panelKeys = (e: KeyboardEvent<HTMLElement>) => {
    if (
      !["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key) ||
      e.target instanceof HTMLInputElement
    )
      return;
    const links = Array.from(
      e.currentTarget.querySelectorAll<HTMLElement>("a,button,input"),
    );
    const current = links.indexOf(document.activeElement as HTMLElement);
    e.preventDefault();
    const index =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? links.length - 1
          : (current + (e.key === "ArrowUp" ? -1 : 1) + links.length) %
            links.length;
    links[index]?.focus();
  };
  const onNavigate = () => dismiss();
  const selected = categories.find((c) => c.id === visible);
  return (
    <header
      className="header store-header"
      onBlur={(e) => {
        if (
          e.relatedTarget &&
          !e.currentTarget.contains(e.relatedTarget as Node) &&
          visible !== "cart" &&
          visible !== "mobile"
        )
          dismiss();
      }}
    >
      <div className="header-main wrap">
        <button
          className="nav-icon mobile-menu-trigger"
          aria-label={
            visible === "mobile" ? "Close navigation" : "Open navigation"
          }
          {...trigger("mobile")}
        >
          {visible === "mobile" ? <X size={22} /> : <Menu size={22} />}
        </button>
        <Link href="/" className="logo" onClick={onNavigate}>
          {logo ? (
            <img src={logo} alt="Techora" width={145} height={40} />
          ) : (
            <>
              <span className="logo-symbol">
                <Zap size={23} fill="currentColor" />
              </span>
              techora<span className="logo-dot">.</span>
            </>
          )}
        </Link>
        <nav className="desktop-primary-nav" aria-label="Main navigation">
          <Link href="/products" onClick={onNavigate}>
            Shop all
          </Link>
          {categories.map((c) => (
            <button key={c.id} className="nav-trigger" {...trigger(c.id)}>
              {c.name.replace(" Accessories", "")}
              <ChevronDown size={13} />
            </button>
          ))}
        </nav>
        <div className="header-actions">
          <button
            className="nav-icon"
            aria-label="Search products"
            {...trigger("search")}
          >
            <Search size={21} />
          </button>
          <Link
            href="/account/wishlist"
            onClick={onNavigate}
            className="nav-icon wishlist-nav"
            aria-label={`Wishlist, ${wishlist} items`}
          >
            <Heart size={21} />
            {wishlist > 0 && <span className="nav-count">{wishlist}</span>}
          </Link>
          <button
            className="nav-icon"
            aria-label="Your account"
            {...trigger("account")}
          >
            <User size={21} />
          </button>
          <CartDrawer
            open={visible === "cart"}
            onOpenChange={(open) => (open ? toggle("cart") : dismiss())}
            items={cart}
            signedIn={!!name}
          />
        </div>
      </div>
      <AnimatePresence mode="wait">
        {selected && (
          <NavigationPanel
            key={selected.id}
            autoFocusFirst={keyboardTarget === selected.id}
            id={`nav-panel-${selected.id}`}
            className="navigation-panel mega-panel"
            initial={{ opacity: 0, y: reduced ? 0 : -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduced ? 0 : -6 }}
            transition={{ duration: 0.16 }}
            onKeyDown={panelKeys}
          >
            <div className="wrap mega-layout">
              <div className="mega-intro">
                <p className="eyebrow">A BETTER EVERYDAY STARTS HERE</p>
                <h2>{selected.name}</h2>
                <Link
                  href={"/products?category=" + selected.slug}
                  onClick={onNavigate}
                  className="text-link"
                >
                  Explore the collection <ArrowUpRight size={16} />
                </Link>
              </div>
              <nav className="mega-links" aria-label={selected.name}>
                {selected.children.map((c) => (
                  <Link
                    key={c.id}
                    href={"/products?category=" + c.slug}
                    onClick={onNavigate}
                  >
                    {c.name}
                    <ArrowUpRight size={15} />
                  </Link>
                ))}
              </nav>
              <Link
                className="mega-feature"
                href={"/products?category=" + selected.slug}
                onClick={onNavigate}
              >
                <img src={selected.image} alt="" width={250} height={180} />
                <span>
                  Consider your setup, upgraded. <ArrowRight size={16} />
                </span>
              </Link>
            </div>
          </NavigationPanel>
        )}
        {visible === "account" && (
          <NavigationPanel
            key="account"
            autoFocusFirst={keyboardTarget === "account"}
            id="nav-panel-account"
            className="navigation-panel account-panel"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            onKeyDown={panelKeys}
          >
            <p className="eyebrow">YOUR TECHORA</p>
            <h3>
              {name
                ? `Hello, ${name.split(" ")[0]}.`
                : "Make yourself at home."}
            </h3>
            <Link href="/account" onClick={onNavigate}>
              {name ? "Account & orders" : "Sign in"}
              <ArrowUpRight size={16} />
            </Link>
            <Link href="/account/wishlist" onClick={onNavigate}>
              Your wishlist
              <Heart size={16} />
            </Link>
            {staff && (
              <Link href="/admin" onClick={onNavigate}>
                Store management
                <ArrowUpRight size={16} />
              </Link>
            )}
          </NavigationPanel>
        )}
        {visible === "search" && (
          <NavigationPanel
            key="search"
            autoFocusFirst={keyboardTarget === "search"}
            id="nav-panel-search"
            className="navigation-panel search-panel"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
          >
            <div className="wrap">
              <p className="eyebrow">WHAT’S YOUR NEXT UPGRADE?</p>
              <form
                className="search search-expanded"
                onSubmit={(e) => {
                  e.preventDefault();
                  const query = String(
                    new FormData(e.currentTarget).get("q") ?? "",
                  );
                  dismiss();
                  router.push("/products?q=" + encodeURIComponent(query));
                }}
              >
                <Search size={24} />
                <input
                  autoFocus
                  name="q"
                  aria-label="Search catalog"
                  placeholder="Headphones, keyboards, the good stuff…"
                />
                <button className="nav-icon" aria-label="Submit search">
                  <ArrowRight size={23} />
                </button>
              </form>
              <div className="search-quick-links">
                <span>Explore</span>
                {categories.map((c) => (
                  <Link
                    key={c.id}
                    href={"/products?category=" + c.slug}
                    onClick={onNavigate}
                  >
                    {c.name}
                  </Link>
                ))}
              </div>
            </div>
          </NavigationPanel>
        )}
      </AnimatePresence>
      <MobileNavigation
        open={visible === "mobile"}
        categories={categories}
        close={() => dismiss(true)}
      />
    </header>
  );
}
function MobileNavigation({
  open,
  categories,
  close,
}: {
  open: boolean;
  categories: Category[];
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog?.open) dialog?.showModal();
    else if (!open && dialog?.open) dialog.close();
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, [open]);
  return (
    <dialog
      ref={ref}
      id="nav-panel-mobile"
      className="mobile-navigation-dialog"
      aria-label="Mobile navigation"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <NavigationPanel
        className="mobile-navigation-content"
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
      >
        <div className="overlay-heading">
          <span className="logo">techora.</span>
          <button
            className="nav-icon"
            aria-label="Close navigation"
            onClick={close}
          >
            <X size={22} />
          </button>
        </div>
        <Link href="/products" className="mobile-nav-all" onClick={close}>
          Explore everything
          <ArrowUpRight size={22} />
        </Link>
        {categories.map((c) => (
          <div className="mobile-category-group" key={c.id}>
            <Link href={"/products?category=" + c.slug} onClick={close}>
              {c.name}
              <ArrowUpRight size={19} />
            </Link>
            <div>
              {c.children.map((child) => (
                <Link
                  key={child.id}
                  href={"/products?category=" + child.slug}
                  onClick={close}
                >
                  {child.name}
                </Link>
              ))}
            </div>
          </div>
        ))}
        <div className="mobile-navigation-bottom">
          <Link href="/account" onClick={close}>
            <User size={18} /> Your account
          </Link>
          <Link href="/account/wishlist" onClick={close}>
            <Heart size={18} /> Your wishlist
          </Link>
          <Link href="/cart" onClick={close}>
            <ShoppingBag size={18} /> Shopping bag
          </Link>
        </div>
      </NavigationPanel>
    </dialog>
  );
}

function NavigationPanel({
  children,
  autoFocusFirst = false,
  ...props
}: HTMLMotionProps<"div"> & { autoFocusFirst?: boolean }) {
  const present = useIsPresent();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!autoFocusFirst || !present) return;
    const frame = requestAnimationFrame(() =>
      panel.current
        ?.querySelector<HTMLElement>("a,button,input")
        ?.focus({ preventScroll: true }),
    );
    return () => cancelAnimationFrame(frame);
  }, [autoFocusFirst, present]);
  return (
    <motion.div
      {...props}
      ref={panel}
      inert={!present}
      aria-hidden={!present || undefined}
      style={{ ...props.style, pointerEvents: present ? "auto" : "none" }}
    >
      {children}
    </motion.div>
  );
}
