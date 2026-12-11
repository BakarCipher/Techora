import { ImageUpload } from "@/components/upload";
import { notFound } from "next/navigation";
import { authorize } from "@/lib/auth";
import { db } from "@/lib/db";
import { adminSave, addVariant } from "@/app/actions";
import { ActionForm, Field } from "@/components/forms";
export default async function Editor({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await authorize(id === "new" ? "products.create" : "products.update");
  const [p, categories, brands] = await Promise.all([
    id === "new"
      ? null
      : db.product.findUnique({
          where: { id },
          include: { variants: { orderBy: { price: "asc" } }, images: true },
        }),
    db.category.findMany({ orderBy: { name: "asc" } }),
    db.brand.findMany(),
  ]);
  if (id !== "new" && !p) notFound();
  const v = p?.variants[0];
  return (
    <>
      <p className="eyebrow blue">PRODUCT STUDIO</p>
      <h1>{p ? "Refine the details." : "Your next great addition."}</h1>
      <ImageUpload />
      <ActionForm action={adminSave} className="panel">
        <input type="hidden" name="entity" value="product" />
        <input type="hidden" name="id" value={p?.id ?? ""} />
        <div className="two-col">
          <Field
            label="Product name"
            name="name"
            required
            defaultValue={p?.name}
          />
          <Field
            label="URL slug"
            name="slug"
            required
            pattern="[a-z0-9-]+"
            defaultValue={p?.slug}
          />
        </div>
        <label>
          Description
          <textarea
            name="description"
            required
            minLength={10}
            defaultValue={p?.description}
          />
        </label>
        <div className="two-col">
          <label>
            Category
            <select name="categoryId" defaultValue={p?.categoryId}>
              {categories.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Brand
            <select name="brandId" defaultValue={p?.brandId}>
              {brands.map((b) => (
                <option value={b.id} key={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <h3>Primary variant</h3>
        <div className="two-col">
          <Field label="SKU" name="sku" required defaultValue={v?.sku} />
          <Field
            label="Stock"
            name="stock"
            type="number"
            min="0"
            required
            defaultValue={v?.stock ?? 0}
          />
          <Field
            label="Regular price (PKR)"
            name="price"
            type="number"
            min="0"
            step="0.01"
            required
            defaultValue={(v?.price ?? 0) / 100}
          />
          <Field
            label="Sale price (PKR, optional)"
            name="salePrice"
            type="number"
            min="0"
            step="0.01"
            defaultValue={v?.salePrice ? v.salePrice / 100 : ""}
          />
          <Field
            label="Warranty"
            name="warranty"
            defaultValue={p?.warranty ?? "1 year limited warranty"}
          />
          <Field
            label="Compatibility"
            name="compatibility"
            defaultValue={p?.compatibility ?? "Universal"}
          />
        </div>
        <label>
          Specifications (JSON object)
          <textarea
            name="specifications"
            defaultValue={JSON.stringify(p?.specifications ?? {}, null, 2)}
          />
        </label>
        <label>
          Image URLs (one HTTPS URL per line, or supplied local asset)
          <textarea
            name="images"
            defaultValue={
              p?.images.map((i) => i.url).join("\n") ??
              "/products/headphones.svg"
            }
          />
        </label>
        <label className="check">
          <input
            type="checkbox"
            name="published"
            defaultChecked={p?.published ?? false}
          />{" "}
          Published
        </label>
        <label className="check">
          <input
            type="checkbox"
            name="featured"
            defaultChecked={p?.featured ?? false}
          />{" "}
          Featured
        </label>
      </ActionForm>
      {p && (
        <>
          <section className="panel">
            <h2>Variants</h2>
            {p.variants.map((v) => (
              <p className="order-line" key={v.id}>
                <span>
                  {v.name} · {v.sku}
                </span>
                <span>
                  PKR {v.price / 100} · {v.stock} in stock
                </span>
              </p>
            ))}
          </section>
          <ActionForm action={addVariant} className="panel" label="Add variant">
            <h2>Add a variant</h2>
            <input type="hidden" name="productId" value={p.id} />
            <div className="two-col">
              <Field label="Variant name" name="name" required />
              <Field label="Unique SKU" name="sku" required />
              <Field
                label="Price PKR"
                name="price"
                type="number"
                min="0"
                step="0.01"
                required
              />
              <Field
                label="Stock"
                name="stock"
                type="number"
                min="0"
                required
              />
            </div>
          </ActionForm>
        </>
      )}
    </>
  );
}
