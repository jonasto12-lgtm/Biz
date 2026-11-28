// End-to-end: real browser (Chromium) on desktop, iPhone and Pixel sizes; axe accessibility scans; offline check.
// Run: npm run test:e2e
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { start } from "./server.mjs";

const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const { AxeBuilder } = await import("@axe-core/playwright");

const { server, url } = await start();
const browser = await chromium.launch();
test.after(async () => { await browser.close(); server.close(); });

const PROFILES = { desktop: { viewport: { width: 1280, height: 900 } }, iphone: devices["iPhone 13"], pixel: devices["Pixel 7"] };
const PAGES = ["/", "/deals.html", "/agents.html", "/how-it-works.html", "/resources.html", "/offline.html"];

async function fill(page, values) {
  for (const [k, v] of Object.entries(values)) await page.fill(`#${k}`, String(v));
}

for (const [name, profile] of Object.entries(PROFILES)) {
  test(`${name}: analyzer computes the hand-checked example`, async () => {
    const ctx = await browser.newContext(profile);
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error" && /Content Security Policy/.test(m.text())) errors.push(m.text()); });
    await page.goto(url + "/");
    await fill(page, { price: "1,000,000", sde: "300,000" });
    const result = page.locator("#result");
    await assert.doesNotReject(result.getByText("3.33x SDE").waitFor());
    assert.match(await result.innerText(), /DSCR 1\.49x · amber/);
    assert.match(await result.innerText(), /\$11,769\.32/);
    assert.match(await result.innerText(), /Not legal or financial advice/);
    const noScroll = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    assert.ok(noScroll, "no horizontal scroll");
    assert.deepEqual(errors, []);
    await ctx.close();
  });
}

test("flags: over $2M and above 3.5x appear as text, not color only", async () => {
  const page = await browser.newPage();
  await page.goto(url + "/");
  await fill(page, { price: "2,100,000", sde: "500,000" });
  await page.getByText("Over your $2M price cap").waitFor();
  await page.getByText(/above your 3\.5x limit/).waitFor();
  await page.close();
});

test("paste a listing, GovCon rating arrives, really-good alert shows funding", async () => {
  const page = await browser.newPage();
  await page.goto(url + "/");
  await page.fill("#paste", "Asking Price: $1,000,000\nCash Flow (SDE): $400,000\nLocation: Fort Lauderdale, FL\nNAICS: 811210");
  await page.click("#fill");
  await page.fill("#industry", "avionics test and calibration");
  await page.selectOption("#archetype", "3");
  await page.selectOption("#onsite", "hybrid");
  await page.fill("#topCustomerPct", "12");
  await page.getByText(/^High: \$2\.4B in FY\d{4} contracts/).waitFor();
  await page.getByRole("heading", { name: "How to fund it" }).waitFor();
  assert.match(await page.locator("#result").innerText(), /SBA 7\(a\) loan/);
  await page.close();
});

test("save as guest, then see it on the Saved page", async () => {
  const page = await browser.newPage();
  await page.goto(url + "/");
  await fill(page, { title: "Test Lab", price: "900,000", sde: "300,000" });
  await page.click("#save");
  await page.getByText("Saved on this device").waitFor();
  await page.goto(url + "/deals.html");
  await page.getByText("Test Lab").waitFor();
  await page.close();
});

test("agents page shows the sign-in gate, never the agent list", async () => {
  const page = await browser.newPage();
  await page.goto(url + "/agents.html");
  await page.getByText(/Login is not configured yet|Sign in/).first().waitFor();
  assert.equal(await page.locator("#console").isHidden(), true);
  await page.getByRole("heading", { name: "Meet the team" }).waitFor();
  await page.locator("#team-list li").nth(15).waitFor();
  assert.equal(await page.locator("#team-list li").count(), 16);
  assert.doesNotMatch(await page.locator("#team").innerText(), /You are |<file path=/, "no prompts leak");
  await page.close();
});

test("offline: installed shell still analyzes", async () => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(url + "/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await ctx.setOffline(true);
  await page.reload();
  await fill(page, { price: "1,000,000", sde: "300,000" });
  await page.getByText("3.33x SDE").waitFor();
  await page.goto(url + "/how-it-works.html");
  await page.getByRole("heading", { name: "How the verdict is built" }).waitFor();
  await ctx.close();
});

test("manifest is installable", async () => {
  const page = await browser.newPage();
  const res = await page.goto(url + "/manifest.webmanifest");
  const m = await res.json();
  assert.ok(m.name && m.start_url && m.display === "standalone");
  const sizes = m.icons.map((i) => i.sizes);
  assert.ok(sizes.includes("192x192") && sizes.includes("512x512"));
  await page.close();
});

for (const p of PAGES) {
  for (const scheme of ["light", "dark"]) {
    test(`axe: ${p} (${scheme})`, async () => {
      const ctx = await browser.newContext({ colorScheme: scheme });
      const page = await ctx.newPage();
      await page.goto(url + p);
      if (p === "/") await fill(page, { price: "1,200,000", sde: "300,000", naics: "811210" });
      if (p === "/") await page.getByText(/^High:/).waitFor();
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      assert.deepEqual(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`), []);
      await ctx.close();
    });
  }
}
