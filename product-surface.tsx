"use client";
import { motion, useReducedMotion } from "motion/react";
export function ProductSurface({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <motion.article
      className="product-card"
      whileHover={reduced ? undefined : { y: -4 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
    >
      {children}
    </motion.article>
  );
}
