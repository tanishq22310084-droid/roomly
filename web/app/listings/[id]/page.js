export const dynamic = "force-dynamic";

import { currentDbUser } from "@/lib/currentDbUser";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getOrComputeScore } from "@/lib/scoreListing";
import Nav from "@/components/Nav";
import CompatibilityMeter from "@/components/CompatibilityMeter";
import PhotoGallery from "@/components/PhotoGallery";
import InterestButton from "./InterestButton";

export default async function ListingDetail({ params }) {
  const dbUser = await currentDbUser();

  const { data: listing } = await supabaseAdmin
    .from("listings")
    .select("*, owner:owner_id(name, email)")
    .eq("id", params.id)
    .maybeSingle();

  if (!listing) {
    return (
      <main className="page">
        <Nav dbUser={dbUser} />
        <div className="container container-sm section center">
          <p className="muted">Listing not found.</p>
        </div>
      </main>
    );
  }

  let score = null;
  let existingInterest = null;

  if (dbUser?.role === "tenant") {
    const { data: profile } = await supabaseAdmin
      .from("tenant_profiles")
      .select("*")
      .eq("tenant_id", dbUser.id)
      .maybeSingle();

    if (profile) score = await getOrComputeScore(dbUser.id, listing, profile);

    const { data: interest } = await supabaseAdmin
      .from("interests")
      .select("id, status")
      .eq("tenant_id", dbUser.id)
      .eq("listing_id", listing.id)
      .maybeSingle();
    existingInterest = interest;
  }

  return (
    <main className="page">
      <Nav dbUser={dbUser} />
      <div className="container container-md section--tight">
        <p className="eyebrow">{listing.location}</p>
        <h1 className="title-lg mb-4">{listing.title}</h1>

        <PhotoGallery photos={listing.photos} />

        <div className="listing-meta">
          <span>₹{listing.rent}/mo</span>
          <span>·</span>
          <span>Available {new Date(listing.available_from).toLocaleDateString()}</span>
          <span>·</span>
          <span className="capitalize">{listing.room_type}</span>
          <span>·</span>
          <span className="capitalize">{listing.furnishing_status}</span>
        </div>

        {score && (
          <div className="card mb-8">
            <p className="label-caps mb-2">Your compatibility</p>
            <CompatibilityMeter score={score.score} explanation={score.explanation} source={score.source} />
          </div>
        )}

        {dbUser?.role === "tenant" && (
          <InterestButton
            listingId={listing.id}
            initialStatus={existingInterest?.status}
            initialInterestId={existingInterest?.id}
          />
        )}

        {!dbUser && <p className="muted">Sign in as a tenant to express interest.</p>}
      </div>
    </main>
  );
}
