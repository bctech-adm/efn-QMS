"use client";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { api, ApiError, type User } from "@/lib/api";

/** Shows a login form until a staff/admin session exists. */
export function LoginGate({ need, title, children }: { need: "staff" | "admin"; title: string; children: (user: User, logout: () => void) => ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<User>("/auth/me").then(setUser, () => setUser(null));
  }, []);

  async function login(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      setUser(await api<User>("/auth/login", { body: { username, password } }));
      setPassword("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Login gagal");
    }
  }

  async function logout() {
    await api("/auth/logout", { method: "POST" }).catch(() => undefined);
    setUser(null);
  }

  if (user === undefined) return <p style={{ padding: 24 }}>Memuat…</p>;
  if (user && (need === "staff" || user.role === "admin")) return <>{children(user, logout)}</>;

  return (
    <main className="phone-shell" style={{ justifyContent: "center" }}>
      <div className="brand">
        Oriental Kopi<small>{title}</small>
      </div>
      <form onSubmit={login} className="clay" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 14 }}>
        {user && <div className="error">Akun {user.username} tidak punya akses admin.</div>}
        <label className="field">
          Username
          <input className="input" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
        </label>
        <label className="field">
          Password
          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </label>
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        <button className="btn btn-primary btn-lg clay-g">Masuk</button>
        {user && (
          <button type="button" className="link-btn" onClick={logout}>
            Keluar dari {user.username}
          </button>
        )}
      </form>
    </main>
  );
}
