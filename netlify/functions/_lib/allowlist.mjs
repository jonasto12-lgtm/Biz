// Paths agents may change through the Agent Console. Checked on the server at propose AND approve.
import path from "node:path";

export const ALLOWED_PREFIXES = ["public/", "docs/", "knowledge/", ".claude/agents/", ".claude/skills/", "tests/"];
export const DENIED_EXACT = ["public/_headers", "public/_redirects"];
export const ALLOWED_EXT = /\.(html|css|js|mjs|json|webmanifest|md|txt|svg)$/i;
export const MAX_FILE_BYTES = 200_000;

export function isAllowedPath(p) {
  if (typeof p !== "string" || p.length === 0 || p.length > 300) return false;
  if (p.startsWith("/") || p.includes("\\") || p.includes("\0") || /[\u0000-\u001f]/.test(p)) return false;
  const n = path.posix.normalize(p);
  if (n !== p || n.split("/").some((seg) => seg === ".." || seg === "." || seg === "")) return false;
  if (DENIED_EXACT.includes(n)) return false;
  if (!ALLOWED_EXT.test(n)) return false;
  return ALLOWED_PREFIXES.some((a) => n.startsWith(a));
}

export function checkProposal({ path: p, content, summary }) {
  if (!isAllowedPath(p)) return `Path "${String(p).slice(0, 120)}" is not on the allow-list.`;
  if (typeof content !== "string") return "Content must be text.";
  if (Buffer.byteLength(content, "utf8") > MAX_FILE_BYTES) return "File is larger than 200 KB.";
  if (/sk-ant-[A-Za-z0-9_-]{10,}|github_pat_[A-Za-z0-9_]{20,}|ghp_[A-Za-z0-9]{20,}/.test(content)) return "Content looks like it contains a secret.";
  if (typeof summary !== "string" || !summary.trim() || summary.length > 200) return "A one-line summary (max 200 chars) is required.";
  return null;
}
