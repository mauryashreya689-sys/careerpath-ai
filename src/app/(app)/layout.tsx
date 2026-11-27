import type { ReactNode } from "react";
import { getSessionUser, getGuestUser } from "@/lib/auth";
import { Shell } from "@/components/shell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = (await getSessionUser()) ?? getGuestUser();
  return <Shell user={user ?? null}>{children}</Shell>;
}
