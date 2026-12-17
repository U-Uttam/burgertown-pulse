"use client";

import { useState } from "react";
import { Lock, Sparkles, ShieldCheck, ArrowRight } from "lucide-react";

interface AuthGateProps {
  onSuccess: (user: { email: string; name: string; role: string }) => void;
}

export function AuthGate({ onSuccess }: AuthGateProps) {
  const [email, setEmail] = useState("admin@burgertown.in");
  const [password, setPassword] = useState("burrito2026");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(demo: boolean) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(demo ? { demo: true } : { email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed");
        return;
      }
      onSuccess(data.user);
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-emerald-950/30 via-[#090d16] to-[#090d16]">
      <div className="w-full max-w-md rounded-2xl border border-slate-800/80 bg-slate-900/70 backdrop-blur-xl p-8 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">
              Burger Town Pulse
            </h1>
            <p className="text-xs text-slate-400">
              Revenue &amp; Operations Intelligence · 300K POS Records
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => handleLogin(true)}
          className="w-full mb-5 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-semibold py-3 px-4 transition-all shadow-lg shadow-emerald-500/20 cursor-pointer disabled:opacity-60"
        >
          <ShieldCheck className="h-4 w-4" />
          1-Click Reviewer Access (Demo)
          <ArrowRight className="h-4 w-4" />
        </button>

        <div className="relative my-5">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-slate-800" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-slate-900 px-2.5 text-slate-500">
              Or sign in with credentials
            </span>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleLogin(false);
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              Work Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500/60"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500/60"
              required
            />
          </div>

          {error && (
            <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 hover:bg-slate-800 text-slate-200 font-medium py-2.5 px-4 text-sm transition-colors cursor-pointer disabled:opacity-60"
          >
            <Lock className="h-3.5 w-3.5" />
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p className="mt-5 text-[11px] text-center text-slate-500">
          Secured with HMAC-SHA256 HTTP-only session cookies.
        </p>
      </div>
    </div>
  );
}
