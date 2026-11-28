// Example: build the GitHub Contents API request for an approved change (no network).
// Run: node knowledge/agent-console-engineer/examples/github-put.mjs
import assert from "node:assert/strict";

export function buildPut({ owner, repo, path, content, sha, agent, approver, summary }) {
  return {
    url: `https://api.github.com/repos/${owner}/${repo}/contents/${encodeURI(path)}`,
    init: {
      method: "PUT",
      headers: { accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28" },
      body: JSON.stringify({
        message: `agent(${agent}): ${summary} — approved by ${approver}`,
        content: Buffer.from(content, "utf8").toString("base64"),
        branch: "main",
        ...(sha ? { sha } : {}),
      }),
    },
  };
}

const req = buildPut({ owner: "jonasto12-lgtm", repo: "biz", path: "public/index.html", content: "hi", sha: "abc", agent: "ux-designer", approver: "owner", summary: "tweak copy" });
const body = JSON.parse(req.init.body);
assert.equal(req.url, "https://api.github.com/repos/jonasto12-lgtm/biz/contents/public/index.html");
assert.equal(body.content, "aGk=");
assert.equal(body.sha, "abc");
assert.match(body.message, /^agent\(ux-designer\)/);
console.log("github-put examples: all pass");
