import { useEffect, useState } from "react";
import {
  GuardrailWidget,
  KnowledgeWidget,
  MockOrderWidget,
  PreferencesWidget,
  ProductSelectWidget,
  ReviewInsightsWidget,
  TicketDashboardWidget,
  TicketsWidget,
} from "@quenvyra/shopify-chat-widget/admin";
import { DEFAULT_SHOP_DOMAIN } from "../api/client.js";
import { API_URL } from "../config.js";
import { useShopifyEnabled } from "../health.js";
import ShopDomainField from "../components/ShopDomainField.jsx";


const STORAGE_KEY = "qenvyra_admin_widgets";

// Each entry is one dashboard widget; the user picks which ones to show.
const WIDGETS = [
  { id: "stats", label: "Ticket dashboard", Widget: TicketDashboardWidget },
  { id: "reviews", label: "Product reviews", Widget: ReviewInsightsWidget, needsProduct: true },
  { id: "tickets", label: "Ticket queue", Widget: TicketsWidget, wide: true },
  { id: "knowledge", label: "Knowledge base", Widget: KnowledgeWidget, wide: true },
  { id: "preferences", label: "Preferences", Widget: PreferencesWidget },
  { id: "guardrail", label: "Guardrail", Widget: GuardrailWidget },
  { id: "seed", label: "Seed mock order", Widget: MockOrderWidget },
];

function loadEnabled() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(saved)) return saved;
  } catch {
    // fall through to defaults
  }
  return ["stats", "reviews", "tickets"];
}

export default function Admin({ getAccessToken, initialShopDomain, role }) {
  const [shopDomain, setShopDomain] = useState(initialShopDomain || DEFAULT_SHOP_DOMAIN);
  const [enabled, setEnabled] = useState(loadEnabled);
  const [productId, setProductId] = useState("");
  const shopifyEnabled = useShopifyEnabled(API_URL);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(enabled));
  }, [enabled]);

  const toggle = (id) =>
    setEnabled((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));

  const shared = { apiUrl: API_URL, shopDomain, withCredentials: !getAccessToken, getAccessToken, theme: { primary: "#19c6a5", radius: 12 } };
  const available = WIDGETS.filter((w) =>
    (w.id !== "seed" || shopifyEnabled) && (w.id !== "preferences" || role !== "support"));
  const visible = available.filter((w) => enabled.includes(w.id));

  return (
    <div>
      <div className="card">
        <h2>Admin Dashboard</h2>
        <p style={{ color: "#666", fontSize: 13 }}>
          Pick the widgets you want on your dashboard. Selection is saved in this browser.
        </p>
        <ShopDomainField value={shopDomain} onChange={setShopDomain} />
        <div className="widget-picker">
          {available.map((w) => (
            <label key={w.id}>
              <input type="checkbox" checked={enabled.includes(w.id)} onChange={() => toggle(w.id)} /> {w.label}
            </label>
          ))}
        </div>
      </div>

      {enabled.includes("reviews") && (
        <ProductSelectWidget {...shared} value={productId} onChange={setProductId} />
      )}

      <div className="dashboard-grid">
        {visible.map(({ id, Widget, wide, needsProduct }) => (
          <div key={id} className={wide ? "wide" : ""}>
            <Widget {...shared} {...(needsProduct ? { productId } : {})} />
          </div>
        ))}
      </div>
    </div>
  );
}
