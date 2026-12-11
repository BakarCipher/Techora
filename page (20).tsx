/* eslint-disable @next/next/no-img-element -- Browser-loaded SVG and managed image URLs preserve the supplied media without server fetching. */
import { db } from "@/lib/db";
import { notFound } from "next/navigation";
import { productInclude } from "@/lib/catalog";
import { ProductCard } from "@/components/catalog";
export default async function Campaign({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const p = await db.contentPage.findUnique({ where: { slug } });
  if (!p?.published) notFound();
  const products = await db.product.findMany({
    where: {
      published: true,
      archived: false,
      ...(p.categoryId ? { categoryId: p.categoryId } : {}),
    },
    include: productInclude,
    take: 12,
  });
  return (
    <div className="wrap section">
      <p className="eyebrow blue">THE TECHORA EDIT</p>
      <h1 className="page-title">{p.title}</h1>
      <p className="campaign-copy">{p.body}</p>
      {p.image && <img src={p.image} alt={p.title} width="1000" height="400" />}
      <div className="product-grid section">
        {products.map((p) => (
          <ProductCard product={p} key={p.id} />
        ))}
      </div>
    </div>
  );
}
