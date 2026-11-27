"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Sparkles, ShieldCheck, Map, MessageSquareText, ArrowRight } from "lucide-react";
import { Logo } from "@/components/shell";
import { Button, Input, Field } from "@/components/ui";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState<string | null>(null);

  const submit = async (payload: { name?: string; email: string; password: string }, action: "login" | "register", key: string) => {
    setLoading(key);
    setError("");
    try {
      const res = await fetch(`/api/auth/${action}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Something went wrong."); setLoading(null); return; }
      router.push(data.user.role === "admin" ? "/admin" : "/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setLoading(null);
    }
  };

  const enterGuest = async () => {
    setLoading("guest");
    try {
      await fetch("/api/auth/guest", { method: "POST" });
      router.push("/assessment");
      router.refresh();
    } catch {
      setError("Could not start guest session. Please try logging in.");
      setLoading(null);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 lg:block">
        <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -right-16 h-96 w-96 rounded-full bg-fuchsia-400/20 blur-3xl" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <Logo />
          <div>
            <h2 className="max-w-md text-3xl font-extrabold leading-tight text-white">Career decisions, backed by evidence — not guesswork.</h2>
            <ul className="mt-8 space-y-4">
              {[
                [Sparkles, "8 AI signals fused into one transparent score"],
                [Map, "A*-optimized learning roadmaps with free resources"],
                [MessageSquareText, "A coach that cites your own numbers"],
                [ShieldCheck, "Rough-set confidence when data is incomplete"],
              ].map(([Icon, text], i) => {
                const I = Icon as typeof Sparkles;
                return (
                  <li key={i} className="flex items-center gap-3 text-[14px] text-indigo-100">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15"><I className="h-4 w-4 text-white" /></span>
                    {text as string}
                  </li>
                );
              })}
            </ul>
          </div>
          <p className="text-[12px] text-indigo-200">“The score breakdown matched my intuition — and showed me exactly what to learn next.” — demo student</p>
        </div>
      </div>

      <div className="flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm fade-up">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{mode === "login" ? "Welcome back" : "Create your account"}</h1>
          <p className="mt-1.5 text-[13px] text-slate-400">
            {mode === "login" ? "Sign in to continue your career journey." : "Free forever. Your assessment takes ~10 minutes."}
          </p>

          <form className="mt-7 space-y-4" onSubmit={(e) => { e.preventDefault(); submit(mode === "register" ? { name, email, password } : { email, password }, mode, "form"); }}>
            {mode === "register" && (
              <Field label="Full name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Aarav Sharma" required minLength={2} /></Field>
            )}
            <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@college.edu" required /></Field>
            <Field label="Password" hint={mode === "register" ? "At least 8 characters." : undefined}>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required minLength={mode === "register" ? 8 : 1} />
            </Field>
            {error && <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-[12px] font-medium text-rose-600">{error}</div>}
            <Button type="submit" loading={loading === "form"} className="w-full" size="lg">
              {mode === "login" ? "Sign in" : "Create account"} <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="my-6 flex items-center gap-3 text-[11px] font-medium uppercase tracking-wider text-slate-300">
            <span className="h-px flex-1 bg-slate-200" /> or try a demo <span className="h-px flex-1 bg-slate-200" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Button variant="secondary" loading={loading === "student"} onClick={() => submit({ email: "student@demo.com", password: "student123" }, "login", "student")}>
              Student demo
            </Button>
            <Button variant="secondary" loading={loading === "admin"} onClick={() => submit({ email: "admin@careerpath.ai", password: "admin123" }, "login", "admin")}>
              Admin demo
            </Button>
          </div>

          <div className="mt-4">
            <Button variant="ghost" onClick={enterGuest} className="w-full">
              Continue as guest (no account) → go straight to skills
            </Button>
          </div>

          <p className="mt-7 text-center text-[13px] text-slate-400">
            {mode === "login" ? (
              <>New here? <Link href="/register" className="font-semibold text-indigo-600 hover:underline">Create an account</Link></>
            ) : (
              <>Already registered? <Link href="/login" className="font-semibold text-indigo-600 hover:underline">Sign in</Link></>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
