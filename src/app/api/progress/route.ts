import { progressSchema } from "@/lib/validation";

export async function POST(req: Request) {
  const parsed = progressSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid progress payload" }, { status: 400 });
  // Client-side persistence for guests; no server-side write required.
  return Response.json({ ok: true, done: parsed.data.done });
}

export async function GET() {
  return Response.json({ progress: {} });
}
