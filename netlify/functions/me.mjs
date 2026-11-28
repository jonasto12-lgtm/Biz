// GET /api/me -> the signed-in user's role, checked on the server.
import { json, requireMethod } from "./_lib/http.mjs";
import { getCaller } from "./_lib/auth.mjs";

export async function handle(req, fetchImpl = fetch) {
  const bad = requireMethod(req, "GET");
  if (bad) return bad;
  const c = await getCaller(req, fetchImpl);
  if (c.fail) return c.fail;
  return json({ email: c.user.email, role: c.role });
}
export default (req) => handle(req);
export const config = { path: "/api/me" };
