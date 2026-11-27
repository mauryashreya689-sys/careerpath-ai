import { cookies } from "next/headers";
import { setGuestCookie } from "@/lib/auth";

export async function POST() {
  const jar = await cookies();
  setGuestCookie(jar);
  return Response.redirect(new URL("/assessment", "http://localhost:3000"));
}
