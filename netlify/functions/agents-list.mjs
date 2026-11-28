// GET /api/agents -> every agent in .claude/agents with name, model and personality (super_admin only).
import { json, requireMethod } from "./_lib/http.mjs";
import { requireSuperAdmin } from "./_lib/auth.mjs";
import { AGENTS } from "./_generated/agents.mjs";
import { publicAgent } from "./_lib/claude.mjs";
import { githubConfigured } from "./_lib/github.mjs";
import { env } from "./_lib/http.mjs";

export async function handle(req, fetchImpl = fetch) {
  const bad = requireMethod(req, "GET");
  if (bad) return bad;
  const [, fail] = await requireSuperAdmin(req, fetchImpl);
  if (fail) return fail;
  return json({
    agents: AGENTS.map(publicAgent),
    ready: { claude: Boolean(env("ANTHROPIC_API_KEY")), github: githubConfigured() },
  });
}
export default (req) => handle(req);
export const config = { path: "/api/agents" };
