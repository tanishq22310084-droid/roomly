"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function RoleSelect({ userId, role, isSelf }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function change(newRole) {
    if (!newRole || newRole === role) return;
    setLoading(true);
    const res = await fetch(`/api/admin/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: newRole }),
    });
    setLoading(false);
    if (!res.ok) {
      alert(await res.text());
      return;
    }
    router.refresh();
  }

  return (
    <select
      value={role || ""}
      disabled={loading}
      onChange={(e) => change(e.target.value)}
      className="input input--inline"
      aria-label={isSelf ? "Your role" : "Change role"}
    >
      <option value="" disabled>
        not set
      </option>
      <option value="tenant">tenant</option>
      <option value="owner">owner</option>
      <option value="admin">admin</option>
    </select>
  );
}

export function DeleteButton({ url, confirmText, label = "Delete" }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleDelete() {
    if (!confirm(confirmText)) return;
    setLoading(true);
    const res = await fetch(url, { method: "DELETE" });
    setLoading(false);
    if (!res.ok) {
      alert(await res.text());
      return;
    }
    router.refresh();
  }

  return (
    <button onClick={handleDelete} disabled={loading} className="btn btn-danger btn-sm">
      {loading ? "…" : label}
    </button>
  );
}
