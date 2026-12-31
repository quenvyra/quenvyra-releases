import { createClient } from "@supabase/supabase-js";

export function createHostedAuth(url, publishableKey, factory = createClient) {
  let origin;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || !parsed.hostname || parsed.username || parsed.password ||
        (parsed.pathname !== "/" && parsed.pathname !== "") || parsed.search || parsed.hash) {
      throw new Error("invalid URL");
    }
    origin = parsed.origin;
  } catch {
    throw new Error("Hosted sign-in requires a valid HTTPS Supabase project URL.");
  }
  const key = typeof publishableKey === "string" ? publishableKey.trim() : "";
  let allowedKey = key.startsWith("sb_publishable_");
  if (!allowedKey) {
    try {
      const parts = key.split(".");
      if (parts.length === 3) {
        const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
        allowedKey = JSON.parse(atob(payload)).role === "anon";
      }
    } catch {
      allowedKey = false;
    }
  }
  if (!allowedKey) {
    throw new Error("Hosted sign-in requires a Supabase publishable key, not a secret key.");
  }
  return factory(origin, key);
}

export async function currentAccessToken(client) {
  const { data, error } = await client.auth.getSession();
  if (error || !data.session?.access_token) {
    throw new Error("Administrator session is unavailable. Please sign in again.");
  }
  return data.session.access_token;
}

export async function authorizeAdminSession(apiUrl, session, fetcher = fetch) {
  let base;
  try {
    const url = new URL(apiUrl);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (url.username || url.password || url.search || url.hash ||
        (url.protocol !== "https:" && !(local && url.protocol === "http:"))) throw new Error();
    base = url.toString().replace(/\/$/, "");
  } catch {
    throw new Error("Hosted sign-in requires a secure API URL.");
  }
  if (!session?.access_token) throw new Error("Administrator session is unavailable. Please sign in again.");
  let response;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    response = await fetcher(`${base}/admin/session`, {
      headers: { Authorization: `Bearer ${session.access_token}` },
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      signal: controller.signal,
    });
  } catch {
    throw new Error("Unable to verify administrator access.");
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error("This account does not have administrator access.");
    }
    throw new Error("Unable to verify administrator access.");
  }
  const principal = await response.json().catch(() => null);
  if (!principal || !["owner", "support"].includes(principal.role) ||
      typeof principal.shop_domain !== "string" || !principal.shop_domain.trim()) {
    throw new Error("Unable to verify administrator access.");
  }
  return principal;
}

export function observeHostedSession(client, authorize, onState) {
  let active = true;
  let generation = 0;
  let changed = false;
  function update(session) {
    const current = ++generation;
    if (!session) {
      onState({ authenticated: false });
      return;
    }
    onState({ authenticated: null });
    Promise.resolve().then(() => authorize(session)).then(
      (principal) => {
        if (active && current === generation) onState({ authenticated: true, principal });
      },
      (error) => {
        if (active && current === generation) onState({ authenticated: false, error: error.message });
      },
    );
  }
  const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
    changed = true;
    if (active) update(session);
  });
  client.auth.getSession().then(({ data, error }) => {
    if (!active || changed) return;
    if (error) onState({ authenticated: false, error: "Unable to restore the administrator session." });
    else update(data?.session);
  }).catch(() => {
    if (active && !changed) onState({ authenticated: false, error: "Unable to restore the administrator session." });
  });
  return () => { active = false; generation++; subscription.unsubscribe(); };
}
