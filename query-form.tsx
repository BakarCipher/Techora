"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
export function QueryForm({
  action,
  children,
  className = "",
}: {
  action?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const pathname = usePathname(),
    router = useRouter();
  const search = useSearchParams();
  const [pending, startTransition] = useTransition();
  return (
    <form
      key={pathname + "?" + search.toString()}
      action={action || pathname}
      className={className}
      aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault();
        const values = new URLSearchParams();
        for (const [key, value] of new FormData(e.currentTarget).entries())
          if (typeof value === "string" && value.trim())
            values.append(key, value.trim());
        startTransition(() =>
          router.push((action || pathname) + "?" + values.toString()),
        );
      }}
    >
      {children}
      <span className="sr-only" role="status">
        {pending ? "Updating results…" : ""}
      </span>
    </form>
  );
}
