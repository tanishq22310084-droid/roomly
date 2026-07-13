"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function InterestActions({ interestId, status }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function decide(newStatus) {
    setLoading(true);
    await fetch(`/api/interests/${interestId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    });
    setLoading(false);
    router.refresh();
  }

  if (status !== "pending") {
    return (
      <span
        className={status === "accepted" ? "text-moss" : "text-clay"}
        style={{ fontSize: "0.75rem", fontWeight: 500 }}
      >
        {status}
      </span>
    );
  }

  return (
    <div className="row">
      <button onClick={() => decide("accepted")} disabled={loading} className="btn btn-accent btn-sm">
        Accept
      </button>
      <button onClick={() => decide("declined")} disabled={loading} className="btn btn-danger btn-sm">
        Decline
      </button>
    </div>
  );
}
