// GET /api/config -> public settings for the browser. Only the Supabase URL and the publishable key, never secrets.
import { json, env } from "./_lib/http.mjs";

export default () =>
  json(
    { supabaseUrl: env("SUPABASE_URL") || null, supabasePublishableKey: env("SUPABASE_PUBLISHABLE_KEY") || null },
    200,
    { "cache-control": "public, max-age=300" },
  );
export const config = { path: "/api/config" };
