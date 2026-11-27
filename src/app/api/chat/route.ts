import { loadKnowledge, loadModels, type RecommendationPayload } from "@/lib/ai/engine";
import { chatSchema } from "@/lib/validation";
import { respond } from "@/lib/ai/chatbot";
import type { ProfileData } from "@/lib/knowledge/types";

export async function POST(req: Request) {
  const parsed = chatSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Message must be 1–800 characters." }, { status: 400 });
  const body = await req.json().catch(() => ({})) as { profile?: ProfileData; payload?: RecommendationPayload };
  try {
    const [kb, stored] = await Promise.all([loadKnowledge(), loadModels()]);
    const { reply, suggestions } = respond(parsed.data.message, {
      userName: "there",
      profile: body.profile ?? null,
      payload: body.payload ?? null,
      careers: kb.careers, resources: kb.resources, progress: {}, w2v: stored.w2v,
    });
    return Response.json({ reply, suggestions });
  } catch (e) {
    console.error("chat error", e);
    return Response.json({ error: "The coach hit an error. Please try again." }, { status: 500 });
  }
}
