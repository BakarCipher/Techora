import { QueryForm } from "@/components/query-form";
import { FilterPanel } from "@/components/filter-panel";
import Link from "next/link";
import { db } from "@/lib/db";
import { products } from "@/lib/catalog";
import { ProductCard } from "@/components/catalog";
export default async function Shop({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const q = await searchParams;
  const [result, categories, brands] = await Promise.all([
    products(q),
    db.category.findMany({
      where: { visible: true },
      orderBy: { position: "asc" },
    }),
    db.brand.findMany({ orderBy: { name: "asc" } }),
  ]);
  return (
    <div className="wrap section">
      <p className="eyebrow blue">THE TECHORA COLLECTION</p>
      <h1 className="page-title">Find your next upgrade.</h1>
      <p className="muted">
        Good tech, thoughtfully selected. {result.count} products to make your
        everyday better.
      </p>
      <div className="shop-layout">
        <FilterPanel>
          <QueryForm className="filters" action="/products">
            <h2>Refine your search</h2>
            <label>
              Search
              <input
                name="q"
                defaultValue={q.q}
                placeholder="Product or keyword"
              />
            </label>
            <label>
              Category
              <select name="category" defaultValue={q.category}>
                <option value="">All categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.parentId ? "— " : ""}
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Brand
              <select name="brand" defaultValue={q.brand}>
                <option value="">All brands</option>
                {brands.map((b) => (
                  <option key={b.id}>{b.name}</option>
                ))}
              </select>
            </label>
            <div className="two-col">
              <label>
                Min PKR
                <input name="min" type="number" min="0" defaultValue={q.min} />
              </label>
              <label>
                Max PKR
                <input name="max" type="number" min="0" defaultValue={q.max} />
              </label>
            </div>
            <label>
              Sort by
              <select name="sort" defaultValue={q.sort}>
                <option value="new">Newest first</option>
                <option value="price-asc">Price: low to high</option>
                <option value="price-desc">Price: high to low</option>
                <option value="name">Name</option>
              </select>
            </label>
            <label>
              Minimum rating
              <select name="rating" defaultValue={q.rating}>
                <option value="">Any rating</option>
                <option value="4">4 stars & up</option>
                <option value="3">3 stars & up</option>
              </select>
            </label>
            <label className="check">
              <input
                type="checkbox"
                name="stock"
                value="1"
                defaultChecked={!!q.stock}
              />{" "}
              In stock only
            </label>
            <button className="button primary">Apply filters</button>
            <Link href="/products" className="text-link">
              Clear filters
            </Link>
          </QueryForm>
        </FilterPanel>
        <div>
          <div className="product-grid shop-grid">
            {result.items.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
          {!result.count && (
            <div className="empty">
              <h2>No matches yet.</h2>
              <p>Try a different search or clear your filters.</p>
              <Link href="/products">Explore all products →</Link>
            </div>
          )}
          <nav className="pagination" aria-label="Pagination">
            {Array.from({ length: Math.ceil(result.count / 12) }, (_, i) => (
              <Link
                aria-current={result.page === i + 1 ? "page" : undefined}
                key={i}
                href={
                  "/products?" +
                  new URLSearchParams({ ...q, page: String(i + 1) })
                }
              >
                {i + 1}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </div>
  );
}
