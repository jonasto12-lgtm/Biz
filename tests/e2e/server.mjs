// Local test server: serves public/ with the _headers CSP, and runs the real govcon/config functions with fixture data.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const pub = path.join(root, "public");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webmanifest": "application/manifest+json", ".json": "application/json" };
const fx = (n) => fs.readFileSync(path.join(root, "tests/fixtures/usaspending", `${n}.json`), "utf8");
const csp = fs.readFileSync(path.join(pub, "_headers"), "utf8").match(/Content-Security-Policy: (.+)/)[1];

const fixtureFetch = async (url, init) => {
  const u = String(url), b = JSON.parse(init.body || "{}");
  const name = u.includes("award_count") ? "award-count" : u.includes("awarding_agency") ? "agencies" : b.filters?.set_aside_type_codes?.includes("SDVOSBC") ? "naics-sdvosb" : b.filters?.set_aside_type_codes?.includes("SBA") ? "naics-small-business" : "naics-all";
  return new Response(fx(name), { status: 200, headers: { "content-type": "application/json" } });
};

export async function start(port = 0) {
  delete process.env.SUPABASE_URL;
  const govcon = await import("../../netlify/functions/govcon.mjs");
  const config = (await import("../../netlify/functions/config.mjs")).default;
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const send = async (r) => { res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer())); };
    if (url.pathname === "/api/govcon") {
      const chunks = []; for await (const c of req) chunks.push(c);
      return send(await govcon.handle(new Request(url, { method: req.method, body: req.method === "POST" ? Buffer.concat(chunks) : undefined, headers: { "content-type": "application/json" } }), fixtureFetch));
    }
    if (url.pathname === "/api/config") return send(config());
    if (url.pathname.startsWith("/api/")) return send(new Response(JSON.stringify({ error: "Sign in first." }), { status: 401, headers: { "content-type": "application/json" } }));
    let p = path.join(pub, decodeURIComponent(url.pathname));
    if (!p.startsWith(pub)) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, "index.html");
    if (!fs.existsSync(p)) { res.writeHead(404); return res.end("not found"); }
    res.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream", "content-security-policy": csp });
    fs.createReadStream(p).pipe(res);
  });
  await new Promise((r) => server.listen(port, "127.0.0.1", r));
  return { server, url: `http://127.0.0.1:${server.address().port}` };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { url } = await start(Number(process.env.PORT) || 8888);
  console.log(`Test server on ${url}`);
}
