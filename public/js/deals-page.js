// Saved deals: Supabase (RLS: only your rows) when signed in, this device when a guest.
import { mountAuth, supabase } from "./auth.js";
import { esc, safeUrl, fmtX, local } from "./ui.js";

const box = document.getElementById("deals");

function list(rows, source) {
  if (!rows.length) { box.innerHTML = `<p class="empty">No saved deals ${source === "account" ? "in your account" : "on this device"} yet. Analyze one and tap Save deal.</p>`; return; }
  box.innerHTML = `
    <h2>${source === "account" ? "Your account" : "This device"}</h2>
    <table><thead><tr><th scope="col">Deal</th><th scope="col" class="num">Score</th><th scope="col" class="num">Multiple</th><th scope="col">Verdict</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody>
    ${rows.map((r) => `<tr>
      <td>${safeUrl(r.url) ? `<a href="${esc(safeUrl(r.url))}" rel="noopener noreferrer" target="_blank">${esc(r.title)}</a>` : esc(r.title)}<br><span class="muted">${esc(new Date(r.created_at).toLocaleDateString())}</span></td>
      <td class="num">${r.score != null ? Number(r.score).toFixed(1) : "—"}</td>
      <td class="num">${fmtX(r.result?.multiple)}</td>
      <td>${esc(r.result?.verdict || "")}</td>
      <td><button type="button" class="btn-secondary" data-del="${esc(r.id)}" aria-label="Delete ${esc(r.title)}">Delete</button></td>
    </tr>`).join("")}
    </tbody></table>`;
  box.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => remove(b.dataset.del, source)));
}

let current = null;
async function load(s) {
  current = s;
  if (s) {
    const sb = await supabase();
    const { data, error } = await sb.from("deals").select("id,title,url,result,score,created_at").order("created_at", { ascending: false }).limit(200);
    if (error) { box.innerHTML = `<p class="msg error">Could not load deals: ${esc(error.message)}</p>`; return; }
    list(data || [], "account");
  } else list(local.get("guestDeals", []), "device");
}

async function remove(id, source) {
  if (source === "account") {
    const sb = await supabase();
    await sb.from("deals").delete().eq("id", id);
  } else local.set("guestDeals", local.get("guestDeals", []).filter((d) => d.id !== id));
  load(current);
}

mountAuth(document.getElementById("auth-box"), load);
