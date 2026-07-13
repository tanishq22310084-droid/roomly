export const dynamic = "force-dynamic";

import Link from "next/link";
import { currentDbUser } from "@/lib/currentDbUser";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getOrComputeScore } from "@/lib/scoreListing";
import Nav from "@/components/Nav";
import CompatibilityMeter from "@/components/CompatibilityMeter";

export default async function Listings({ searchParams }) {
  const dbUser = await currentDbUser();

  const location = searchParams?.location || "";
  const maxBudget = searchParams?.maxBudget || "";

  let query = supabaseAdmin.from("listings").select("*").eq("is_filled", false);
  if (location) query = query.ilike("location", `%${location}%`);
  if (maxBudget) query = query.lte("rent", Number(maxBudget));

  const { data: listings } = await query.order("created_at", { ascending: false });

  let profile = null;
  if (dbUser?.role === "tenant") {
    const { data } = await supabaseAdmin
      .from("tenant_profiles")
      .select("*")
      .eq("tenant_id", dbUser.id)
      .maybeSingle();
    profile = data;
  }

  // Score server-side for ranking, only if the tenant has a saved profile.
  let scored = listings || [];
  if (profile) {
    const withScores = await Promise.all(
      scored.map(async (listing) => ({
        listing,
        score: await getOrComputeScore(dbUser.id, listing, profile),
      }))
    );
    withScores.sort((a, b) => b.score.score - a.score.score);
    scored = withScores;
  } else {
    scored = scored.map((listing) => ({ listing, score: null }));
  }

  return (
    <main className="page">
      <Nav dbUser={dbUser} />
      <div className="container section--tight">
        <h1 className="title-lg">Browse rooms</h1>
        {!profile && dbUser?.role === "tenant" && (
          <p className="mb-6" style={{ fontSize: "0.875rem", color: "rgb(var(--brass))" }}>
            <Link href="/tenant/profile" className="link-underline">
              Set your preferences
            </Link>{" "}
            to see compatibility scores.
          </p>
        )}

        <form className="filter-bar" method="GET">
          <input
            name="location"
            defaultValue={location}
            placeholder="Filter by location"
            className="input input--grow"
          />
          <input
            name="maxBudget"
            defaultValue={maxBudget}
            type="number"
            placeholder="Max rent"
            className="input input--narrow"
          />
          <button className="btn btn-primary">Filter</button>
        </form>

        {scored.length === 0 && <p className="muted">No listings match yet — check back soon.</p>}

        <div className="stack">
          {scored.map(({ listing, score }) => (
            <Link key={listing.id} href={`/listings/${listing.id}`} className="listing-row">
              {listing.photos?.[0] && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img className="listing-thumb" src={listing.photos[0]} alt="" />
              )}
              <div className="listing-row-body">
                <h2 className="title-sm">{listing.title}</h2>
                <p className="muted">
                  {listing.location} · ₹{listing.rent}/mo · from{" "}
                  {new Date(listing.available_from).toLocaleDateString()}
                </p>
              </div>
              {score && (
                <CompatibilityMeter
                  score={score.score}
                  explanation={score.explanation}
                  source={score.source}
                  static
                />
              )}
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
