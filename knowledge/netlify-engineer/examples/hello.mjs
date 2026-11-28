// Example: modern Netlify Function syntax.
export default async (req) => {
  if (req.method !== "GET") return new Response("Method not allowed", { status: 405 });
  return Response.json({ ok: true, time: new Date().toISOString() }, { headers: { "cache-control": "no-store" } });
};
export const config = { path: "/api/hello" };
