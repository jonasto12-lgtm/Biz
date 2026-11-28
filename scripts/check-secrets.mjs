// Build gate: fail if anything in public/ or the generated bundle looks like a secret.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const PATTERNS = [/sk-ant-[A-Za-z0-9_-]{10,}/, /github_pat_[A-Za-z0-9_]{20,}/, /ghp_[A-Za-z0-9]{20,}/, /sb_secret_[A-Za-z0-9_-]{10,}/];
const dirs = ["public", "netlify/functions/_generated"];
let bad = [];
function walk(d) {
  if (!fs.existsSync(d)) return;
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (!/\.(png|jpg|ico)$/.test(f)) {
      const t = fs.readFileSync(p, "utf8");
      if (PATTERNS.some((re) => re.test(t))) bad.push(path.relative(root, p));
    }
  }
}
dirs.forEach((d) => walk(path.join(root, d)));
if (bad.length) {
  console.error("check-secrets: possible secrets found in:\n" + bad.join("\n"));
  process.exit(1);
}
console.log("check-secrets: clean");
