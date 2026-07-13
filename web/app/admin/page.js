export const dynamic = "force-dynamic";

import Link from "next/link";
import { currentDbUser } from "@/lib/currentDbUser";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import Nav from "@/components/Nav";
import { RoleSelect, DeleteButton } from "./AdminActions";

// Admin console: manage users, manage listings, and view platform activity.
// The activity feed reads the `notifications` table, which every interest
// event already writes to.
export default async function AdminPage() {
  const dbUser = await currentDbUser();

  if (!dbUser || dbUser.role !== "admin") {
    return (
      <main className="page">
        <Nav dbUser={dbUser} />
        <div className="container container-sm section center">
          <p className="muted">This page is for admins only.</p>
        </div>
      </main>
    );
  }

  const [{ data: users }, { data: listings }, { data: activity }, { count: interestCount }] =
    await Promise.all([
      supabaseAdmin.from("users").select("*").order("created_at", { ascending: false }),
      supabaseAdmin
        .from("listings")
        .select("*, owner:owner_id(name, email), interests(id)")
        .order("created_at", { ascending: false }),
      supabaseAdmin
        .from("notifications")
        .select("*, user:user_id(name, email)")
        .order("created_at", { ascending: false })
        .limit(30),
      supabaseAdmin.from("interests").select("*", { count: "exact", head: true }),
    ]);

  const filled = (listings || []).filter((l) => l.is_filled).length;

  return (
    <main className="page">
      <Nav dbUser={dbUser} />
      <div className="container section--tight">
        <p className="eyebrow">admin</p>
        <h1 className="title-lg mb-6">Platform overview</h1>

        <div className="stat-grid mb-8">
          <Stat label="Users" value={users?.length ?? 0} />
          <Stat label="Listings" value={listings?.length ?? 0} />
          <Stat label="Filled" value={filled} />
          <Stat label="Interests" value={interestCount ?? 0} />
        </div>

        {/* ------------------------------------------------------- users --- */}
        <h2 className="title-md mb-4">Users</h2>
        <div className="card mb-8">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(users || []).map((u) => (
                <tr key={u.id}>
                  <td>
                    {u.name || "—"}
                    {u.id === dbUser.id && <span className="muted-xs"> (you)</span>}
                  </td>
                  <td className="muted">{u.email}</td>
                  <td>
                    <RoleSelect userId={u.id} role={u.role} isSelf={u.id === dbUser.id} />
                  </td>
                  <td className="cell-right">
                    {u.id !== dbUser.id && (
                      <DeleteButton
                        url={`/api/admin/users/${u.id}`}
                        confirmText="Delete this user and everything they've created? This can't be undone."
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* ---------------------------------------------------- listings --- */}
        <h2 className="title-md mb-4">Listings</h2>
        <div className="card mb-8">
          {(!listings || listings.length === 0) && <p className="muted">No listings yet.</p>}
          {listings && listings.length > 0 && (
            <table className="table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Owner</th>
                  <th>Rent</th>
                  <th>Interests</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {listings.map((l) => (
                  <tr key={l.id}>
                    <td>
                      <Link href={`/listings/${l.id}`} className="link-underline">
                        {l.title}
                      </Link>
                      <div className="muted-xs">{l.location}</div>
                    </td>
                    <td className="muted">{l.owner?.name || l.owner?.email || "—"}</td>
                    <td>₹{l.rent}</td>
                    <td>{l.interests?.length || 0}</td>
                    <td>
                      {l.is_filled ? (
                        <span className="text-clay">filled</span>
                      ) : (
                        <span className="text-moss">open</span>
                      )}
                    </td>
                    <td className="cell-right">
                      <DeleteButton
                        url={`/api/admin/listings/${l.id}`}
                        confirmText="Delete this listing and all its interests, scores and messages?"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* ---------------------------------------------------- activity --- */}
        <h2 className="title-md mb-4">Recent activity</h2>
        <div className="card">
          {(!activity || activity.length === 0) && (
            <p className="muted">
              Nothing yet — activity appears here when tenants express interest and owners respond.
            </p>
          )}
          <ul className="feed">
            {(activity || []).map((n) => (
              <li key={n.id} className="feed-item">
                <span className={`tag tag--${n.type}`}>{EVENT_LABEL[n.type] || n.type}</span>
                <span className="feed-text">
                  {n.user?.name || n.user?.email || "someone"}
                  {typeof n.payload?.score === "number" && (
                    <span className="text-brass"> · {n.payload.score}/100</span>
                  )}
                </span>
                <span className="muted-xs">{new Date(n.created_at).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </main>
  );
}

const EVENT_LABEL = {
  new_interest: "new interest",
  high_match: "strong match",
  interest_accepted: "accepted",
  interest_declined: "declined",
};

function Stat({ label, value }) {
  return (
    <div className="card">
      <p className="label-caps">{label}</p>
      <p className="display stat-value">{value}</p>
    </div>
  );
}
