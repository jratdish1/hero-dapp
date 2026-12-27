/** Sign in for the site's operator. Visitors never need this page. */
import { useState, useCallback, type FormEvent } from "react";
import { csrfHeaders } from "@/lib/csrf";
import "@/mission/mission.css";

export default function LoginPage() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = useCallback(async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await csrfHeaders()) },
        body: JSON.stringify({ password }),
        credentials: "include",
      });

      const data = await res.json();

      if (res.ok && data.success) {
        window.location.href = "/dashboard";
      } else {
        setError(data.error || "That password didn’t work.");
      }
    } catch (err) {
      setError("The server didn’t answer. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [password]);

  return (
    <main className="mc grid content-start justify-items-center px-4 py-8 sm:py-20">
      <div className="mcp w-full max-w-md">
        <form onSubmit={handleSubmit} className="pane key form">
          <a href="/" className="mc-brand" aria-label="HERO home"><img src="/mission/mark.webp" width={38} height={38} alt="" />HERO</a>
          <div>
            <h1>Operator sign-in</h1>
            <p className="dim pt-2">For the people who run this site. To trade or check a wallet you don’t need an account.</p>
          </div>
          <div>
            <label htmlFor="op-pass">Password</label>
            <input id="op-pass" type="password" className="text-in" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} disabled={loading} autoFocus />
          </div>
          {error && <p role="alert" className="note warned">{error}</p>}
          <button type="submit" className="act big" disabled={loading || !password}>{loading ? "Signing in…" : "Sign in"}</button>
        </form>
      </div>
    </main>
  );
}
