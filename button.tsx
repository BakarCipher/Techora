"use client";
import * as React from "react";
import { motion, useReducedMotion, type HTMLMotionProps } from "motion/react";
import { useFormStatus } from "react-dom";
import { LoaderCircle } from "lucide-react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
const variants = cva("button", {
  variants: {
    variant: {
      default: "primary",
      primary: "primary",
      secondary: "secondary",
      outline: "outline",
      ghost: "ghost",
      destructive: "destructive",
    },
    size: { default: "", sm: "small", lg: "large", icon: "icon-button" },
  },
  defaultVariants: { variant: "default", size: "default" },
});
export function Button({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  children,
  disabled,
  ...props
}: Omit<
  React.ComponentProps<"button">,
  "onDrag" | "onDragStart" | "onDragEnd" | "onAnimationStart"
> &
  VariantProps<typeof variants> & { asChild?: boolean; loading?: boolean }) {
  const reduced = useReducedMotion();
  const { pending } = useFormStatus();
  const busy = loading || pending;
  const classes = twMerge(clsx(variants({ variant, size }), className));
  if (asChild)
    return (
      <Slot
        className={classes}
        aria-disabled={disabled || busy || undefined}
        {...props}
      >
        {children}
      </Slot>
    );
  return (
    <motion.button
      className={classes}
      whileTap={disabled || busy || reduced ? undefined : { scale: 0.98 }}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...(props as HTMLMotionProps<"button">)}
    >
      {busy && (
        <span className="button-loading">
          <LoaderCircle
            className="button-spinner"
            size={16}
            aria-hidden="true"
          />
        </span>
      )}
      <span className={"button-label" + (busy ? " is-pending" : "")}>
        {children}
      </span>
    </motion.button>
  );
}
