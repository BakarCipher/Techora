/* eslint-disable @next/next/no-img-element -- Browser-loaded SVG and managed image URLs preserve the supplied media without server fetching. */
import Link from "next/link";
import { HomeCollections } from "@/components/home-collections";
import {
  ArrowRight,
  ArrowUpRight,
  Truck,
  ShieldCheck,
  RotateCcw,
  Headphones,
} from "lucide-react";
import { db } from "@/lib/db";
import { productInclude, products, setting } from "@/lib/catalog";
import { ProductCard, SectionHeading } from "@/components/catalog";
import { Reveal } from "@/components/motion";
import { ActionForm, Field } from "@/components/forms";
import { subscribe } from "./actions";
export default async function Home() {
  const [
    catalog,
    categories,
    title,
    subtitle,
    eyebrow,
    showCategories,
    showTrending,
  ] = await Promise.all([
    products(),
    db.category.findMany({
      where: { parentId: null, visible: true },
      orderBy: { position: "asc" },
    }),
    setting("heroTitle", "Good tech.\nBetter everyday."),
    setting(
      "heroSubtitle",
      "Discover thoughtfully selected tech that brings more to the way you work, play, and connect.",
    ),
    setting("heroEyebrow", "THE EVERYDAY, UPGRADED"),
    setting("showCategories", "true"),
    setting("showTrending", "true"),
  ]);
  const hero =
    (await db.product.findFirst({
      where: { featured: true, published: true, archived: false },
      include: productInclude,
      orderBy: { createdAt: "asc" },
    })) ?? catalog.items[0];
  const heroImage = await setting("heroImage", "");
  const heroLink = await setting(
    "heroLink",
    hero ? "/products/" + hero.slug : "/products",
  );
  const showNew = await setting("showNewArrivals", "true");
  const banners = await db.banner.findMany({
    where: {
      active: true,
      startsAt: { lte: new Date() },
      endsAt: { gte: new Date() },
    },
    orderBy: { position: "asc" },
  });
  const offers = await db.promotion.findMany({
    where: {
      active: true,
      startsAt: { lte: new Date() },
      endsAt: { gte: new Date() },
    },
    take: 3,
  });
  return (
    <>
      <section className="hero wrap">
        <Reveal className="hero-copy">
          <span className="pill">
            <span /> {eyebrow}
          </span>
          <h1>
            {title.split("\n").map((t, i) => (
              <span key={i}>
                {t}
                <br />
              </span>
            ))}
          </h1>
          <p>{subtitle}</p>
          <div className="hero-ctas">
            <Link className="button primary" href="/products">
              Find your next upgrade <ArrowUpRight size={18} />
            </Link>
            <Link className="text-link" href="/products?sort=name">
              Explore the collection <ArrowRight size={17} />
            </Link>
          </div>
          <div className="hero-note">
            <span className="tiny-line" /> Better gear. Better days. That’s
            Techora.
          </div>
        </Reveal>
        <Reveal className="hero-art">
          <span className="art-note">DESIGNED FOR YOUR WORLD</span>
          {hero && (
            <Link href={heroLink} className="hero-product">
              <img
                src={heroImage || hero.images[0]?.url}
                alt={hero.name}
                width="650"
                height="590"
                fetchPriority="high"
              />
            </Link>
          )}
          <div className="floating-tag">
            <span className="live-dot" />
            <div>
              Less noise.
              <br />
              <strong>More possibility.</strong>
            </div>
          </div>
          <div className="hero-art-bottom">
            <span>THE TECHORA EDIT / 01</span>
            <Link
              href={hero ? "/products/" + hero.slug : "/products"}
              className="round-button"
              aria-label="Explore featured product"
            >
              <ArrowUpRight size={22} />
            </Link>
          </div>
        </Reveal>
      </section>
      <section className="benefits wrap">
        {[
          [Truck, "Delivered across Pakistan", "Right to your doorstep"],
          [ShieldCheck, "Quality you can trust", "Carefully selected. Always."],
          [RotateCcw, "Easy returns", "Shop with peace of mind"],
          [Headphones, "Real people. Real support.", "We’re here to help"],
        ].map(([Icon, title, text]) => {
          const I = Icon as typeof Truck;
          return (
            <div key={String(title)}>
              <I size={24} />
              <div>
                <strong>{String(title)}</strong>
                <span>{String(text)}</span>
              </div>
            </div>
          );
        })}
      </section>
      {showCategories === "true" && (
        <section className="section wrap">
          <SectionHeading
            eyebrow="FIND YOUR EVERYDAY ESSENTIALS"
            title="Find your kind of tech."
            link="Shop all categories"
          />
          <div className="category-grid">
            {categories.map((c, i) => (
              <Link
                className={"category-card category-" + i}
                key={c.id}
                href={"/products?category=" + c.slug}
              >
                <span className="category-number">0{i + 1}</span>
                <img
                  src={c.image}
                  alt=""
                  width="270"
                  height="190"
                  loading="lazy"
                />
                <div>
                  <h3>{c.name}</h3>
                  <ArrowUpRight size={20} />
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
      {showTrending === "true" && (
        <section className="section wrap">
          <SectionHeading
            eyebrow="CONSIDER THIS YOUR SHORTLIST"
            title="Everyday essentials. Elevated."
          />
          <div className="product-grid">
            {catalog.items.slice(0, 4).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
      {banners.map((b) => (
        <section className="editorial wrap" key={b.id}>
          <div>
            <p className="eyebrow">THE TECHORA EDIT</p>
            <h2>{b.title}</h2>
            <p>{b.description}</p>
            <Link className="button light" href={b.href}>
              Explore the edit ↗
            </Link>
          </div>
          <img
            src={b.image}
            alt={b.title}
            width="620"
            height="360"
            loading="lazy"
          />
        </section>
      ))}
      <section className="editorial wrap">
        <div>
          <p className="eyebrow">YOUR SETUP. YOUR RULES.</p>
          <h2>
            A better desk.
            <br />A brighter idea.
          </h2>
          <p>
            Make room for work that flows and play that never misses a beat.
          </p>
          <Link
            className="button light"
            href="/products?category=computer-accessories"
          >
            Upgrade your workspace <ArrowUpRight size={18} />
          </Link>
        </div>
        <img
          src="/images/workspace-v2.webp"
          alt="Mechanical keyboard"
          width="620"
          height="360"
          loading="lazy"
        />
      </section>
      {showNew === "true" && (
        <section className="section wrap">
          <SectionHeading
            eyebrow="FRESH FINDS, ENDLESS POSSIBILITIES"
            title="Just landed."
            href="/products"
            link="See what’s new"
          />
          <div className="product-grid">
            {catalog.items.slice(4, 8).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
      {offers.length > 0 && (
        <section className="section wrap">
          <SectionHeading
            eyebrow="A LITTLE MORE FOR LESS"
            title="Good timing. Great deals."
          />
          <div className="offer-grid">
            {offers.map((o) => (
              <Link className="offer" key={o.id} href="/products">
                <span className="eyebrow blue">
                  {o.code ? "USE " + o.code : "AUTOMATIC AT CHECKOUT"}
                </span>
                <h3>{o.name}</h3>
                <p>{o.description}</p>
                <small>Ends {o.endsAt.toLocaleDateString("en-PK")}</small>
                <ArrowUpRight size={24} />
              </Link>
            ))}
          </div>
        </section>
      )}
      <HomeCollections />
      <section className="newsletter wrap">
        <div>
          <p className="eyebrow blue">STAY ONE UPGRADE AHEAD</p>
          <h2>A little inspiration. A better everyday.</h2>
          <p>Fresh drops, exclusive offers, and a little tech inspiration.</p>
        </div>
        <ActionForm action={subscribe} label="Count me in ↗">
          <Field
            label="Email address"
            name="email"
            type="email"
            required
            placeholder="you@example.com"
          />
        </ActionForm>
      </section>
    </>
  );
}
