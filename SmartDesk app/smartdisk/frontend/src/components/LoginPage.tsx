import { useEffect, useRef, useState } from "react";
import { isValidEmail, login, demoLogin, register, AuthError } from "../../ticket-utils";
import type { AuthUser } from "../types/ticket";

interface LoginPageProps {
  onLogin: (user: AuthUser) => void;
}

// The free-tier backend sleeps when idle. A network error usually means it is
// still waking up, so the demo buttons keep retrying for ~50s.
const RETRY_DELAY_MS = 5000;
const MAX_ATTEMPTS = 10;

const inputStyle = {
  width: "100%", padding: "8px 12px", borderRadius: "8px",
  border: "1px solid #d1d5db", fontSize: "14px", boxSizing: "border-box" as const,
};
const labelStyle = {
  display: "block", fontSize: "13px", fontWeight: "500",
  marginBottom: "4px", color: "#374151",
};

function LoginPage({ onLogin }: LoginPageProps) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [demoStatus, setDemoStatus] = useState("");
  // Stops a pending demo retry if the page goes away.
  const unmounted = useRef(false);
  // Reset on mount too: in development React's StrictMode mounts, unmounts and
  // mounts again, so a flag that is only ever set to true would stay stuck.
  useEffect(() => {
    unmounted.current = false;
    return () => { unmounted.current = true; };
  }, []);

  const handleSubmit = async () => {
    setError("");
    if (mode === "signup" && !name.trim()) {
      setError("Please enter your name");
      return;
    }
    if (!isValidEmail(email)) {
      setError("Please enter a valid email address");
      return;
    }
    if (mode === "signup" && password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    setLoading(true);
    try {
      const user = mode === "signin"
        ? await login(email.trim(), password)
        : await register(name.trim(), email.trim(), password);
      onLogin(user);
    } catch (error) {
      if (error instanceof AuthError) {
        setError(mode === "signin" ? "Invalid email or password" : error.message);
      } else {
        setError("Could not connect to server");
      }
    } finally {
      setLoading(false);
    }
  };

  // "Try as" buttons: no password — the server signs the visitor in to its demo account.
  const tryDemo = async (role: AuthUser["role"]) => {
    setError("");
    setLoading(true);
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      setDemoStatus(attempt === 1 ? "Signing in…" : `Waking up the server… (attempt ${attempt} of ${MAX_ATTEMPTS})`);
      try {
        const user = await demoLogin(role);
        if (!unmounted.current) onLogin(user);
        return;
      } catch (error) {
        if (unmounted.current) return;
        // A clear "no" from the server (e.g. too many tries) won't fix itself on retry.
        if (error instanceof AuthError) {
          setDemoStatus("");
          setError(error.message);
          setLoading(false);
          return;
        }
        if (attempt < MAX_ATTEMPTS) await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
      }
    }
    setDemoStatus("");
    setError("Could not reach the server. Please try again later.");
    setLoading(false);
  };

  const tabStyle = (active: boolean) => ({
    flex: 1, padding: "8px", border: "none", cursor: "pointer", fontSize: "14px",
    borderBottom: active ? "2px solid #1d4ed8" : "2px solid transparent",
    background: "transparent", color: active ? "#1d4ed8" : "#6b7280", fontWeight: active ? 600 : 400,
  });

  return (
    <div style={{ maxWidth: "400px", margin: "80px auto", padding: "32px",
      background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "12px",
      fontFamily: "sans-serif" }}>
      <h2 style={{ margin: "0 0 20px", color: "#111827" }}>SmartDesk</h2>

      <div style={{ display: "flex", marginBottom: "20px", borderBottom: "1px solid #e2e8f0" }}>
        <button style={tabStyle(mode === "signin")} onClick={() => { setMode("signin"); setError(""); }}>
          Sign in
        </button>
        <button style={tabStyle(mode === "signup")} onClick={() => { setMode("signup"); setError(""); }}>
          Sign up
        </button>
      </div>

      {error && (
        <div style={{ background: "#fef2f2", border: "1px solid #fca5a5",
          borderRadius: "8px", padding: "10px 14px", marginBottom: "16px",
          color: "#b91c1c", fontSize: "14px" }}>
          {error}
        </div>
      )}

      {mode === "signup" && (
        <div style={{ marginBottom: "12px" }}>
          <label style={labelStyle}>Your name</label>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Lars Nielsen" style={inputStyle} />
        </div>
      )}

      <div style={{ marginBottom: "12px" }}>
        <label style={labelStyle}>Email</label>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com" style={inputStyle} />
      </div>

      <div style={{ marginBottom: "20px" }}>
        <label style={labelStyle}>Password</label>
        <input type="password" value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={mode === "signup" ? "At least 8 characters" : "••••••••"}
          onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
          style={inputStyle} />
      </div>

      <button onClick={handleSubmit} disabled={loading}
        style={{ width: "100%", padding: "10px", borderRadius: "8px",
          border: "none", background: "#1d4ed8", color: "white",
          fontSize: "15px", fontWeight: "500", cursor: "pointer",
          opacity: loading ? 0.7 : 1 }}>
        {mode === "signin"
          ? (loading && !demoStatus ? "Signing in..." : "Sign in")
          : (loading && !demoStatus ? "Creating account..." : "Create customer account")}
      </button>

      {/* One-click demo access for portfolio visitors */}
      <div style={{ marginTop: "24px", paddingTop: "16px", borderTop: "1px solid #e2e8f0" }}>
        <div style={{ fontSize: "13px", color: "#6b7280", marginBottom: "8px", textAlign: "center" }}>
          Just looking around? Try the demo:
        </div>
        <div style={{ display: "flex", gap: "8px" }}>
          {(["customer", "staff"] as const).map((role) => (
            <button key={role} onClick={() => tryDemo(role)} disabled={loading}
              style={{ flex: 1, padding: "8px", borderRadius: "8px", border: "1px solid #d1d5db",
                background: "white", color: "#374151", fontSize: "14px", cursor: "pointer",
                opacity: loading ? 0.7 : 1 }}>
              Try as {role}
            </button>
          ))}
        </div>
        {demoStatus && (
          <div style={{ fontSize: "12px", color: "#6b7280", marginTop: "8px", textAlign: "center" }}>
            {demoStatus}
          </div>
        )}
      </div>
    </div>
  );
}

export default LoginPage;
