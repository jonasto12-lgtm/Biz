// Verify the caller's Supabase access token and role on the server. Never trust the browser's claim of a role.
import { env, error } from "./http.mjs";

/**
 * @returns {Promise<{user?:{id:string,email:string}, role?:string, fail?:Response}>}
 */
export async function getCaller(req, fetchImpl = fetch) {
  const url = env("SUPABASE_URL");
  const key = env("SUPABASE_PUBLISHABLE_KEY");
  if (!url || !key) return { fail: error(503, "Login is not configured yet (SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY).") };
  const auth = req.headers.get("authorization") || "";
  const m = auth.match(/^Bearer\s+([A-Za-z0-9._-]{20,4096})$/);
  if (!m) return { fail: error(401, "Sign in first.") };
  const token = m[1];

  const userRes = await fetchImpl(`${url}/auth/v1/user`, { headers: { apikey: key, authorization: `Bearer ${token}` } });
  if (!userRes.ok) return { fail: error(401, "Your session expired. Sign in again.") };
  const user = await userRes.json();
  if (!user?.id) return { fail: error(401, "Sign in first.") };

  // RLS lets a user read only their own profile row.
  const profRes = await fetchImpl(`${url}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=role`, {
    headers: { apikey: key, authorization: `Bearer ${token}`, accept: "application/json" },
  });
  const rows = profRes.ok ? await profRes.json() : [];
  const role = Array.isArray(rows) && rows[0]?.role ? rows[0].role : "user";
  return { user: { id: user.id, email: user.email || "" }, role };
}

/** Require role super_admin. Returns [caller, failResponse]. */
export async function requireSuperAdmin(req, fetchImpl = fetch) {
  const c = await getCaller(req, fetchImpl);
  if (c.fail) return [null, c.fail];
  if (c.role !== "super_admin") return [null, error(403, "Only the super admin can use the Agents page.")];
  return [c, null];
}
