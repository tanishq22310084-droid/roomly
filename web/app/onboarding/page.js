"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function Onboarding() {
  const router = useRouter();
  const [loading, setLoading] = useState(null);
  const [error, setError] = useState("");

  async function choose(role) {
    setLoading(role);
    setError("");
    const res = await fetch("/api/set-role", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    if (!res.ok) {
      setError(await res.text());
      setLoading(null);
      return;
    }
    router.push(role === "owner" ? "/owner/listings/new" : "/tenant/profile");
    router.refresh();
  }

  return (
    <main className="auth-screen">
      <div className="container container-sm center">
        <p className="eyebrow">one quick thing</p>
        <h1 className="title-lg mb-8">What brings you to Roomly?</h1>
        <div className="choice-grid">
          <button onClick={() => choose("tenant")} disabled={!!loading} className="choice">
            <div className="choice-title">I&apos;m looking for a room</div>
            <div className="muted">Set your budget and location, get matched.</div>
          </button>
          <button onClick={() => choose("owner")} disabled={!!loading} className="choice">
            <div className="choice-title">I have a room to list</div>
            <div className="muted">Post your listing and review interested tenants.</div>
          </button>
        </div>
        {error && <p className="text-error mt-4">{error}</p>}
      </div>
    </main>
  );
}
