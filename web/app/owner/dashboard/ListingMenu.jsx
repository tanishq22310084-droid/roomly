"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function ListingMenu({ listingId, isFilled }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function handleMarkFilled() {
    setLoading(true);
    await fetch(`/api/listings/${listingId}/fill`, { method: "POST" });
    setLoading(false);
    setOpen(false);
    router.refresh();
  }

  async function handleDelete() {
    if (!confirm("Delete this listing permanently? This can't be undone.")) return;
    setLoading(true);
    const res = await fetch(`/api/listings/${listingId}`, { method: "DELETE" });
    setLoading(false);
    setOpen(false);
    if (!res.ok) {
      alert(await res.text());
      return;
    }
    router.refresh();
  }

  return (
    <div className="menu-wrap" ref={menuRef}>
      <button
        onClick={() => setOpen((o) => !o)}
        disabled={loading}
        aria-label="Listing options"
        aria-expanded={open}
        className="icon-btn icon-btn-sm"
      >
        <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor">
          <circle cx="9" cy="3.5" r="1.6" />
          <circle cx="9" cy="9" r="1.6" />
          <circle cx="9" cy="14.5" r="1.6" />
        </svg>
      </button>

      {open && (
        <div className="menu">
          <Link
            href={`/owner/listings/${listingId}/edit`}
            className="menu-item"
            onClick={() => setOpen(false)}
          >
            Edit
          </Link>
          {!isFilled && (
            <button onClick={handleMarkFilled} disabled={loading} className="menu-item">
              Mark as filled
            </button>
          )}
          <button onClick={handleDelete} disabled={loading} className="menu-item menu-item--danger">
            Delete
          </button>
        </div>
      )}
    </div>
  );
}
