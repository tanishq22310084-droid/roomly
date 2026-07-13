export const dynamic = "force-dynamic";

import Link from "next/link";
import { currentDbUser } from "@/lib/currentDbUser";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import Nav from "@/components/Nav";
import InterestActions from "./InterestActions";
import ListingMenu from "./ListingMenu";

export default async function OwnerDashboard() {
  const dbUser = await currentDbUser();
  if (!dbUser || dbUser.role !== "owner") {
    return (
      <main className="page">
        <Nav dbUser={dbUser} />
        <div className="container container-sm section center">
          <p className="muted">This page is for owners only.</p>
        </div>
      </main>
    );
  }

  // NOTE: compatibility_scores is intentionally fetched as a *separate* query
  // below and merged in JS. It can't be embedded inside `interests(...)` here
  // via Supabase's nested-select syntax, because compatibility_scores has no
  // foreign key pointing at interests (it relates to listings/tenants
  // directly) — embedding it that way silently fails the whole query.
  const { data: listings, error: listingsError } = await supabaseAdmin
    .from("listings")
    .select("*, interests(id, status, created_at, tenant_id, tenant:tenant_id(name, email))")
    .eq("owner_id", dbUser.id)
    .order("created_at", { ascending: false });

  if (listingsError) console.error("Failed to load owner listings:", listingsError.message);

  // Merge in compatibility scores for each (tenant, listing) pair shown above.
  const allInterests = (listings || []).flatMap((l) => l.interests || []);
  let scoreByKey = {};
  if (allInterests.length > 0) {
    const tenantIds = [...new Set(allInterests.map((i) => i.tenant_id))];
    const { data: scores } = await supabaseAdmin
      .from("compatibility_scores")
      .select("tenant_id, listing_id, score")
      .in("tenant_id", tenantIds);
    scoreByKey = Object.fromEntries(
      (scores || []).map((s) => [`${s.tenant_id}:${s.listing_id}`, s.score])
    );
  }

  const totalPendingInterests = (listings || []).reduce(
    (sum, l) => sum + (l.interests?.filter((i) => i.status === "pending").length || 0),
    0
  );

  return (
    <main className="page">
      <Nav dbUser={dbUser} />
      <div className="container section--tight">
        <div className="row-between mb-4">
          <h1 className="title-lg" style={{ marginBottom: 0 }}>
            My listings
          </h1>
          <Link href="/owner/listings/new" className="btn btn-primary">
            + New listing
          </Link>
        </div>

        {totalPendingInterests > 0 && (
          <div className="banner">
            You have {totalPendingInterests} new interest{totalPendingInterests === 1 ? "" : "s"}{" "}
            waiting for a response below.
          </div>
        )}

        {listingsError && (
          <p className="text-error mb-6">
            Couldn&apos;t load your listings right now — check the server logs for details.
          </p>
        )}

        {!listingsError && (!listings || listings.length === 0) && (
          <p className="muted">
            You haven&apos;t listed a room yet — click &ldquo;+ New listing&rdquo; above to post one.
          </p>
        )}

        <div className="stack-lg">
          {listings?.map((listing) => (
            <div key={listing.id} className="card">
              <div className="row-top">
                <div>
                  <h2 className="title-md">{listing.title}</h2>
                  <p className="muted">
                    {listing.location} · ₹{listing.rent}/mo
                    {listing.is_filled && <span className="text-clay"> · Filled</span>}
                  </p>
                </div>
                <ListingMenu listingId={listing.id} isFilled={listing.is_filled} />
              </div>

              <div className="mt-4 stack-sm">
                <p className="label-caps">
                  {listing.interests?.length || 0} interest
                  {listing.interests?.length === 1 ? "" : "s"}
                </p>
                {(!listing.interests || listing.interests.length === 0) && (
                  <p className="muted-xs">No one has expressed interest yet.</p>
                )}
                {listing.interests?.map((interest) => {
                  const score = scoreByKey[`${interest.tenant_id}:${listing.id}`];
                  return (
                    <div key={interest.id} className="card-inset row-between">
                      <div>
                        <div style={{ fontSize: "0.875rem", fontWeight: 500 }}>
                          {interest.tenant?.name || interest.tenant?.email}
                          {typeof score === "number" && (
                            <span className="text-brass" style={{ marginLeft: 8, fontSize: "0.75rem" }}>
                              {score}/100 match
                            </span>
                          )}
                        </div>
                        <div className="muted-xs">status: {interest.status}</div>
                      </div>
                      <div className="row">
                        <InterestActions interestId={interest.id} status={interest.status} />
                        {interest.status !== "declined" && (
                          <Link href={`/chat/${interest.id}`} className="btn btn-accent btn-sm">
                            Chat
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
