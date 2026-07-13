import { currentDbUser } from "@/lib/currentDbUser";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// PATCH: change a user's role. This is how you promote someone to admin without
// dropping into the SQL editor.
export async function PATCH(req, { params }) {
  const dbUser = await currentDbUser();
  if (!dbUser || dbUser.role !== "admin") {
    return new Response("Forbidden", { status: 403 });
  }

  const { role } = await req.json();
  if (!["tenant", "owner", "admin"].includes(role)) {
    return new Response("Invalid role", { status: 400 });
  }

  // Guard against an admin demoting themselves and locking everyone out of
  // /admin — if they're the last one left, there'd be no way back in.
  if (params.id === dbUser.id && role !== "admin") {
    const { count } = await supabaseAdmin
      .from("users")
      .select("*", { count: "exact", head: true })
      .eq("role", "admin");
    if ((count ?? 0) <= 1) {
      return new Response("You're the only admin — promote someone else first", { status: 400 });
    }
  }

  const { error } = await supabaseAdmin.from("users").update({ role }).eq("id", params.id);
  if (error) return new Response(error.message, { status: 500 });

  return Response.json({ ok: true });
}

export async function DELETE(_req, { params }) {
  const dbUser = await currentDbUser();
  if (!dbUser || dbUser.role !== "admin") {
    return new Response("Forbidden", { status: 403 });
  }

  if (params.id === dbUser.id) {
    return new Response("You can't delete your own admin account", { status: 400 });
  }

  const { error } = await supabaseAdmin.from("users").delete().eq("id", params.id);
  if (error) return new Response(error.message, { status: 500 });

  return Response.json({ ok: true });
}
