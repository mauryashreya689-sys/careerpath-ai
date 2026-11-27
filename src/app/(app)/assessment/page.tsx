import type { ProfileData } from "@/lib/knowledge/types";
import { AssessmentClient } from "./AssessmentClient";

export const dynamic = "force-dynamic";

export default function AssessmentPage() {
  return <AssessmentClient initial={{}} />;
}
