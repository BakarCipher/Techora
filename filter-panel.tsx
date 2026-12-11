"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { SlidersHorizontal, X } from "lucide-react";
import { motion } from "motion/react";
export function FilterPanel({ children }: { children: React.ReactNode }) {
  const pathname = usePathname(),
    params = useSearchParams();
  const route = pathname + "?" + params.toString();
  const [open, setOpen] = useState(false),
    [openedAt, setOpenedAt] = useState(route);
  const visible = open && route === openedAt;
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (visible && !d?.open) d?.showModal();
    else if (!visible && d?.open) d.close();
    return () => {
      if (d?.open) d.close();
    };
  }, [visible]);
  return (
    <>
      <aside className="desktop-filter-panel">{children}</aside>
      <div className="mobile-filter-trigger">
        <button
          className="button outline"
          aria-haspopup="dialog"
          aria-expanded={visible}
          onClick={() => {
            setOpenedAt(route);
            setOpen(!visible);
          }}
        >
          <SlidersHorizontal size={17} /> Filters & sort
        </button>
      </div>
      <dialog
        ref={ref}
        className="filter-dialog"
        aria-labelledby="filters-title"
        onCancel={(e) => {
          e.preventDefault();
          setOpen(false);
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) setOpen(false);
        }}
      >
        <motion.div
          className="filter-dialog-inner"
          initial={{ x: -20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
        >
          <div className="overlay-heading">
            <h2 id="filters-title">Find your kind of tech.</h2>
            <button
              className="nav-icon"
              aria-label="Close filters"
              onClick={() => setOpen(false)}
            >
              <X size={22} />
            </button>
          </div>
          {children}
        </motion.div>
      </dialog>
    </>
  );
}
