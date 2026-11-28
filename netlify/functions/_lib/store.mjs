// Netlify Blobs wrapper with an in-memory fallback for local tests.
import { getStore } from "@netlify/blobs";

const memory = new Map();
function memStore(name) {
  const k = (key) => `${name}:${key}`;
  return {
    async get(key, opts = {}) {
      const v = memory.get(k(key));
      if (v === undefined) return null;
      return opts.type === "json" ? JSON.parse(v) : v;
    },
    async setJSON(key, value) { memory.set(k(key), JSON.stringify(value)); },
    async delete(key) { memory.delete(k(key)); },
  };
}

let forceMemory = false;
export const useMemoryStores = (on = true) => { forceMemory = on; memory.clear(); };

export function store(name) {
  const onNetlify = typeof Netlify !== "undefined" || process.env.NETLIFY_BLOBS_CONTEXT || process.env.NETLIFY;
  if (forceMemory || !onNetlify) return memStore(name);
  try {
    return getStore({ name, consistency: "strong" });
  } catch {
    // Outside Netlify (no Blobs context): fall back to memory so the app still works.
    return memStore(name);
  }
}
