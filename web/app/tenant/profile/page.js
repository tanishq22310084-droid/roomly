import { currentDbUser } from "@/lib/currentDbUser";
import Nav from "@/components/Nav";
import ProfileForm from "./ProfileForm";

export const dynamic = "force-dynamic";

export default async function TenantProfilePage() {
  const dbUser = await currentDbUser();

  if (!dbUser || dbUser.role !== "tenant") {
    return (
      <main className="page">
        <Nav dbUser={dbUser} />
        <div className="container container-sm section center">
          <p className="muted">This page is for tenants only.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="page">
      <Nav dbUser={dbUser} />
      <ProfileForm />
    </main>
  );
}
