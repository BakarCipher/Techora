import { NextRequest } from "next/server";
import { currentUser, hasPermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { PDFDocument, StandardFonts } from "pdf-lib";
export async function GET(req: NextRequest) {
  const u = await currentUser();
  if (!u || u.mustChangePassword || !(await hasPermission(u.role, "inventory")))
    return new Response("Forbidden", { status: 403 });
  const items = await db.variant.findMany({
    include: { product: true },
    orderBy: { stock: "asc" },
  });
  const rows = [
    ["Techora Inventory", "Generated " + new Date().toISOString()],
    [
      "SKU",
      "Product",
      "Variant",
      "Stock",
      "Low stock threshold",
      "Retail value PKR",
    ],
    ...items.map((v) => [
      v.sku,
      v.product.name,
      v.name,
      String(v.stock),
      String(v.lowStock),
      ((v.stock * v.price) / 100).toFixed(2),
    ]),
  ];
  if (req.nextUrl.searchParams.get("format") === "pdf") {
    const doc = await PDFDocument.create(),
      font = await doc.embedFont(StandardFonts.Helvetica);
    let page = doc.addPage([842, 595]),
      y = 550,
      n = 1;
    for (const row of rows) {
      if (y < 55) {
        page.drawText("Techora | Page " + n, { x: 40, y: 25, size: 9, font });
        page = doc.addPage([842, 595]);
        n++;
        y = 550;
      }
      page.drawText(
        row
          .join(" | ")
          .replace(/[^\x20-\x7e]/g, " ")
          .slice(0, 155),
        { x: 35, y, size: 9, font },
      );
      y -= 22;
    }
    page.drawText("Techora | Page " + n, { x: 40, y: 25, size: 9, font });
    return new Response(new Uint8Array(await doc.save()), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="techora-inventory.pdf"',
        "Cache-Control": "no-store",
      },
    });
  }
  return new Response(
    rows
      .map((r) =>
        r
          .map(
            (c) => '"' + c.replace(/^[=+@-]/, "'").replaceAll('"', '""') + '"',
          )
          .join(","),
      )
      .join("\r\n"),
    {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": 'attachment; filename="techora-inventory.csv"',
        "Cache-Control": "no-store",
      },
    },
  );
}
