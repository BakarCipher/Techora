"use client";
import { useState } from "react";
export function ImageUpload() {
  const [status, setStatus] = useState("");
  const [url, setUrl] = useState("");
  return (
    <div className="panel">
      <h3>Upload a product or banner image</h3>
      <p className="muted">
        JPEG, PNG or WebP. Maximum 5 MB. Images are decoded, resized, stripped
        of metadata, and saved as WebP.
      </p>
      <label>
        Choose image
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setStatus("Uploading…");
            const f = new FormData();
            f.set("image", file);
            try {
              const r = await fetch("/admin/upload", {
                method: "POST",
                body: f,
              });
              const data = await r.json();
              if (!r.ok) throw new Error(data.error);
              setUrl(data.url);
              setStatus("Uploaded. Copy this URL into an image field below.");
            } catch (err) {
              setStatus(err instanceof Error ? err.message : "Upload failed.");
            }
          }}
        />
      </label>
      <p role="status">{status}</p>
      {url && (
        <>
          <input
            readOnly
            aria-label="Uploaded image URL"
            value={url}
            onFocus={(e) => e.target.select()}
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url}
            alt="Uploaded image preview"
            width="150"
            height="150"
          />
        </>
      )}
    </div>
  );
}
