// Supabase login in the browser: project URL + publishable key only (fetched from /api/config).
import { esc } from "./ui.js";

let clientPromise = null;
export async function supabase() {
  if (!clientPromise) {
    clientPromise = (async () => {
      const cfg = await fetch("/api/config").then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
      if (!cfg.supabaseUrl || !cfg.supabasePublishableKey) return null;
      const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0/+esm");
      return createClient(cfg.supabaseUrl, cfg.supabasePublishableKey, { auth: { persistSession: true, detectSessionInUrl: true, flowType: "pkce" } });
    })().catch(() => null);
  }
  return clientPromise;
}

export async function session() {
  const sb = await supabase();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session || null;
}

export async function authFetch(url, init = {}) {
  const s = await session();
  const headers = new Headers(init.headers || {});
  if (s) headers.set("authorization", `Bearer ${s.access_token}`);
  return fetch(url, { ...init, headers });
}

/** Render a sign-in box (email/password + Google) into `el`. Calls onChange(session) whenever auth changes. */
export async function mountAuth(el, onChange) {
  const sb = await supabase();
  if (!sb) {
    el.innerHTML = '<p class="muted">Login is not configured yet. The site owner needs to add SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in Netlify.</p>';
    onChange(null);
    return;
  }
  let lastUser;
  const render = (s) => {
    if ((s?.user?.id || null) === lastUser) return;
    lastUser = s?.user?.id || null;
    if (s) {
      el.innerHTML = `<div class="row"><span>Signed in as <strong>${esc(s.user.email)}</strong></span><button type="button" class="btn-secondary" id="signout">Sign out</button></div>`;
      el.querySelector("#signout").onclick = () => sb.auth.signOut();
    } else {
      el.innerHTML = `
        <h2>Sign in</h2>
        <form id="signin" class="fields" novalidate>
          <div><label for="email">Email</label><input type="email" id="email" autocomplete="email" required></div>
          <div><label for="password">Password</label><input type="password" id="password" autocomplete="current-password" minlength="8" required></div>
        </form>
        <div class="row mt">
          <button type="submit" form="signin" class="btn-primary">Sign in</button>
          <button type="button" class="btn-secondary" id="signup">Create account</button>
          <button type="button" class="btn-secondary" id="google">Continue with Google</button>
        </div>
        <p id="auth-msg" role="status" class="muted"></p>`;
      const msg = el.querySelector("#auth-msg");
      const creds = () => ({ email: el.querySelector("#email").value.trim(), password: el.querySelector("#password").value });
      el.querySelector("#signin").onsubmit = async (e) => {
        e.preventDefault();
        const { error } = await sb.auth.signInWithPassword(creds());
        msg.textContent = error ? error.message : "";
      };
      el.querySelector("#signup").onclick = async () => {
        const { error } = await sb.auth.signUp({ ...creds(), options: { emailRedirectTo: location.origin + location.pathname } });
        msg.textContent = error ? error.message : "Check your email to confirm your account.";
      };
      el.querySelector("#google").onclick = () => sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname } });
    }
  };
  const { data } = await sb.auth.getSession();
  render(data.session);
  onChange(data.session);
  sb.auth.onAuthStateChange((_evt, s) => { render(s); onChange(s); });
}
