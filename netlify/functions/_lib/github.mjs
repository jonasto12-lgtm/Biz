// GitHub Contents API with a fine-grained token limited to this one repository (Contents: read and write).
import { env } from "./http.mjs";

const API = "https://api.github.com";
const repo = () => env("GITHUB_REPO") || "jonasto12-lgtm/biz";
const branch = () => env("GITHUB_BRANCH") || "main";
const headers = () => ({
  accept: "application/vnd.github+json",
  "x-github-api-version": "2022-11-28",
  authorization: `Bearer ${env("GITHUB_TOKEN")}`,
  "user-agent": "business-deal-analyzer",
});
const encPath = (p) => p.split("/").map(encodeURIComponent).join("/");

export const githubConfigured = () => Boolean(env("GITHUB_TOKEN"));

/** @returns {Promise<{content:string, sha:string}|null>} null when the file does not exist */
export async function getFile(path, fetchImpl = fetch) {
  const res = await fetchImpl(`${API}/repos/${repo()}/contents/${encPath(path)}?ref=${encodeURIComponent(branch())}`, { headers: headers() });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub read failed (${res.status}).`);
  const data = await res.json();
  if (Array.isArray(data) || data.type !== "file") throw new Error("Path is not a file.");
  return { content: Buffer.from(data.content || "", "base64").toString("utf8"), sha: data.sha };
}

/** Create or update one file on main. Returns the commit URL. */
export async function putFile({ path, content, sha, message }, fetchImpl = fetch) {
  const body = { message, content: Buffer.from(content, "utf8").toString("base64"), branch: branch() };
  if (sha) body.sha = sha;
  const res = await fetchImpl(`${API}/repos/${repo()}/contents/${encPath(path)}`, {
    method: "PUT",
    headers: { ...headers(), "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (res.status === 409) throw Object.assign(new Error("The file changed on GitHub since this proposal. Ask the agent again."), { status: 409 });
  if (!res.ok) throw Object.assign(new Error(`GitHub commit failed (${res.status}).`), { status: 502 });
  const data = await res.json();
  return { commitUrl: data.commit?.html_url || "", commitSha: data.commit?.sha || "" };
}
