// POST /api/agent-chat {agent, messages, file?} -> streamed NDJSON: {"t":"text","v":...} lines, then a proposal or done.
// Streaming keeps the reply inside Netlify's 60-second limit. super_admin only.
import { error, readJson, requireMethod, env } from "./_lib/http.mjs";
import { requireSuperAdmin } from "./_lib/auth.mjs";
import { hit } from "./_lib/ratelimit.mjs";
import { findAgent, buildParams, sanitizeMessages, readProposal, client } from "./_lib/claude.mjs";
import { isAllowedPath } from "./_lib/allowlist.mjs";
import { getFile, githubConfigured } from "./_lib/github.mjs";
import { createProposal } from "./_lib/proposals.mjs";

/** Shared prep for chat and background jobs. Returns [ctx, failResponse]. */
export async function prepare(req, fetchImpl = fetch) {
  const [caller, fail] = await requireSuperAdmin(req, fetchImpl);
  if (fail) return [null, fail];
  if (!env("ANTHROPIC_API_KEY")) return [null, error(503, "ANTHROPIC_API_KEY is not set in Netlify.")];
  const [body, err] = await readJson(req, 300_000);
  if (err) return [null, err];
  const agent = findAgent(body.agent);
  if (!agent) return [null, error(404, "Unknown agent.")];
  const messages = sanitizeMessages(body.messages);
  if (!messages) return [null, error(400, "Send at least one user message.")];
  if (body.file) {
    if (!isAllowedPath(body.file)) return [null, error(400, "That file is not on the allow-list.")];
    if (githubConfigured()) {
      const f = await getFile(body.file, fetchImpl).catch(() => null);
      const note = f ? `<working_file path="${body.file}">\n${f.content.slice(0, 120_000)}\n</working_file>` : `<working_file path="${body.file}">(new file, does not exist yet)</working_file>`;
      messages[messages.length - 1] = { role: "user", content: `${note}\n\n${messages[messages.length - 1].content}` };
    }
  }
  const limited = await hit(caller.user.id, "chat");
  if (limited) return [null, error(429, limited)];
  return [{ caller, agent, messages, jobId: body.jobId }, null];
}

export async function handle(req, fetchImpl = fetch, anthropic = null) {
  const bad = requireMethod(req, "POST");
  if (bad) return bad;
  const [ctx, fail] = await prepare(req, fetchImpl);
  if (fail) return fail;
  const enc = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      const send = (obj) => controller.enqueue(enc.encode(JSON.stringify(obj) + "\n"));
      try {
        const api = anthropic || client();
        const stream = api.beta.messages.stream(buildParams(ctx.agent, ctx.messages, { maxTokens: 32000, stream: true }));
        for await (const ev of stream) {
          if (ev.type === "content_block_delta" && ev.delta?.type === "text_delta") send({ t: "text", v: ev.delta.text });
          if (ev.type === "content_block_start" && ev.content_block?.type === "tool_use") send({ t: "status", v: "Writing a proposed change..." });
        }
        const msg = await stream.finalMessage();
        if (msg.stop_reason === "refusal") send({ t: "error", v: "The model declined this request." });
        else if (msg.stop_reason === "max_tokens" && msg.content.some((b) => b.type === "tool_use")) send({ t: "error", v: "The proposed file was too long and got cut off. Try the long-job option." });
        else {
          const p = readProposal(msg);
          if (p?.invalid) send({ t: "error", v: "The agent's proposal was malformed. Ask again." });
          else if (p) {
            const out = await createProposal(ctx.caller, ctx.agent, p, fetchImpl);
            send(out.error ? { t: "error", v: out.error } : { t: "proposal", v: out.proposal });
          }
        }
        send({ t: "done" });
      } catch (e) {
        send({ t: "error", v: e?.status === 429 ? "Claude API rate limit hit. Wait a minute." : "The agent could not answer right now." });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(body, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}

export default (req) => handle(req);
export const config = { path: "/api/agent-chat" };
