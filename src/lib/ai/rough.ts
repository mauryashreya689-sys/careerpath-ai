/**
 * Unit III: Rough sets for incomplete information. Criteria evaluated on known attributes
 * form the lower approximation (certain matches); allowing unknowns to pass forms the
 * upper approximation (possible matches). The boundary region marks provisional results.
 */
import type { CareerDef, ProfileData } from "../knowledge/types";

export interface RoughCriterion { name: string; known: boolean; pass: boolean }

export interface RoughResult {
  lower: string[]; upper: string[]; boundary: string[];
  perCareer: Record<string, { status: "confirmed" | "provisional" | "unlikely"; missing: string[]; criteria: RoughCriterion[] }>;
}

export function roughApproximations(
  profile: ProfileData,
  careers: CareerDef[],
  evidence: Record<string, { interest: number; personality: number; academic: number; topSkillReady: boolean; topSkillsAssessed: boolean; subjectsKnown: boolean }>,
): RoughResult {
  const lower: string[] = [], upper: string[] = [], boundary: string[] = [];
  const perCareer: RoughResult["perCareer"] = {};
  const hasRiasec = !!profile.interests?.riasec && Object.keys(profile.interests.riasec).length >= 4;
  const hasPersonality = !!profile.personality && Object.keys(profile.personality).length >= 3;

  for (const c of careers) {
    const e = evidence[c.slug];
    const criteria: RoughCriterion[] = [
      { name: "Core skills assessed & near-ready", known: e.topSkillsAssessed, pass: e.topSkillReady },
      { name: "Key academic subjects on record", known: e.subjectsKnown, pass: e.academic >= 0.5 },
      { name: "Interest inventory completed", known: hasRiasec, pass: e.interest >= 0.55 },
      { name: "Personality questionnaire completed", known: hasPersonality, pass: e.personality >= 0.5 },
    ];
    const knownFail = criteria.some((k) => k.known && !k.pass);
    const unknowns = criteria.filter((k) => !k.known).map((k) => k.name);
    if (knownFail) {
      perCareer[c.slug] = { status: "unlikely", missing: unknowns, criteria };
      continue;
    }
    upper.push(c.slug);
    if (unknowns.length === 0) {
      lower.push(c.slug);
      perCareer[c.slug] = { status: "confirmed", missing: [], criteria };
    } else {
      boundary.push(c.slug);
      perCareer[c.slug] = { status: "provisional", missing: unknowns, criteria };
    }
  }
  return { lower, upper, boundary, perCareer };
}
