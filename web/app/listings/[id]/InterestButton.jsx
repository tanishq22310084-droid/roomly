"use client";

import { useState } from "react";
import Link from "next/link";

export default function InterestButton({ listingId, initialStatus, initialInterestId }) {
  const [status, setStatus] = useState(initialStatus || null);
  const [interestId, setInterestId] = useState(initialInterestId || null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleClick() {
    setLoading(true);
    setError("");
    const res = await fetch("/api/interests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listing_id: listingId }),
    });
    setLoading(false);
    if (!res.ok) {
      setError(await res.text());
      return;
    }
    const data = await res.json();
    setInterestId(data.id);
    setStatus("pending");
  }

  if (status) {
    return (
      <div className="row">
        <span className="pill">Interest {status}</span>
        {status !== "declined" && interestId && (
          <Link href={`/chat/${interestId}`} className="text-moss link-underline">
            Open chat
          </Link>
        )}
      </div>
    );
  }

  return (
    <div>
      <button onClick={handleClick} disabled={loading} className="btn btn-accent btn-lg">
        {loading ? "Sending…" : "Express interest"}
      </button>
      {error && <p className="text-error mt-4">{error}</p>}
    </div>
  );
}
