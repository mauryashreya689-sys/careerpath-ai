import type { RecommendationPayload } from "@/lib/ai/engine";
import { RecommendationsClient } from "./RecommendationsClient";

export const dynamic = "force-dynamic";

export default function RecommendationsPage() {
  return <RecommendationsClient />;
}
