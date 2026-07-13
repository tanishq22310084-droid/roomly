import { createClient } from "@supabase/supabase-js";

// Server-side only. Uses the service role key, which bypasses RLS.
// Never import this file from a Client Component.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

// Fail loudly and clearly instead of the cryptic "supabaseUrl is required"
// that createClient() throws deep inside a server render.
if (!url || !serviceKey) {
  throw new Error(
    "Supabase is not configured. Copy web/.env.example to web/.env.local and set " +
      "NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
  );
}

export const supabaseAdmin = createClient(url, serviceKey, {
  auth: { persistSession: false },
});
