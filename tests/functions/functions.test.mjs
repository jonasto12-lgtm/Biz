// Function tests with fetch and the Claude client mocked. No network.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

process.env.SUPABASE_URL = "https://proj.supabase.co";
process.env.SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
process.env.ANTHROPIC_API_KEY = "test-key";
process.env.GITHUB_TOKEN = "test-token";

const { useMemoryStores } = await import("../../netlify/functions/_lib/store.mjs");
const { isAllowedPath, checkProposal } = await import("../../netlify/functions/_lib/allowlist.mjs");
const govcon = await import("../../netlify/functions/govcon.mjs");
const agentsList = await import("../../netlify/functions/agents-list.mjs");
const chat = await import("../../netlify/functions/agent-chat.mjs");
const approve = await import("../../netlify/functions/agent-approve.mjs");
const me = await import("../../netlify/functions/me.mjs");
const jobBg = await import("../../netlify/functions/agent-job-background.mjs");
const jobStatus = await import("../../netlify/functions/agent-job-status.mjs");

const TOKEN = "a".repeat(40);
const fx = (name) => JSON.parse(fs.readFileSync(new URL(`../fixtures/usaspending/${name}.json`, import.meta.url)));

/** Fake fetch: Supabase auth + profiles, GitHub contents, USAspending. */
function fakeFetch({ role = "super_admin", files = {}, puts = [], usaspending = true } = {}) {
  return async (url, init = {}) => {
    const u = String(url);
    const ok = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
    if (u.endsWith("/auth/v1/user")) return init.headers.authorization === `Bearer ${TOKEN}` ? ok({ id: "user-1", email: "owner@example.com" }) : ok({}, 401);
    if (u.includes("/rest/v1/profiles")) return ok([{ role }]);
    if (u.startsWith("https://api.github.com/")) {
      const path = decodeURIComponent(u.split("/contents/")[1].split("?")[0]);
      if (init.method === "PUT") {
        const b = JSON.parse(init.body);
        puts.push({ path, ...b });
        if (files[path] && b.sha !== files[path].sha) return ok({}, 409);
        return ok({ commit: { sha: "c0ffee", html_url: "https://github.com/x/commit/c0ffee" } }, 201);
      }
      const f = files[path];
      return f ? ok({ type: "file", sha: f.sha, content: Buffer.from(f.content).toString("base64") }) : ok({}, 404);
    }
    if (u.startsWith("https://api.usaspending.gov/")) {
      if (!usaspending) return ok({}, 500);
      const body = JSON.parse(init.body);
      if (u.includes("spending_by_award_count")) return ok(fx("award-count"));
      if (u.includes("awarding_agency")) return ok(fx("agencies"));
      const sa = body.filters.set_aside_type_codes;
      if (sa?.includes("SDVOSBC")) return ok(fx("naics-sdvosb"));
      if (sa?.includes("SBA")) return ok(fx("naics-small-business"));
      return ok(fx("naics-all"));
    }
    throw new Error("unexpected fetch " + u);
  };
}

const req = (path, { method = "GET", body, auth = true } = {}) =>
  new Request(`https://app.test${path}`, { method, headers: { ...(auth ? { authorization: `Bearer ${TOKEN}` } : {}), "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });

/** Fake Claude client whose stream yields text then optionally a propose_change tool call. */
function fakeClaude({ text = "Here is the change.", proposal = null, stop = null } = {}) {
  return {
    beta: {
      messages: {
        stream(params) {
          fakeClaude.last = params;
          const content = [{ type: "text", text }];
          if (proposal) content.push({ type: "tool_use", id: "t1", name: "propose_change", input: proposal });
          const events = [{ type: "content_block_delta", delta: { type: "text_delta", text } }];
          if (proposal) events.push({ type: "content_block_start", content_block: { type: "tool_use" } });
          return {
            async *[Symbol.asyncIterator]() { for (const e of events) yield e; },
            finalMessage: async () => ({ content, stop_reason: stop || (proposal ? "tool_use" : "end_turn") }),
          };
        },
      },
    },
  };
}
const readNdjson = async (res) => (await res.text()).trim().split("\n").map((l) => JSON.parse(l));

test.beforeEach(() => useMemoryStores(true));

test("allow-list", () => {
  assert.equal(isAllowedPath("public/index.html"), true);
  assert.equal(isAllowedPath("docs/README.md"), true);
  assert.equal(isAllowedPath(".claude/agents/deal-analyst.md"), true);
  for (const p of ["netlify/functions/govcon.mjs", "netlify.toml", "public/_headers", "public/../netlify.toml", "/etc/passwd", ".github/workflows/ci.yml", "supabase/migrations/x.sql", "package.json", "public//x.js", "public/./x.js", "public/a.exe"]) {
    assert.equal(isAllowedPath(p), false, p);
  }
  assert.match(checkProposal({ path: "public/x.js", content: "const k='sk-ant-abcdefghijklmnop'", summary: "s" }), /secret/);
});

test("govcon: rates a NAICS from USAspending and caches it", async () => {
  const f = fakeFetch();
  const res = await govcon.handle(req("/api/govcon", { method: "POST", body: { naics: "811210" }, auth: false }), f);
  assert.equal(res.status, 200);
  const d = await res.json();
  assert.equal(d.band, "High");
  assert.equal(d.cached, false);
  assert.equal(d.total, 2_400_000_000);
  assert.match(d.reason, /^High: \$2\.4B in FY\d{4} contracts/);
  const again = await (await govcon.handle(req("/api/govcon", { method: "POST", body: { naics: "811210" }, auth: false }), fakeFetch({ usaspending: false }))).json();
  assert.equal(again.cached, true);
});

test("govcon: bad NAICS and upstream failure", async () => {
  assert.equal((await govcon.handle(req("/api/govcon", { method: "POST", body: { naics: "abc" }, auth: false }), fakeFetch())).status, 400);
  assert.equal((await govcon.handle(req("/api/govcon", { method: "POST", body: { naics: "541512" }, auth: false }), fakeFetch({ usaspending: false }))).status, 502);
  assert.equal((await govcon.handle(req("/api/govcon", { method: "GET", auth: false }), fakeFetch())).status, 405);
});

test("agents list: 401 without token, 403 for user, 200 for super_admin", async () => {
  assert.equal((await agentsList.handle(req("/api/agents", { auth: false }), fakeFetch())).status, 401);
  assert.equal((await agentsList.handle(req("/api/agents"), fakeFetch({ role: "user" }))).status, 403);
  const res = await agentsList.handle(req("/api/agents"), fakeFetch());
  assert.equal(res.status, 200);
  const d = await res.json();
  assert.equal(d.agents.length, 16);
  const kai = d.agents.find((a) => a.slug === "orchestrator");
  assert.equal(kai.name, "Kai");
  assert.equal(kai.modelId, "claude-opus-5-5");
  assert.ok(!JSON.stringify(d).includes("test-key"));
});

test("me returns role", async () => {
  const d = await (await me.handle(req("/api/me"), fakeFetch({ role: "user" }))).json();
  assert.deepEqual(d, { email: "owner@example.com", role: "user" });
});

test("chat streams text; user role is blocked", async () => {
  assert.equal((await chat.handle(req("/api/agent-chat", { method: "POST", body: { agent: "deal-analyst", messages: [{ role: "user", content: "hi" }] } }), fakeFetch({ role: "user" }), fakeClaude())).status, 403);
  const res = await chat.handle(req("/api/agent-chat", { method: "POST", body: { agent: "deal-analyst", messages: [{ role: "user", content: "hi" }] } }), fakeFetch(), fakeClaude({ text: "Pass: 5x SDE." }));
  const lines = await readNdjson(res);
  assert.deepEqual(lines[0], { t: "text", v: "Pass: 5x SDE." });
  assert.equal(lines.at(-1).t, "done");
  assert.equal(fakeClaude.last.model, "claude-opus-5-5");
  assert.equal(fakeClaude.last.fallbacks, "default");
  assert.match(fakeClaude.last.system[0].text, /Hale/);
});

test("propose -> approve commits exactly the proposed content once", async () => {
  const files = { "public/index.html": { sha: "base1", content: "<p>old</p>" } };
  const puts = [];
  const f = fakeFetch({ files, puts });
  const res = await chat.handle(req("/api/agent-chat", { method: "POST", body: { agent: "ux-designer", file: "public/index.html", messages: [{ role: "user", content: "tweak copy" }] } }), f, fakeClaude({ proposal: { path: "public/index.html", content: "<p>new</p>", summary: "Tweak copy" } }));
  const lines = await readNdjson(res);
  const prop = lines.find((l) => l.t === "proposal").v;
  assert.equal(prop.oldContent, "<p>old</p>");
  assert.equal(prop.newContent, "<p>new</p>");
  assert.match(fakeClaude.last.messages.at(-1).content, /<working_file path="public\/index.html">/);

  const ok = await approve.handle(req("/api/agent-approve", { method: "POST", body: { id: prop.id } }), f);
  assert.equal(ok.status, 200);
  assert.equal(puts.length, 1);
  assert.equal(Buffer.from(puts[0].content, "base64").toString(), "<p>new</p>");
  assert.equal(puts[0].sha, "base1");
  assert.equal(puts[0].branch, "main");
  assert.match(puts[0].message, /^agent\(ux-designer\): Tweak copy — approved by owner@example.com$/);
  assert.equal((await approve.handle(req("/api/agent-approve", { method: "POST", body: { id: prop.id } }), f)).status, 409);
});

test("proposal to a denied path never becomes a proposal", async () => {
  const res = await chat.handle(req("/api/agent-chat", { method: "POST", body: { agent: "security-engineer", messages: [{ role: "user", content: "x" }] } }), fakeFetch(), fakeClaude({ proposal: { path: "netlify/functions/agent-approve.mjs", content: "evil", summary: "x" } }));
  const lines = await readNdjson(res);
  assert.ok(!lines.some((l) => l.t === "proposal"));
  assert.match(lines.find((l) => l.t === "error").v, /allow-list/);
});

test("approve rejects unknown ids and stale files", async () => {
  assert.equal((await approve.handle(req("/api/agent-approve", { method: "POST", body: { id: "00000000-0000-0000-0000-000000000000" } }), fakeFetch())).status, 404);
  const files = { "docs/a.md": { sha: "s1", content: "a" } };
  const f = fakeFetch({ files });
  const lines = await readNdjson(await chat.handle(req("/api/agent-chat", { method: "POST", body: { agent: "orchestrator", messages: [{ role: "user", content: "x" }] } }), f, fakeClaude({ proposal: { path: "docs/a.md", content: "b", summary: "b" } })));
  const id = lines.find((l) => l.t === "proposal").v.id;
  files["docs/a.md"].sha = "s2"; // someone else changed the file
  assert.equal((await approve.handle(req("/api/agent-approve", { method: "POST", body: { id } }), f)).status, 409);
});

test("background job writes a result the owner can poll", async () => {
  const jobId = "11111111-2222-3333-4444-555555555555";
  await jobBg.handle(req("/api/agent-job", { method: "POST", body: { agent: "qa-engineer", jobId, messages: [{ role: "user", content: "write tests" }] } }), fakeFetch(), fakeClaude({ text: "Done.", proposal: { path: "tests/unit/x.test.mjs", content: "// t", summary: "Add test" } }));
  const st = await (await jobStatus.handle(req(`/api/agent-job-status?id=${jobId}`), fakeFetch())).json();
  assert.equal(st.status, "done");
  assert.equal(st.text, "Done.");
  assert.equal(st.proposal.path, "tests/unit/x.test.mjs");
});

test("rate limit: 31st chat in an hour is refused", async () => {
  const f = fakeFetch();
  let last;
  for (let i = 0; i < 31; i++) last = await chat.handle(req("/api/agent-chat", { method: "POST", body: { agent: "link-checker", messages: [{ role: "user", content: "x" }] } }), f, fakeClaude());
  assert.equal(last.status, 429);
});
