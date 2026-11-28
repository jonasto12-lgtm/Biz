// Shared UI: service worker, install hint, formatting.
export const fmtMoney = (x) => (x === null || x === undefined || !Number.isFinite(x) ? "undisclosed" : `$${Math.round(x).toLocaleString("en-US")}`);
export const fmtMoney2 = (x) => (Number.isFinite(x) ? `$${x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "undisclosed");
export const fmtX = (x) => (Number.isFinite(x) ? `${x.toFixed(2)}x` : "undisclosed");
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const safeUrl = (u) => (/^https?:\/\//i.test(String(u || "")) ? String(u) : "");

export const local = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
};

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}

// Install hint: Android gets a button (beforeinstallprompt); iOS gets Share -> Add to Home Screen text.
const hint = document.getElementById("install-hint");
if (hint && !matchMedia("(display-mode: standalone)").matches && !navigator.standalone) {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    const deferred = e;
    hint.textContent = "Install Deal Analyzer on this device for one-tap access, even offline. ";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn-primary";
    btn.textContent = "Install app";
    btn.addEventListener("click", async () => { deferred.prompt(); await deferred.userChoice; hint.hidden = true; });
    hint.append(btn);
    hint.hidden = false;
  });
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (isIOS) {
    hint.textContent = "Install on iPhone: tap Share, then Add to Home Screen.";
    hint.hidden = false;
  }
}
