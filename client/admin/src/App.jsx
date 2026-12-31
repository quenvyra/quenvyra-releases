import { useCallback, useEffect, useState } from "react";
import { Link, Route, Routes, useLocation, Navigate } from "react-router-dom";
import ClientWidget from "./pages/ClientWidget.jsx";
import Admin from "./pages/Admin.jsx";
import { API_URL, AUTH_MODE, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./config.js";
import { authorizeAdminSession, createHostedAuth, currentAccessToken, observeHostedSession } from "./hostedAuth.js";

let hostedAuth = null;
let configurationError = "";
if (AUTH_MODE === "hosted") {
  try {
    hostedAuth = createHostedAuth(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  } catch (error) {
    configurationError = error.message;
  }
} else if (AUTH_MODE !== "local") {
  configurationError = "Authentication mode must be local or hosted.";
}

async function sessionRequest(path, options = {}) {
  const response = await fetch(`${API_URL}/demo/${path}`, { ...options, credentials: "include" });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || "Unable to connect to the demo server.");
  }
  return response.json();
}

function Login({ onLogin, signIn, hosted }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await signIn(username, password);
      setPassword("");
      onLogin();
    } catch (err) {
      setError(err.message || "Unable to connect to the demo server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card">
      <h2>Sign in</h2>
      <form onSubmit={submit}>
        <div className="field">
          <label htmlFor="demo-username">{hosted ? "Email" : "Username"}</label>
          <input id="demo-username" type={hosted ? "email" : "text"} autoComplete="username" required value={username} onChange={(event) => setUsername(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="demo-password">Password</label>
          <input id="demo-password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
        </div>
        {error && <p role="alert">{error}</p>}
        <button disabled={loading} type="submit">{loading ? "Signing in..." : "Sign in"}</button>
      </form>
    </div>
  );
}

export default function App() {
  const location = useLocation();
  const [authenticated, setAuthenticated] = useState(null);
  const [principal, setPrincipal] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    if (configurationError) {
      setError(configurationError);
      setAuthenticated(false);
      return () => { active = false; };
    }
    if (hostedAuth) {
      const unsubscribe = observeHostedSession(
        hostedAuth, (session) => authorizeAdminSession(API_URL, session), (state) => {
          if (!active) return;
          setPrincipal(state.principal || null);
          setError(state.error || "");
          setAuthenticated(state.authenticated);
        },
      );
      return () => {
        active = false;
        unsubscribe();
      };
    }
    sessionRequest("session")
      .then((result) => active && setAuthenticated(result.authenticated))
      .catch(() => {
        if (active) {
          setError("Unable to connect to the demo server.");
          setAuthenticated(false);
        }
      });
    return () => { active = false; };
  }, []);

  const getAccessToken = useCallback(() => currentAccessToken(hostedAuth), []);

  async function signIn(username, password) {
    if (hostedAuth) {
      const { data, error: signInError } = await hostedAuth.auth.signInWithPassword({ email: username, password });
      if (signInError || !data.session) throw new Error("Unable to sign in. Check your credentials.");
      return;
    }
    await sessionRequest("login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
  }

  async function logout() {
    try {
      if (hostedAuth) {
        const { error: signOutError } = await hostedAuth.auth.signOut();
        if (signOutError) throw signOutError;
      } else {
        await sessionRequest("logout", { method: "POST" });
      }
      setAuthenticated(false);
    } catch (err) {
      setError(err.message || "Unable to sign out.");
    }
  }

  if (authenticated === null) return <div className="app-shell">Checking session...</div>;
  if (!authenticated) {
    return (
      <div className="app-shell">
        {location.pathname !== "/" && <Navigate to="/" replace />}
        {error && <p role="alert">{error}</p>}
        {!configurationError && <Login hosted={Boolean(hostedAuth)} signIn={signIn} onLogin={() => {
          if (!hostedAuth) { setError(""); setAuthenticated(true); }
        }} />}
      </div>
    );
  }
  return (
    <div className="app-shell">
      <nav className="top-nav">
        <Link className={location.pathname.startsWith("/client") ? "active" : ""} to="/client">Customer Widget</Link>
        <Link className={location.pathname.startsWith("/admin") ? "active" : ""} to="/admin">Admin Console</Link>
        <button className="secondary" onClick={logout}>Sign out</button>
      </nav>
      {error && <p role="alert">{error}</p>}
      <Routes>
        <Route path="/" element={<Navigate to="/client" replace />} />
        <Route path="/client" element={<ClientWidget initialShopDomain={principal?.shop_domain} />} />
        <Route path="/admin" element={<Admin initialShopDomain={principal?.shop_domain} role={principal?.role}
          getAccessToken={hostedAuth ? getAccessToken : undefined} />} />
      </Routes>
    </div>
  );
}
