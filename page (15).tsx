import { authorize } from "@/lib/auth";
import { db } from "@/lib/db";
import { ActionForm, Field } from "@/components/forms";
import { ImageUpload } from "@/components/upload";
import { saveBanner, savePage } from "../operations";
export default async function Studio() {
  await authorize("content");
  const [banners, pages, categories] = await Promise.all([
    db.banner.findMany({ orderBy: { position: "asc" } }),
    db.contentPage.findMany(),
    db.category.findMany(),
  ]);
  return (
    <>
      <p className="eyebrow blue">MAKE THE STOREFRONT YOURS</p>
      <h1>Banners & campaigns.</h1>
      <ImageUpload />
      <h2>Homepage banners</h2>
      <div className="editor-grid">
        {[null, ...banners].map((b) => (
          <ActionForm
            key={b?.id ?? "new"}
            action={saveBanner}
            className="panel"
          >
            <input type="hidden" name="id" value={b?.id ?? ""} />
            <h3>{b?.name ?? "New banner"}</h3>
            <Field
              label="Internal name"
              name="name"
              defaultValue={b?.name}
              required
            />
            <Field
              label="Headline"
              name="title"
              defaultValue={b?.title}
              required
            />
            <Field
              label="Description"
              name="description"
              defaultValue={b?.description}
            />
            <Field
              label="Image URL"
              name="image"
              defaultValue={b?.image ?? "/products/keyboard.svg"}
              required
            />
            <Field
              label="Destination path"
              name="href"
              defaultValue={b?.href ?? "/products"}
              required
            />
            <div className="two-col">
              <Field
                label="Starts (UTC)"
                name="startsAt"
                type="datetime-local"
                required
                defaultValue={(b?.startsAt ?? new Date())
                  .toISOString()
                  .slice(0, 16)}
              />
              <Field
                label="Ends (UTC)"
                name="endsAt"
                type="datetime-local"
                required
                defaultValue={(
                  b?.endsAt ?? new Date(new Date().getTime() + 30 * 86400000)
                )
                  .toISOString()
                  .slice(0, 16)}
              />
            </div>
            <Field
              label="Position"
              name="position"
              type="number"
              min="0"
              defaultValue={b?.position ?? 0}
            />
            <label className="check">
              <input
                type="checkbox"
                name="active"
                defaultChecked={b?.active ?? true}
              />{" "}
              Active
            </label>
          </ActionForm>
        ))}
      </div>
      <h2>Promotional landing pages</h2>
      <div className="editor-grid">
        {[null, ...pages].map((p) => (
          <ActionForm key={p?.id ?? "new"} action={savePage} className="panel">
            <Field
              label="Slug (/campaign/slug)"
              name="slug"
              pattern="[a-z0-9-]+"
              required
              defaultValue={p?.slug}
            />
            <Field
              label="Title"
              name="title"
              required
              defaultValue={p?.title}
            />
            <label>
              Page text
              <textarea
                name="body"
                minLength={10}
                maxLength={20000}
                required
                defaultValue={p?.body}
              />
            </label>
            <Field
              label="Image URL (optional)"
              name="image"
              defaultValue={p?.image ?? ""}
            />
            <label>
              Featured category
              <select name="categoryId" defaultValue={p?.categoryId ?? ""}>
                <option value="">All products</option>
                {categories.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="check">
              <input
                type="checkbox"
                name="published"
                defaultChecked={p?.published ?? false}
              />{" "}
              Published
            </label>
          </ActionForm>
        ))}
      </div>
    </>
  );
}
