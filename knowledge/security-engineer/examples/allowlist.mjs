// Example: server-side path allow-list for agent proposals.
// Run: node knowledge/security-engineer/examples/allowlist.mjs
import assert from "node:assert/strict";
import path from "node:path";

const ALLOW = ["public/", "docs/", "knowledge/", ".claude/agents/", ".claude/skills/", "tests/"];
const DENY = ["public/_headers"];

export function isAllowed(p) {
  if (typeof p !== "string" || !p || p.includes("\0") || p.startsWith("/") || p.includes("\\")) return false;
  const n = path.posix.normalize(p);
  if (n !== p || n.split("/").includes("..")) return false;
  if (DENY.includes(n)) return false;
  return ALLOW.some((a) => n.startsWith(a));
}

assert.equal(isAllowed("public/index.html"), true);
assert.equal(isAllowed("docs/README.md"), true);
assert.equal(isAllowed("netlify/functions/agent-approve.mjs"), false);
assert.equal(isAllowed("public/_headers"), false);
assert.equal(isAllowed("public/../netlify.toml"), false);
assert.equal(isAllowed("/etc/passwd"), false);
assert.equal(isAllowed(".github/workflows/ci.yml"), false);
console.log("allowlist examples: all pass");
