import { getSessionUser, jsonError } from "@/lib/auth";
import { loadKnowledge, loadModels } from "@/lib/ai/engine";
import { trainAllModels, runGa } from "@/lib/ai/models";

export const maxDuration = 120;

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") return jsonError("Admin access required", 403);
  const body = (await req.json().catch(() => ({}))) as { mode?: string };
  try {
    const kb = await loadKnowledge();
    if (body.mode === "all") {
      const summary = await trainAllModels(kb);
      return Response.json({ ok: true, mode: "all", summary });
    }
    const stored = await loadModels();
    const ga = await runGa(kb, stored);
    return Response.json({ ok: true, mode: "ga", summary: { fitness: ga.fitness, baseline: ga.baseline, history: ga.history, weights: ga.weights } });
  } catch (e) {
    console.error("optimize error", e);
    return jsonError("Optimization failed. Check server logs.", 500);
  }
}
