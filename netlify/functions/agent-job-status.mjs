// GET /api/agent-job-status?id=<uuid> -> status of the caller's own background job (super_admin only).
import { json, error, requireMethod } from "./_lib/http.mjs";
import { requireSuperAdmin } from "./_lib/auth.mjs";
import { store } from "./_lib/store.mjs";

export async function handle(req, fetchImpl = fetch) {
  const bad = requireMethod(req, "GET");
  if (bad) return bad;
  const [caller, fail] = await requireSuperAdmin(req, fetchImpl);
  if (fail) return fail;
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!/^[0-9a-f-]{36}$/.test(id)) return error(400, "Bad job id.");
  const job = await store("jobs").get(`${caller.user.id}:${id}`, { type: "json" });
  return json(job || { status: "queued" });
}
export default (req) => handle(req);
export const config = { path: "/api/agent-job-status" };
