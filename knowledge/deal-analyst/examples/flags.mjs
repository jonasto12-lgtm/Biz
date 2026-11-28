// Example: implied multiple and buy-box flags.
// Run: node knowledge/deal-analyst/examples/flags.mjs
import assert from "node:assert/strict";

export function flags({ price, sde, ebitda }) {
  const earnings = sde ?? ebitda;
  const out = [];
  const multiple = earnings > 0 && price > 0 ? price / earnings : null;
  if (price > 2_000_000) out.push("over-price-cap");
  if (multiple !== null && multiple > 3.5) out.push("over-3.5x");
  if (sde != null && sde < 150_000) out.push("sde-too-small");
  if (multiple === null) out.push("incomplete");
  return { multiple, flags: out };
}

assert.deepEqual(flags({ price: 1_000_000, sde: 300_000 }).flags, []);
assert.equal(flags({ price: 1_000_000, sde: 300_000 }).multiple.toFixed(2), "3.33");
assert.deepEqual(flags({ price: 1_200_000, sde: 300_000 }).flags, ["over-3.5x"]);
assert.deepEqual(flags({ price: 2_100_000, sde: 700_000 }).flags, ["over-price-cap"]);
assert.deepEqual(flags({ price: 300_000, sde: 120_000 }).flags, ["sde-too-small"]);
assert.deepEqual(flags({ price: 500_000 }).flags, ["incomplete"]);
console.log("flags examples: all pass");
