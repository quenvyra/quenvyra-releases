import { useEffect, useState } from "react";

const unavailable = { shopify: false, categoryOnlyAsk: false };

export async function fetchCapabilities(apiUrl, signal) {
  if (!apiUrl) return unavailable;
  const base = apiUrl.trim().replace(/\/+$/, "");
  const response = await fetch(`${base}/health`, { signal, cache: "no-store", credentials: "omit" });
  if (!response.ok) return unavailable;
  const health = await response.json();
  if (health?.status !== "healthy") return unavailable;
  return {
    shopify: health?.capabilities?.shopify !== false,
    categoryOnlyAsk: health?.capabilities?.category_only_ask === true,
  };
}

function useCapabilities(apiUrl) {
  const [state, setState] = useState({ apiUrl: null, capabilities: unavailable });
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timeout = setTimeout(() => controller.abort(), 10000);
    fetchCapabilities(apiUrl, controller.signal)
      .then((capabilities) => { if (active) setState({ apiUrl, capabilities }); })
      .catch(() => { if (active) setState({ apiUrl, capabilities: unavailable }); })
      .finally(() => clearTimeout(timeout));
    return () => { active = false; clearTimeout(timeout); controller.abort(); };
  }, [apiUrl]);
  return state.apiUrl === apiUrl ? state.capabilities : unavailable;
}

export function useShopifyEnabled(apiUrl) {
  return useCapabilities(apiUrl).shopify;
}

export function useCategoryOnlyAsk(apiUrl) {
  return useCapabilities(apiUrl).categoryOnlyAsk;
}
