"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { ArrowRight, Sparkles } from "lucide-react";

export function GuestStartButton() {
  const router = useRouter();
  const go = async () => {
    try {
      await fetch("/api/auth/guest", { method: "POST" });
      router.push("/assessment");
      router.refresh();
    } catch {
      // fall back to login
      router.push("/login");
    }
  };
  return (
    <Button variant="ghost" onClick={go} className="w-full border border-slate-200" size="lg">
      <Sparkles className="h-4 w-4" /> Try without signing in — go straight to skills <ArrowRight className="h-4 w-4" />
    </Button>
  );
}
