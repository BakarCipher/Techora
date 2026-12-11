"use client";
import Link from "next/link";
import { Submit } from "./forms";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  LayoutDashboard,
  Package,
  Tags,
  Layers3,
  ShoppingBag,
  Users,
  TicketPercent,
  PanelsTopLeft,
  MessageSquare,
  ChartNoAxesCombined,
  ShieldCheck,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  ArrowUpRight,
  Search,
  ChevronRight,
  Zap,
  Settings2,
  Image,
  LogOut,
} from "lucide-react";
import { QueryForm } from "./query-form";
import { logout } from "@/app/actions";
const links = [
  ["", "Overview", "reports", LayoutDashboard],
  ["products", "Products", "products", Package],
  ["orders", "Orders", "orders", ShoppingBag],
  ["inventory", "Inventory", "inventory", Layers3],
  ["promotions", "Deals & promotions", "promotions", TicketPercent],
  ["reports", "Reports & analytics", "reports", ChartNoAxesCombined],
  ["pricing", "Pricing & bulk updates", "pricing.manage", Tags],
  ["categories", "Categories & brands", "products", Settings2],
  ["content", "Store content", "content", PanelsTopLeft],
  ["studio", "Banners & campaigns", "content", Image],
  ["reviews", "Customer reviews", "products", MessageSquare],
  ["users", "Administrator", "users", Users],
  ["audit", "Activity logs", "audit.view", ShieldCheck],
] as const;
export function AdminShell({
  children,
  grants,
  name,
}: {
  children: React.ReactNode;
  grants: string[];
  name: string;
}) {
  const [collapsed, setCollapsed] = useState(false),
    [mobile, setMobile] = useState(false);
  const pathname = usePathname();
  const search = useSearchParams();
  const route = pathname + "?" + search.toString();
  const [openedAt, setOpenedAt] = useState(route);
  const mobileOpen = mobile && openedAt === route;
  const dialog = useRef<HTMLDialogElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const stored = localStorage.getItem("techora.sidebar");
    if (stored === "collapsed") requestAnimationFrame(() => setCollapsed(true));
  }, []);
  useEffect(() => {
    const d = dialog.current;
    if (mobileOpen && !d?.open) d?.showModal();
    else if (!mobileOpen && d?.open) d.close();
    return () => {
      if (d?.open) d.close();
    };
  }, [mobileOpen]);
  const close = () => setMobile(false);
  const selected = links.find(([path]) =>
    path ? pathname.startsWith("/admin/" + path) : pathname === "/admin",
  );
  const title = selected?.[1] ?? "Store management";
  const navigation = (
    <>
      <Link href="/admin" className="admin-brand">
        <span>
          <Zap size={20} fill="currentColor" />
        </span>
        <strong>
          techora<span>.</span>
        </strong>
        <small>STUDIO</small>
      </Link>
      <div className="admin-workspace-label">
        <span className="workspace-dot" /> STORE WORKSPACE
      </div>
      <nav aria-label="Administration">
        {links
          .filter(([, , permission]) => grants.includes(permission))
          .map(([path, label, , Icon], i) => (
            <Link
              key={path}
              href={"/admin/" + path}
              title={collapsed ? label : undefined}
              aria-label={label}
              className={
                (
                  path
                    ? pathname === "/admin/" + path ||
                      pathname.startsWith("/admin/" + path + "/")
                    : pathname === "/admin"
                )
                  ? "is-active"
                  : ""
              }
              aria-current={
                (path ? pathname === "/admin/" + path : pathname === "/admin")
                  ? "page"
                  : undefined
              }
              onClick={close}
            >
              <Icon size={19} strokeWidth={1.6} />
              <span>{label}</span>
              {i === 0 && <span className="sidebar-active-dot" />}
            </Link>
          ))}
      </nav>
      <div className="admin-sidebar-bottom">
        <Link href="/" onClick={close}>
          <ArrowUpRight size={19} />
          <span>View storefront</span>
        </Link>
        <form action={logout}>
          <Submit variant="ghost" className="sidebar-logout">
            <LogOut size={18} />
            <span>Sign out</span>
          </Submit>
        </form>
        <div className="sidebar-profile">
          <span className="admin-avatar">{name.slice(0, 1)}</span>
          <div>
            <strong>{name}</strong>
            <small>{"Super Admin"}</small>
          </div>
        </div>
      </div>
    </>
  );
  return (
    <div
      className={
        "admin-shell studio-shell" + (collapsed ? " is-collapsed" : "")
      }
    >
      <motion.aside
        id="admin-sidebar"
        className="admin-sidebar studio-sidebar"
        animate={{ width: collapsed ? 84 : 258 }}
        transition={{ duration: reduced ? 0 : 0.22 }}
      >
        {navigation}
        <button
          className="sidebar-collapse"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          aria-controls="admin-sidebar"
          onClick={() =>
            setCollapsed((value) => {
              localStorage.setItem(
                "techora.sidebar",
                value ? "expanded" : "collapsed",
              );
              return !value;
            })
          }
        >
          {collapsed ? (
            <PanelLeftOpen size={18} />
          ) : (
            <PanelLeftClose size={18} />
          )}
        </button>
      </motion.aside>
      <div className="admin-workspace">
        <header className="admin-topbar">
          <div className="admin-breadcrumb">
            <button
              className="nav-icon admin-mobile-trigger"
              aria-label="Open admin navigation"
              aria-expanded={mobileOpen}
              onClick={() => {
                setOpenedAt(route);
                setMobile(!mobileOpen);
              }}
            >
              <Menu size={22} />
            </button>
            <LayoutDashboard size={16} />
            <span>Workspace</span>
            <ChevronRight size={14} />
            <strong>{title}</strong>
          </div>
          <div className="admin-topbar-actions">
            {(grants.includes("products") || grants.includes("inventory")) && (
              <QueryForm
                action={
                  grants.includes("products")
                    ? "/admin/products"
                    : "/admin/inventory"
                }
                className="admin-search"
              >
                <Search size={16} />
                <input
                  name="q"
                  aria-label="Search store management"
                  placeholder="Search your store…"
                />
                <kbd>↵</kbd>
              </QueryForm>
            )}
            <Link href="/" className="admin-view-store">
              View store
              <ArrowUpRight size={15} />
            </Link>
            <Link
              href="/account"
              className="admin-avatar"
              aria-label="Your account"
            >
              {name.slice(0, 1)}
            </Link>
          </div>
        </header>
        <div className="admin-content">{children}</div>
        <div className="admin-workspace-footer">
          <span>Techora Studio</span>
          <span>Thoughtfully built. Fully in your control.</span>
        </div>
      </div>
      <dialog
        ref={dialog}
        className="admin-mobile-dialog"
        aria-label="Admin navigation"
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="admin-sidebar mobile-studio-sidebar">
          <button
            className="nav-icon admin-mobile-close"
            aria-label="Close admin navigation"
            onClick={close}
          >
            <X size={22} />
          </button>
          {navigation}
        </div>
      </dialog>
    </div>
  );
}

