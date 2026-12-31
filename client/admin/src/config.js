// config.js (served next to index.html) wins so the release zip can be pointed at any API without rebuilding.
const runtime = window.QUENVYRA_CONFIG || {};

export const API_URL = runtime.apiUrl || import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";
export const AUTH_MODE = runtime.authMode || import.meta.env.VITE_AUTH_MODE || "local";
export const SUPABASE_URL = runtime.supabaseUrl || import.meta.env.VITE_SUPABASE_URL || "";
export const SUPABASE_PUBLISHABLE_KEY = runtime.supabasePublishableKey || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "";
