import React from "react";
import ReactDOM from "react-dom/client";
import { HashRouter } from "react-router-dom";
import App from "./App.jsx";
import "@quenvyra/shopify-chat-widget/style.css";
import "./styles.css";


// Hash routes keep the GitHub Pages demo working without server rewrite rules.
ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </React.StrictMode>
);
