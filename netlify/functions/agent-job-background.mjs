// Background function (up to 15 minutes) for long agent jobs. The browser gets 202 at once and polls /api/agent-job-status.
// Idempotent: Netlify retries failed background runs, so an existing finished job is not run twice.
import { prepare } from "./agent-chat.mjs";
import { store } from "./_lib/store.mjs";
import { buildParams, readProposal, client, describeError } from "./_lib/claude.mjs";
import { createProposal } from "./_lib/proposals.mjs";

const validId = (id) => typeof id === "string" && /^[0-9a-f-]{36}$/.test(id);

export async function handle(req, fetchImpl = fetch, anthropic = null) {
  const [ctx, fail] = await prepare(req, fetchImpl);
  if (fail || !validId(ctx?.jobId)) return;
  const jobs = store("jobs");
  const key = `${ctx.caller.user.id}:${ctx.jobId}`;
  const existing = await jobs.get(key, { type: "json" });
  if (existing && existing.status !== "running") return;
  await jobs.setJSON(key, { status: "running", agent: ctx.agent.slug, startedAt: new Date().toISOString() });
  try {
    const api = anthropic || client();
    const stream = api.beta.messages.stream(buildParams(ctx.agent, ctx.messages, { maxTokens: 64000, stream: true }));
    const msg = await stream.finalMessage();
    const text = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("");
    let proposal = null, problem = null;
    if (msg.stop_reason === "refusal") problem = "The model declined this request.";
    else {
      const p = readProposal(msg);
      if (p?.invalid) problem = "The agent's proposal was malformed.";
      else if (p) {
        const out = await createProposal(ctx.caller, ctx.agent, p, fetchImpl);
        if (out.error) problem = out.error;
        else proposal = out.proposal;
      }
    }
    await jobs.setJSON(key, { status: "done", agent: ctx.agent.slug, text, proposal, error: problem, finishedAt: new Date().toISOString() });
  } catch (e) {
    console.error("agent-job failed", e?.status, e?.message);
    await jobs.setJSON(key, { status: "failed", agent: ctx.agent.slug, error: describeError(e), finishedAt: new Date().toISOString() });
  }
}

export default async (req) => { await handle(req); };
export const config = { path: "/api/agent-job", background: true };
