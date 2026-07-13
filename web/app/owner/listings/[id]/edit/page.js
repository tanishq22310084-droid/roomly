import { currentDbUser } from "@/lib/currentDbUser";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import Nav from "@/components/Nav";
import ListingForm from "../../new/ListingForm";

export const dynamic = "force-dynamic";

export default async function EditListingPage({ params }) {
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

  const { data: listing } = await supabaseAdmin
    .from("listings")
    .select("*")
    .eq("id", params.id)
    .maybeSingle();

  if (!listing || listing.owner_id !== dbUser.id) {
    return (
      <main className="page">
        <Nav dbUser={dbUser} />
        <div className="container container-sm section center">
          <p className="muted">Listing not found.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="page">
      <Nav dbUser={dbUser} />
      <ListingForm
        listingId={listing.id}
        initial={{
          title: listing.title,
          location: listing.location,
          rent: listing.rent,
          available_from: listing.available_from,
          room_type: listing.room_type,
          furnishing_status: listing.furnishing_status,
          photos: listing.photos || [],
        }}
      />
    </main>
  );
}
