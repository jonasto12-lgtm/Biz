// Agent Console: list agents, chat (streamed), review a proposed diff, Approve -> commit to main -> Netlify redeploy.
import { mountAuth, authFetch } from "./auth.js";
import { esc } from "./ui.js";
import { lineDiff } from "./diff.js";

const $ = (id) => document.getElementById(id);
const consoleEl = $("console"), list = $("agent-list"), log = $("chatlog"), sendBtn = $("send");
let agents = [], current = null, history = [], proposal = null;

function bubble(role, text) {
  const div = document.createElement("div");
  div.className = `msg ${role}`;
  div.textContent = text;
  log.append(div);
  log.scrollTop = log.scrollHeight;
  return div;
}

async function showTeam() {
  try {
    const team = await (await fetch("/team.json")).json();
    $("team-list").innerHTML = team.map((a) => `<li><div class="agent-card"><span><strong>${esc(a.name)}</strong> · ${esc(a.slug)}</span><span class="meta">${esc(a.model)} · ${esc(a.description)}</span></div></li>`).join("");
  } catch { $("team").hidden = true; }
}
showTeam();

async function load(session) {
  consoleEl.hidden = true;
  $("team").hidden = false;
  document.getElementById("agents-error")?.remove();
  if (!session) return;
  const res = await authFetch("/api/agents");
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    document.getElementById("agents-error")?.remove();
    $("auth-box").insertAdjacentHTML("beforeend", `<p class="msg error" id="agents-error">${esc(data.error || "Could not load agents.")}${res.status === 403 ? " New accounts start as plain users; promote yours with supabase/manual/promote-super-admin.sql, then reload." : ""}</p>`);
    return;
  }
  agents = data.agents;
  $("team").hidden = true;
  $("ready").textContent = `${agents.length} agents. Claude API ${data.ready.claude ? "connected" : "not set (add ANTHROPIC_API_KEY)"}; GitHub ${data.ready.github ? "connected" : "not set (add GITHUB_TOKEN)"}.`;
  list.innerHTML = agents.map((a) => `<li><button type="button" aria-pressed="false" data-slug="${esc(a.slug)}"><span><strong>${esc(a.name)}</strong> · ${esc(a.slug)}</span><span class="meta">${esc(a.model)} (${esc(a.modelId)}) · ${esc(a.personality)}</span></button></li>`).join("");
  list.querySelectorAll("button").forEach((b) => (b.onclick = () => pick(b.dataset.slug)));
  consoleEl.hidden = false;
}

function pick(slug) {
  current = agents.find((a) => a.slug === slug);
  list.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.slug === slug)));
  history = [];
  log.innerHTML = "";
  $("chat-with").textContent = `Chatting with ${current.name} (${current.slug}, ${current.model}).`;
  sendBtn.disabled = false;
  $("prompt").focus();
}

function showProposal(p) {
  proposal = p;
  $("proposal").hidden = false;
  $("proposal-meta").innerHTML = `<strong>${esc(p.agentName)}</strong> proposes ${p.isNew ? "a new file" : "a change to"} <code>${esc(p.path)}</code>: ${esc(p.summary)}`;
  const d = lineDiff(p.oldContent, p.newContent);
  $("diff").innerHTML = d.map(([op, line]) => (op === "+" ? `<span class="add">+ ${esc(line)}</span>` : op === "-" ? `<span class="del">- ${esc(line)}</span>` : `  ${esc(line)}\n`)).join("");
  $("approve").disabled = false;
  $("reject").disabled = false;
  $("proposal-status").textContent = "";
  $("proposal").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

async function streamChat(payload, out) {
  const res = await authFetch("/api/agent-chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
  if (!res.ok || !res.body) {
    const e = await res.json().catch(() => ({}));
    throw new Error(e.error || `Request failed (${res.status}).`);
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "", text = "", err = null;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i); buf = buf.slice(i + 1);
      if (!line) continue;
      const ev = JSON.parse(line);
      if (ev.t === "text") { text += ev.v; out.textContent = text; }
      else if (ev.t === "status") out.textContent = text + "\n\n" + ev.v;
      else if (ev.t === "proposal") showProposal(ev.v);
      else if (ev.t === "error") err = ev.v;
    }
  }
  if (err && !text) throw new Error(err); // no empty reply bubble; the failed turn is dropped from history
  out.textContent = text || "(no text reply)";
  if (err) bubble("error", err);
  return text;
}

async function longJob(payload, out) {
  const jobId = crypto.randomUUID();
  const res = await authFetch("/api/agent-job", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...payload, jobId }) });
  if (res.status !== 202 && !res.ok) throw new Error(`Could not start the job (${res.status}).`);
  const started = Date.now();
  for (;;) {
    await new Promise((r) => setTimeout(r, 3000));
    const st = await (await authFetch(`/api/agent-job-status?id=${jobId}`)).json();
    out.textContent = `Working in the background... ${Math.round((Date.now() - started) / 1000)}s`;
    if (st.status === "done" || st.status === "failed") {
      out.textContent = st.text || "(no text reply)";
      if (st.error) bubble("error", st.error);
      if (st.proposal) showProposal(st.proposal);
      return st.text || "";
    }
    if (Date.now() - started > 16 * 60 * 1000) throw new Error("The job timed out.");
  }
}

$("chat-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = $("prompt").value.trim();
  if (!current || !text) return;
  $("prompt").value = "";
  bubble("user", text);
  history.push({ role: "user", content: text });
  const out = bubble("assistant", "...");
  sendBtn.disabled = true;
  const payload = { agent: current.slug, messages: history, file: $("file").value.trim() || undefined };
  try {
    const reply = $("long").checked ? await longJob(payload, out) : await streamChat(payload, out);
    history.push({ role: "assistant", content: reply || "(no reply)" });
  } catch (err) {
    out.remove();
    history.pop();
    bubble("error", err.message);
  } finally {
    sendBtn.disabled = false;
  }
});

$("clear-chat").onclick = () => { history = []; log.innerHTML = ""; };

async function decide(action) {
  if (!proposal) return;
  $("approve").disabled = true;
  $("reject").disabled = true;
  $("proposal-status").textContent = action === "approve" ? "Committing to main..." : "Rejecting...";
  const res = await authFetch("/api/agent-approve", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: proposal.id, action }) });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) { $("proposal-status").textContent = d.error || "Failed."; $("approve").disabled = false; $("reject").disabled = false; return; }
  $("proposal-status").innerHTML = action === "approve" ? `Committed. Netlify is redeploying now.${d.commitUrl ? ` <a href="${esc(d.commitUrl)}" target="_blank" rel="noopener noreferrer">View commit</a>` : ""}` : "Rejected.";
  proposal = null;
}
$("approve").onclick = () => decide("approve");
$("reject").onclick = () => decide("reject");

mountAuth($("auth-box"), load);
