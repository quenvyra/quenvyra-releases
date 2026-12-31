import { useEffect, useState } from "react";
import { OrderLookupWidget, AskWidget, TicketWidget, ReviewWidget } from "@quenvyra/shopify-chat-widget";
import { DEFAULT_SHOP_DOMAIN } from "../api/client.js";
import { API_URL } from "../config.js";
import { useShopifyEnabled, useCategoryOnlyAsk } from "../health.js";
import ShopDomainField from "../components/ShopDomainField.jsx";

// Uses the published npm package, the same install a storefront would add.
export default function ClientWidget({ initialShopDomain }) {
  const [shopDomain, setShopDomain] = useState(initialShopDomain || DEFAULT_SHOP_DOMAIN);
  const [context, setContext] = useState("any");
  const [categories, setCategories] = useState([]);
  const [categoryError, setCategoryError] = useState("");
  const shopifyEnabled = useShopifyEnabled(API_URL);
  const categoryOnly = useCategoryOnlyAsk(API_URL);

  useEffect(() => {
    setContext((value) => categoryOnly ? (["any", "orders"].includes(value) ? "" : value) : (value || "any"));
  }, [categoryOnly]);

  useEffect(() => {
    const controller = new AbortController();
    setCategories([]);
    setContext(categoryOnly ? "" : "any");
    setCategoryError("");
    const params = new URLSearchParams({ shop_domain: shopDomain });
    fetch(`${API_URL}/knowledge/categories?${params}`, { credentials: "include", signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Could not load knowledge categories.");
        return response.json();
      })
      .then(setCategories)
      .catch((error) => { if (error.name !== "AbortError") setCategoryError(error.message); });
    return () => controller.abort();
  }, [shopDomain, categoryOnly]);
  const shared = {
    apiUrl: API_URL,
    shopDomain,
    withCredentials: true,
    theme: { primary: "#19c6a5", radius: 12 },
  };

  return (
    <div>
      <div className="card">
        <h2>Customer Support Widget (test client)</h2>
        <p style={{ color: "#666", fontSize: 13 }}>
          Simulates the widget a shopper would see embedded on a Hydrogen storefront.
        </p>
        <ShopDomainField value={shopDomain} onChange={setShopDomain} />
      </div>

      {shopifyEnabled && <OrderLookupWidget {...shared} />}
      <div className="card">
        <div className="field">
          <label htmlFor="ask-context">Ask context</label>
          <select id="ask-context" value={context} onChange={(event) => setContext(event.target.value)}>
            {categoryOnly ? <option value="">Select a knowledge category</option> : (
              <option value="any">Any (knowledge, orders, and tickets)</option>
            )}
            {!categoryOnly && shopifyEnabled && <option value="orders">Orders only</option>}
            {categories.map((category) => <option key={category} value={`category:${category}`}>{category}</option>)}
          </select>
          {categoryError && <p role="alert">{categoryError}</p>}
        </div>
      </div>
      <AskWidget {...shared} context={context} />
      <TicketWidget {...shared} />
      <ReviewWidget {...shared} />
    </div>
  );
}
