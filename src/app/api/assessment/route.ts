import { loadKnowledge, loadModels, recommend, profileCompleteness } from "@/lib/ai/engine";
import { profileSchema } from "@/lib/validation";

export const maxDuration = 60;

export async function POST(req: Request) {
  const parsed = profileSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid assessment data" }, { status: 400 });
  const profile = parsed.data;
  const hasEvidence = Object.keys(profile.skills ?? {}).length >= 5 || Object.keys(profile.academics?.subjects ?? {}).length >= 2 || Object.keys(profile.interests?.riasec ?? {}).length >= 4;
  if (!hasEvidence) return Response.json({ error: "Please complete at least the academics, skills or interests section before generating recommendations." }, { status: 400 });
  try {
    const [kb, stored] = await Promise.all([loadKnowledge(), loadModels()]);
    const payload = await recommend(profile, kb, stored);
    return Response.json({ payload });
  } catch (e) {
    console.error("assessment error", e);
    return Response.json({ error: "Recommendation engine failed. Please try again." }, { status: 500 });
  }
}
