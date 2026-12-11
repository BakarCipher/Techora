/* eslint-disable @next/next/no-img-element -- Local optimized product assets and validated browser-loaded media. */
import { QueryForm } from "@/components/query-form";
import Link from "next/link";
import { authorize } from "@/lib/auth";
import { db } from "@/lib/db";
import { money } from "@/lib/money";
import { MutationForm } from "@/components/mutation-form";
import { Submit } from "@/components/forms";
export default async function ProductsAdmin({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    page?: string;
    sort?: string;
    status?: string;
  }>;
}) {
  await authorize("products");
  const q = await searchParams;
  const page = Math.max(1, Number(q.page) || 1);
  const where = {
    ...(q.q ? { name: { contains: q.q, mode: "insensitive" as const } } : {}),
    ...(q.status === "archived" ? { archived: true } : { archived: false }),
    ...(q.status === "draft" ? { published: false } : {}),
  };
  const [items, count] = await Promise.all([
    db.product.findMany({
      where,
      include: { variants: true, category: true, brand: true, images: true },
      orderBy: q.sort === "name" ? { name: "asc" } : { createdAt: "desc" },
      skip: (page - 1) * 15,
      take: 15,
    }),
    db.product.count({ where }),
  ]);
  return (
    <>
      <div className="section-heading">
        <div>
          <p className="eyebrow blue">THE COLLECTION</p>
          <h1>Products.</h1>
        </div>
        <Link className="button primary" href="/admin/products/new">
          Add product +
        </Link>
      </div>
      <QueryForm className="toolbar">
        <input
          name="q"
          aria-label="Search products"
          placeholder="Search products…"
          defaultValue={q.q}
        />
        <select
          name="status"
          aria-label="Publication status"
          defaultValue={q.status}
        >
          <option value="">Active products</option>
          <option value="draft">Drafts</option>
          <option value="archived">Archived</option>
        </select>
        <select name="sort" aria-label="Sort products" defaultValue={q.sort}>
          <option value="new">Newest</option>
          <option value="name">Name</option>
        </select>
        <button className="button outline">Filter</button>
      </QueryForm>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>Category</th>
              <th>Price</th>
              <th>Stock</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((p) => (
              <tr key={p.id}>
                <td>
                  <Link href={"/admin/products/" + p.id}>
                    <div className="admin-product-name">
                      <img
                        src={p.images[0]?.url || "/products/headphones.svg"}
                        alt=""
                        width={44}
                        height={44}
                      />
                      <strong>{p.name}</strong>
                    </div>
                  </Link>
                  <small>{p.brand.name}</small>
                </td>
                <td>{p.category.name}</td>
                <td>{money(p.variants[0]?.price ?? 0)}</td>
                <td>{p.variants.reduce((s, v) => s + v.stock, 0)}</td>
                <td>
                  <span className="status">
                    {p.archived
                      ? "Archived"
                      : p.published
                        ? "Published"
                        : "Draft"}
                  </span>
                </td>
                <td>
                  <div className="table-actions">
                    <Link href={"/admin/products/" + p.id}>Edit</Link>
                    <MutationForm
                      operation="duplicate"
                      success="Product duplicated as a draft"
                    >
                      <input type="hidden" name="id" value={p.id} />
                      <Submit variant="ghost" size="sm">
                        Duplicate
                      </Submit>
                    </MutationForm>
                    <MutationForm
                      operation="archive"
                      success="Product archived"
                    >
                      <input type="hidden" name="id" value={p.id} />
                      <Submit variant="destructive" size="sm">
                        Archive
                      </Submit>
                    </MutationForm>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <nav className="pagination">
        {Array.from({ length: Math.ceil(count / 15) }, (_, i) => (
          <Link
            key={i}
            href={"?" + new URLSearchParams({ ...q, page: String(i + 1) })}
          >
            {i + 1}
          </Link>
        ))}
      </nav>
    </>
  );
}
