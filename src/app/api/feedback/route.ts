import { feedbackSchema } from "@/lib/validation";

export async function POST(req: Request) {
  const parsed = feedbackSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid feedback" }, { status: 400 });
  return Response.json({ ok: true });
}

export async function GET() {
  return Response.json({ feedback: [] });
}
