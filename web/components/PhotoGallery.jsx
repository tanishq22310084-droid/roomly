"use client";

import { useState } from "react";

// Simple lead-image + thumbnail-strip gallery for the listing detail page.
export default function PhotoGallery({ photos }) {
  const [active, setActive] = useState(0);
  if (!photos || photos.length === 0) return null;

  return (
    <div className="gallery mb-8">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="gallery-lead" src={photos[active]} alt="" />
      {photos.length > 1 && (
        <div className="gallery-strip">
          {photos.map((url, i) => (
            <button
              key={url}
              onClick={() => setActive(i)}
              className={i === active ? "gallery-thumb is-active" : "gallery-thumb"}
              aria-label={`Photo ${i + 1}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt="" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
