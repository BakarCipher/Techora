import { NextRequest } from "next/server";
import { currentUser, hasPermission } from "@/lib/auth";
import { salesReport } from "@/lib/reports";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
export async function GET(req: NextRequest) {
  const u = await currentUser();
  if (
    !u ||
    u.mustChangePassword ||
    !(await hasPermission(u.role, "reports.export"))
  )
    return new Response("Forbidden", { status: 403 });
  try {
    const q = req.nextUrl.searchParams;
    const r = await salesReport(
      q.get("from") ?? undefined,
      q.get("to") ?? undefined,
      q.get("demo") === "1",
    );
    const rows = [
      [
        "Techora Sales Report",
        q.get("demo") === "1" ? "DEMO DATA" : "PRODUCTION DATA",
      ],
      ["From", r.from.toISOString()],
      ["To", r.to.toISOString()],
      ["Generated", new Date().toISOString()],
      ["Gross sales PKR", (r.gross / 100).toFixed(2)],
      ["Discounts PKR", (r.discounts / 100).toFixed(2)],
      ["Returns PKR", (r.returns / 100).toFixed(2)],
      ["Refunds PKR", (r.refunds / 100).toFixed(2)],
      ["Net sales PKR", (r.net / 100).toFixed(2)],
      ["Order count", String(r.count)],
      ["Units", String(r.units)],
      ["Average order PKR", (r.aov / 100).toFixed(2)],
      [],
      [
        "Order",
        "Status",
        "Subtotal PKR",
        "Discount PKR",
        "Shipping PKR",
        "Total PKR",
      ],
      ...r.orders.map((o) => [
        o.number,
        o.status,
        (o.subtotal / 100).toFixed(2),
        (o.discount / 100).toFixed(2),
        (o.shipping / 100).toFixed(2),
        (o.total / 100).toFixed(2),
      ]),
    ];
    if (q.get("format") !== "pdf") {
      const csv = rows
        .map((row) =>
          row
            .map(
              (v) =>
                '"' +
                String(v)
                  .replace(/^[=+@-]/, "'")
                  .replaceAll('"', '""') +
                '"',
            )
            .join(","),
        )
        .join("\r\n");
      return new Response(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="techora-sales.csv"',
          "Cache-Control": "no-store",
        },
      });
    }
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    let page = doc.addPage([842, 595]),
      y = 550,
      pageNo = 1;
    const footer = () =>
      page.drawText(`Techora | Page ${pageNo}`, {
        x: 40,
        y: 25,
        size: 9,
        font,
        color: rgb(0.4, 0.4, 0.4),
      });
    for (const row of rows) {
      if (y < 60) {
        footer();
        page = doc.addPage([842, 595]);
        y = 550;
        pageNo++;
      }
      const line = row.join("   |   ").replace(/[^\x20-\x7E]/g, " ");
      page.drawText(line.slice(0, 160), {
        x: 40,
        y,
        size: row[0] === "Techora Sales Report" ? 20 : 9,
        font,
        color: rgb(0.08, 0.12, 0.2),
      });
      y -= row.length ? 23 : 12;
    }
    footer();
    if (r.daily.length > 1) {
      page = doc.addPage([842, 595]);
      pageNo++;
      page.drawText("Techora | Daily net merchandise sales (PKR)", {
        x: 40,
        y: 550,
        size: 17,
        font,
        color: rgb(0.08, 0.12, 0.2),
      });
      const max = Math.max(...r.daily.map((d) => d.revenue), 1);
      page.drawLine({
        start: { x: 65, y: 90 },
        end: { x: 65, y: 480 },
        thickness: 1,
        color: rgb(0.7, 0.75, 0.8),
      });
      page.drawLine({
        start: { x: 65, y: 90 },
        end: { x: 790, y: 90 },
        thickness: 1,
        color: rgb(0.7, 0.75, 0.8),
      });
      for (let i = 1; i < r.daily.length; i++) {
        page.drawLine({
          start: {
            x: 65 + ((i - 1) / (r.daily.length - 1)) * 725,
            y: 90 + (r.daily[i - 1].revenue / max) * 360,
          },
          end: {
            x: 65 + (i / (r.daily.length - 1)) * 725,
            y: 90 + (r.daily[i].revenue / max) * 360,
          },
          thickness: 2,
          color: rgb(0.14, 0.36, 0.92),
        });
      }
      page.drawText("0", { x: 40, y: 85, size: 9, font });
      page.drawText(Math.round(max).toLocaleString("en-PK"), {
        x: 25,
        y: 460,
        size: 9,
        font,
      });
      page.drawText(r.daily[0].date, { x: 65, y: 65, size: 9, font });
      page.drawText(r.daily[r.daily.length - 1].date, {
        x: 720,
        y: 65,
        size: 9,
        font,
      });
      footer();
    }
    return new Response(new Uint8Array(await doc.save()), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="techora-sales.pdf"',
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new Response("Invalid report request", { status: 400 });
  }
}
