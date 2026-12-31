import { useState } from "react";
import { DEFAULT_SHOP_DOMAIN } from "../api/client.js";

// Reusable across the client widget and admin console — mirrors the
// shop_domain field every backend endpoint expects.
export default function ShopDomainField({ value, onChange }) {
  return (
    <div className="field">
      <label>Shop domain</label>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={DEFAULT_SHOP_DOMAIN} />
    </div>
  );
}

export function useAsyncAction() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const run = async (fn) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fn();
      setResult(data);
      return data;
    } catch (err) {
      setError(err.message || String(err));
      return null;
    } finally {
      setLoading(false);
    }
  };

  return { loading, error, result, run, setResult };
}
