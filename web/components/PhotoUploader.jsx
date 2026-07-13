"use client";

import { useState } from "react";

// Uploads immediately on pick (via /api/upload) and hands the resulting public
// URLs back to the parent form, so submitting the listing is a plain JSON POST.
export default function PhotoUploader({ photos, onChange }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function handleFiles(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = ""; // let the same file be re-picked after a removal
    if (files.length === 0) return;

    if (photos.length + files.length > 6) {
      setError("Max 6 photos per listing.");
      return;
    }

    setUploading(true);
    setError("");

    const body = new FormData();
    files.forEach((f) => body.append("files", f));

    const res = await fetch("/api/upload", { method: "POST", body });
    setUploading(false);

    if (!res.ok) {
      setError(await res.text());
      return;
    }
    const { urls } = await res.json();
    onChange([...photos, ...urls]);
  }

  function remove(url) {
    onChange(photos.filter((p) => p !== url));
  }

  return (
    <div className="field">
      <span>Photos (optional — up to 6)</span>

      {photos.length > 0 && (
        <div className="photo-grid mb-2">
          {photos.map((url) => (
            <div key={url} className="photo-thumb">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt="" />
              <button type="button" onClick={() => remove(url)} aria-label="Remove photo">
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <label className="file-drop">
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={handleFiles}
          disabled={uploading || photos.length >= 6}
        />
        <span>
          {uploading
            ? "Uploading…"
            : photos.length >= 6
            ? "Maximum reached"
            : "Click to add photos — JPEG, PNG or WebP, max 5 MB each"}
        </span>
      </label>

      {error && <p className="text-error mt-4">{error}</p>}
    </div>
  );
}
