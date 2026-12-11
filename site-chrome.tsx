"use client";
import { usePathname } from "next/navigation";
export function SiteChrome({
  children,
  header,
  footer,
  demo,
}: {
  children: React.ReactNode;
  header: React.ReactNode;
  footer: React.ReactNode;
  demo: boolean;
}) {
  const admin = usePathname().startsWith("/admin");
  return (
    <>
      {!admin && (
        <>
          {demo && (
            <div className="demo-banner">
              <span className="demo-dot" /> DEVELOPMENT STORE{" "}
              <span>· Demo products & orders · No orders are fulfilled</span>
            </div>
          )}
          {header}
        </>
      )}
      <main id="main" className={admin ? "admin-main" : undefined}>
        {children}
      </main>
      {!admin && footer}
    </>
  );
}
