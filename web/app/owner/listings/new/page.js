import { currentDbUser } from "@/lib/currentDbUser";
import Nav from "@/components/Nav";
import ListingForm from "./ListingForm";

export const dynamic = "force-dynamic";

export default async function NewListingPage() {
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

  return (
    <main className="page">
      <Nav dbUser={dbUser} />
      <ListingForm />
    </main>
  );
}
