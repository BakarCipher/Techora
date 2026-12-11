import { NextRequest } from "next/server";
import { currentUser, rolePermissions, rateLimit } from "@/lib/auth";
import { db } from "@/lib/db";
import { mkdir, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
export async function POST(req: NextRequest) {
  const u = await currentUser();
  if (
    !u ||
    u.mustChangePassword ||
    !(await rolePermissions(u.role)).some((p) =>
      ["products.create", "products.update", "settings.manage"].includes(p),
    )
  )
    return Response.json({ error: "Forbidden" }, { status: 403 });
  if (
    req.headers.get("origin") !== new URL(process.env.APP_URL || req.url).origin
  )
    return Response.json({ error: "Invalid origin" }, { status: 403 });
  try {
    await rateLimit("upload:" + u.id, 30);
    if (Number(req.headers.get("content-length")) > 6 * 1024 * 1024)
      throw new Error("File too large");
    const form = await req.formData();
    const file = form.get("image");
    if (
      !(file instanceof File) ||
      file.size > 5 * 1024 * 1024 ||
      !["image/jpeg", "image/png", "image/webp"].includes(file.type)
    )
      throw new Error("Use a JPEG, PNG, or WebP under 5 MB");
    const buffer = await sharp(Buffer.from(await file.arrayBuffer()), {
      limitInputPixels: 25000000,
    })
      .rotate()
      .resize(1800, 1800, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer();
    const name = randomBytes(20).toString("hex") + ".webp";
    await mkdir(".local/uploads", { recursive: true });
    await writeFile(".local/uploads/" + name, buffer, { flag: "wx" });
    await db.auditLog.create({
      data: { actorId: u.id, action: "image.upload", entityId: name },
    });
    return Response.json({ url: "/media/" + name });
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "Upload failed" },
      { status: 400 },
    );
  }
}
