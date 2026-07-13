import { randomUUID } from "crypto";
import { currentDbUser } from "@/lib/currentDbUser";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const BUCKET = "listing-photos";
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

// Uploads listing photos to Supabase Storage and returns their public URLs.
// The client never touches Supabase directly — the service-role key stays on
// the server, and we get to enforce type/size limits in one place.
export async function POST(req) {
  const dbUser = await currentDbUser();
  if (!dbUser || dbUser.role !== "owner") {
    return new Response("Forbidden", { status: 403 });
  }

  const form = await req.formData();
  const files = form.getAll("files").filter((f) => typeof f === "object");

  if (files.length === 0) return new Response("No files provided", { status: 400 });
  if (files.length > 6) return new Response("Max 6 photos per listing", { status: 400 });

  const urls = [];
  for (const file of files) {
    if (!ALLOWED.includes(file.type)) {
      return new Response(`Unsupported file type: ${file.type}. Use JPEG, PNG or WebP.`, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return new Response(`"${file.name}" is larger than 5 MB.`, { status: 400 });
    }

    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `${dbUser.id}/${randomUUID()}.${ext}`;

    const { error } = await supabaseAdmin.storage
      .from(BUCKET)
      .upload(path, Buffer.from(await file.arrayBuffer()), {
        contentType: file.type,
        upsert: false,
      });

    if (error) {
      console.error("Photo upload failed:", error.message);
      return new Response(`Upload failed: ${error.message}`, { status: 500 });
    }

    const { data } = supabaseAdmin.storage.from(BUCKET).getPublicUrl(path);
    urls.push(data.publicUrl);
  }

  return Response.json({ urls });
}
