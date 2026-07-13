import { currentDbUser } from "@/lib/currentDbUser";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// Admins can delete any listing (cascades to interests / scores / messages).
export async function DELETE(_req, { params }) {
  const dbUser = await currentDbUser();
  if (!dbUser || dbUser.role !== "admin") {
    return new Response("Forbidden", { status: 403 });
  }

  const { error } = await supabaseAdmin.from("listings").delete().eq("id", params.id);
  if (error) return new Response(error.message, { status: 500 });

  return Response.json({ ok: true });
}
