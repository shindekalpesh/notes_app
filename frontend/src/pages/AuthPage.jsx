import { useState } from "react";
import { useAuth } from "../auth.jsx";

// DRF returns errors like { username: ["..."], password: ["..."] } or { detail: "..." }
function readError(err) {
  const data = err.response?.data;
  if (!data) return "Can't reach the server. Check that the backend is running.";
  if (data.detail) return data.detail;
  return Object.entries(data)
    .map(([field, msgs]) => `${field}: ${[].concat(msgs).join(" ")}`)
    .join("\n");
}

export default function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ username: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const isLogin = mode === "login";
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (isLogin) await login(form.username, form.password);
      else await register(form.username, form.email, form.password);
    } catch (err) {
      setError(readError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <form className="auth-card" onSubmit={submit}>
        <h1>Notes</h1>
        <p className="auth-sub">
          {isLogin ? "Sign in to pick up where you left off." : "Create an account to start writing."}
        </p>

        <label>
          Username
          <input value={form.username} onChange={set("username")} autoComplete="username" required />
        </label>

        {!isLogin && (
          <label>
            Email
            <input type="email" value={form.email} onChange={set("email")} autoComplete="email" required />
          </label>
        )}

        <label>
          Password
          <input
            type="password"
            value={form.password}
            onChange={set("password")}
            autoComplete={isLogin ? "current-password" : "new-password"}
            minLength={isLogin ? undefined : 8}
            required
          />
        </label>

        {error && <p className="error" role="alert">{error}</p>}

        <button className="primary" disabled={busy}>
          {busy ? "Please wait…" : isLogin ? "Sign in" : "Create account"}
        </button>

        <button
          type="button"
          className="link"
          onClick={() => {
            setMode(isLogin ? "register" : "login");
            setError("");
          }}
        >
          {isLogin ? "New here? Create an account" : "Have an account? Sign in"}
        </button>
      </form>
    </main>
  );
}
