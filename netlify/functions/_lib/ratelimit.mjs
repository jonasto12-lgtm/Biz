// Per-user rate limits for agent endpoints, stored in Netlify Blobs.
import { store } from "./store.mjs";
import { env } from "./http.mjs";

export const LIMITS = { chatPerHour: 30, proposalsPerDay: 10 };

/** Increment and check counters. Returns null if allowed, or a message if over the limit. */
export async function hit(userId, kind, now = new Date()) {
  const s = store("ratelimit");
  const day = now.toISOString().slice(0, 10);
  const hour = now.toISOString().slice(0, 13);
  const daily = Number(env("AGENT_DAILY_LIMIT")) || 100;
  const checks =
    kind === "proposal"
      ? [[`${userId}:proposal:${day}`, LIMITS.proposalsPerDay, "10 proposals a day"]]
      : [
          [`${userId}:chat:${hour}`, LIMITS.chatPerHour, "30 messages an hour"],
          [`${userId}:chat:${day}`, daily, `${daily} messages a day`],
        ];
  for (const [key, max, label] of checks) {
    const cur = (await s.get(key, { type: "json" })) || { n: 0 };
    if (cur.n >= max) return `Rate limit reached (${label}). Try again later.`;
  }
  for (const [key] of checks) {
    const cur = (await s.get(key, { type: "json" })) || { n: 0 };
    await s.setJSON(key, { n: cur.n + 1 });
  }
  return null;
}
