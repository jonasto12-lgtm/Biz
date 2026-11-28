// POST /api/agent-approve {id, action: "approve"|"reject"} -> commits the exact proposed file to main (super_admin only).
// The push to main triggers a Netlify redeploy.
import { json, error, readJson, requireMethod } from "./_lib/http.mjs";
import { requireSuperAdmin } from "./_lib/auth.mjs";
import { approveProposal, rejectProposal } from "./_lib/proposals.mjs";

export async function handle(req, fetchImpl = fetch) {
  const bad = requireMethod(req, "POST");
  if (bad) return bad;
  const [caller, fail] = await requireSuperAdmin(req, fetchImpl);
  if (fail) return fail;
  const [body, err] = await readJson(req, 2_000);
  if (err) return err;
  const out = body.action === "reject" ? await rejectProposal(caller, body.id) : await approveProposal(caller, body.id, fetchImpl);
  const { status, ...rest } = out;
  return status === 200 ? json({ ok: true, ...rest }) : error(status, rest.error);
}
export default (req) => handle(req);
export const config = { path: "/api/agent-approve" };
