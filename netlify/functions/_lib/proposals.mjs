// Two-step commit: propose (store with a hash) -> owner reviews diff -> approve commits exactly that content.
import crypto from "node:crypto";
import { store } from "./store.mjs";
import { checkProposal, isAllowedPath } from "./allowlist.mjs";
import { getFile, putFile, githubConfigured } from "./github.mjs";
import { hit } from "./ratelimit.mjs";

const sha256 = (s) => crypto.createHash("sha256").update(s, "utf8").digest("hex");

export async function createProposal(caller, agent, p, fetchImpl = fetch) {
  const problem = checkProposal(p);
  if (problem) return { error: problem };
  const limited = await hit(caller.user.id, "proposal");
  if (limited) return { error: limited };
  let current = null;
  if (githubConfigured()) current = await getFile(p.path, fetchImpl);
  const id = crypto.randomUUID();
  const record = {
    id, agent: agent.slug, agentName: agent.name, path: p.path, summary: p.summary.trim(), content: p.content,
    hash: sha256(p.content), baseSha: current?.sha || null, createdBy: caller.user.id, createdAt: new Date().toISOString(), status: "pending",
  };
  await store("proposals").setJSON(id, record);
  return { proposal: { id, agent: agent.slug, agentName: agent.name, path: p.path, summary: record.summary, isNew: !current, oldContent: current?.content ?? "", newContent: p.content } };
}

export async function approveProposal(caller, id, fetchImpl = fetch) {
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/.test(id)) return { status: 400, error: "Unknown proposal." };
  const s = store("proposals");
  const rec = await s.get(id, { type: "json" });
  if (!rec || rec.createdBy !== caller.user.id) return { status: 404, error: "Unknown proposal." };
  if (rec.status !== "pending") return { status: 409, error: "This proposal was already handled." };
  if (!isAllowedPath(rec.path) || sha256(rec.content) !== rec.hash) return { status: 400, error: "Proposal failed its integrity check." };
  if (!githubConfigured()) return { status: 503, error: "GITHUB_TOKEN is not set in Netlify." };
  const current = await getFile(rec.path, fetchImpl);
  if ((current?.sha || null) !== rec.baseSha) return { status: 409, error: "The file changed on GitHub since this proposal. Ask the agent again." };
  try {
    const out = await putFile({ path: rec.path, content: rec.content, sha: rec.baseSha, message: `agent(${rec.agent}): ${rec.summary} — approved by ${caller.user.email || caller.user.id}` }, fetchImpl);
    await s.setJSON(id, { ...rec, status: "committed", commitSha: out.commitSha, approvedAt: new Date().toISOString() });
    return { status: 200, ...out, path: rec.path };
  } catch (e) {
    return { status: e.status || 502, error: e.message };
  }
}

export async function rejectProposal(caller, id) {
  const s = store("proposals");
  const rec = typeof id === "string" ? await s.get(id, { type: "json" }) : null;
  if (!rec || rec.createdBy !== caller.user.id) return { status: 404, error: "Unknown proposal." };
  await s.setJSON(id, { ...rec, status: "rejected" });
  return { status: 200 };
}
