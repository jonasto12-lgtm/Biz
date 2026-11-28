// Small HTTP helpers shared by every function. _headers does not apply to function responses, so set headers here.
const BASE_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
};

export const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...BASE_HEADERS, ...extra } });

export const error = (status, message, extra = {}) => json({ error: message, ...extra }, status);

/** Parse a JSON body with a size cap. Returns [data, errorResponse]. */
export async function readJson(req, maxBytes = 64_000) {
  const text = await req.text();
  if (text.length > maxBytes) return [null, error(413, "Request too large.")];
  try {
    return [text ? JSON.parse(text) : {}, null];
  } catch {
    return [null, error(400, "Body must be valid JSON.")];
  }
}

export const requireMethod = (req, ...methods) =>
  methods.includes(req.method) ? null : error(405, "Method not allowed.");

export const env = (name) => (typeof Netlify !== "undefined" && Netlify.env?.get?.(name)) || process.env[name] || "";
