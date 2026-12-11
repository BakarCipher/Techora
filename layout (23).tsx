import { SiteChrome } from "@/components/site-chrome";
import type { Metadata } from "next";
import Link from "next/link";
import { Providers } from "@/components/motion";
import { Header } from "@/components/header";
import { setting } from "@/lib/catalog";
import "./globals.css";
export const metadata: Metadata = {
  title: {
    default: "Techora — Make everyday extraordinary.",
    template: "%s | Techora",
  },
  description:
    "Upgrade Your Tech. Elevate Your Experience. Thoughtfully selected mobile, computer and gaming accessories in Pakistan.",
};
export const dynamic = "force-dynamic";
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const footer = await setting(
    "footer",
    "Thoughtfully selected tech. Exceptionally better everyday.",
  );
  return (
    <html lang="en">
      <body>
        <Providers>
          <a href="#main" className="skip">
            Skip to content
          </a>
          <SiteChrome
            demo={process.env.DEMO_MODE === "true"}
            header={<Header />}
            footer={
              <footer className="footer">
                <div className="wrap footer-grid">
                  <div>
                    <Link href="/" className="logo">
                      techora<span className="logo-dot">.</span>
                    </Link>
                    <p>{footer}</p>
                    <small>Upgrade Your Tech. Elevate Your Experience.</small>
                  </div>
                  <div>
                    <h3>Discover</h3>
                    <Link href="/products">All products</Link>
                    <Link href="/account/wishlist">Your wishlist</Link>
                    <Link href="/account">Your account</Link>
                  </div>
                  <div>
                    <h3>Here to help</h3>
                    <Link href="/policies/shipping">Shipping & delivery</Link>
                    <Link href="/policies/returns">Returns & warranty</Link>
                    <Link href="/policies/contact">Contact us</Link>
                  </div>
                  <div>
                    <h3>Made for your everyday.</h3>
                    <p>Pakistan · PKR</p>
                    <p>Cash on Delivery available</p>
                    <Link href="/admin">Store administration ↗</Link>
                  </div>
                </div>
                <div className="wrap footer-bottom">
                  <span>
                    © {new Date().getFullYear()} Techora. All rights reserved.
                  </span>
                  <span>
                    Created by <a href="https://www.linkedin.com/in/bakarcipher/">BakarCipher</a>
                  </span>
                </div>
              </footer>
            }
          >
            {children}
          </SiteChrome>
        </Providers>
      </body>
    </html>
  );
}
