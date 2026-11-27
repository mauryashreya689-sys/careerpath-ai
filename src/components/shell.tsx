"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, ClipboardList, Sparkles, Compass, GitCompareArrows, MessageSquareText, BookOpen, ShieldCheck, LogOut, Menu, X, GraduationCap } from "lucide-react";
import type { SessionUser } from "@/lib/auth";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/assessment", label: "Assessment", icon: ClipboardList },
  { href: "/recommendations", label: "Recommendations", icon: Sparkles },
  { href: "/careers", label: "Career Library", icon: Compass },
  { href: "/compare", label: "Compare", icon: GitCompareArrows },
  { href: "/chat", label: "AI Coach", icon: MessageSquareText },
  { href: "/methodology", label: "Methodology", icon: BookOpen },
];

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 shadow-md shadow-indigo-600/30">
        <GraduationCap className="h-5 w-5 text-white" />
      </span>
      {!compact && (
        <span className="text-[15px] font-bold tracking-tight text-slate-900">
          CareerPath <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">AI</span>
        </span>
      )}
    </Link>
  );
}

export function Shell({ user, children }: { user?: SessionUser | null; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const nav = (
    <nav className="flex-1 space-y-1 px-3">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(href + "/");
        return (
          <Link key={href} href={href} onClick={() => setOpen(false)}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all ${active ? "bg-indigo-50 text-indigo-700" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"}`}>
            <Icon className={`h-4.5 w-4.5 ${active ? "text-indigo-600" : "text-slate-400"}`} style={{ width: 18, height: 18 }} />
            {label}
          </Link>
        );
      })}
      {user?.role === "admin" && (
        <Link href="/admin" onClick={() => setOpen(false)}
          className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all ${pathname.startsWith("/admin") ? "bg-violet-50 text-violet-700" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"}`}>
          <ShieldCheck style={{ width: 18, height: 18 }} className={pathname.startsWith("/admin") ? "text-violet-600" : "text-slate-400"} />
          Admin Console
        </Link>
      )}
    </nav>
  );

  const footer = (
    <div className="border-t border-slate-100 p-3">
      <div className="flex items-center gap-3 rounded-xl px-2 py-2">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-xs font-bold text-white">
          {user?.name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase() ?? "GU"}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-semibold text-slate-800">{user?.name ?? "Guest"}</div>
          <div className="truncate text-[11px] text-slate-400">{user?.role === "admin" ? "Administrator" : user?.role === "guest" ? "Guest" : "Student"}</div>
        </div>
        {user ? (
          <button onClick={logout} title="Sign out" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-rose-500 cursor-pointer">
            <LogOut className="h-4 w-4" />
          </button>
        ) : (
          <Link href="/login" className="rounded-lg px-3 py-2 text-[12px] font-semibold text-indigo-600 hover:bg-indigo-50">Sign in</Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-slate-200/70 bg-white lg:flex">
        <div className="px-5 py-5"><Logo /></div>
        {nav}
        {footer}
      </aside>

      <div className="sticky top-0 z-40 flex items-center justify-between border-b border-slate-200/70 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
        <Logo />
        <button onClick={() => setOpen(!open)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 cursor-pointer">
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-30 bg-white pt-16 lg:hidden">
          <div className="flex h-full flex-col py-4">{nav}{footer}</div>
        </div>
      )}

      <main className="px-4 py-6 sm:px-6 lg:ml-60 lg:px-8 lg:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
