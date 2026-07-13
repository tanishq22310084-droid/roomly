"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function ProfileForm() {
  const router = useRouter();
  const [form, setForm] = useState({
    preferred_location: "",
    budget_min: "",
    budget_max: "",
    move_in_date: "",
    notes: "",
  });
  const [loading, setLoading] = useState(true);
  const [hasExisting, setHasExisting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    async function loadExisting() {
      const res = await fetch("/api/tenant-profile");
      if (res.ok) {
        const data = await res.json();
        if (data) {
          setForm({
            preferred_location: data.preferred_location || "",
            budget_min: data.budget_min ?? "",
            budget_max: data.budget_max ?? "",
            move_in_date: data.move_in_date || "",
            notes: data.notes || "",
          });
          setHasExisting(true);
        }
      }
      setLoading(false);
    }
    loadExisting();
  }, []);

  function update(key, value) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setSaved(false);
    const res = await fetch("/api/tenant-profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(await res.text());
      return;
    }
    setHasExisting(true);
    setSaved(true);
    router.refresh();
  }

  async function handleClear() {
    if (!confirm("Clear your saved preferences? You'll need to set them again to see matches.")) return;
    setSubmitting(true);
    await fetch("/api/tenant-profile", { method: "DELETE" });
    setForm({ preferred_location: "", budget_min: "", budget_max: "", move_in_date: "", notes: "" });
    setHasExisting(false);
    setSaved(false);
    setSubmitting(false);
  }

  if (loading) {
    return (
      <div className="loading">
        <p className="muted">Loading your profile…</p>
      </div>
    );
  }

  return (
    <div className="container container-sm section">
      <p className="eyebrow">your preferences</p>
      <h1 className="title-lg mb-2">{hasExisting ? "Your preferences" : "What are you looking for?"}</h1>
      <p className="muted mb-8">
        {hasExisting
          ? "Update these anytime — changing them re-scores every listing you browse next."
          : "This is what the AI compares against every listing to compute your match score."}
      </p>

      <form onSubmit={handleSubmit} className="stack-lg">
        <Field label="Preferred location">
          <input
            required
            value={form.preferred_location}
            onChange={(e) => update("preferred_location", e.target.value)}
            placeholder="Koramangala, Bangalore"
            className="input"
          />
        </Field>

        <div className="grid-2">
          <Field label="Budget min (₹)">
            <input
              required
              type="number"
              min="0"
              value={form.budget_min}
              onChange={(e) => update("budget_min", e.target.value)}
              className="input"
            />
          </Field>
          <Field label="Budget max (₹)">
            <input
              required
              type="number"
              min="0"
              value={form.budget_max}
              onChange={(e) => update("budget_max", e.target.value)}
              className="input"
            />
          </Field>
        </div>

        <Field label="Move-in date">
          <input
            required
            type="date"
            value={form.move_in_date}
            onChange={(e) => update("move_in_date", e.target.value)}
            className="input"
          />
        </Field>

        <Field label="Anything else? (optional)">
          <textarea
            value={form.notes}
            onChange={(e) => update("notes", e.target.value)}
            rows={3}
            className="input"
          />
        </Field>

        {error && <p className="text-error">{error}</p>}
        {saved && <p className="text-success">Saved.</p>}

        <div className="form-actions">
          <button type="submit" disabled={submitting} className="btn btn-primary btn-lg btn-flex">
            {submitting ? "Saving…" : hasExisting ? "Update preferences" : "Save preferences"}
          </button>
          <button
            type="button"
            onClick={() => router.push("/listings")}
            className="btn btn-outline btn-lg"
          >
            Browse listings
          </button>
        </div>

        {hasExisting && (
          <button
            type="button"
            onClick={handleClear}
            disabled={submitting}
            className="text-clay link-underline muted-xs"
            style={{ alignSelf: "flex-start" }}
          >
            Clear my preferences
          </button>
        )}
      </form>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
