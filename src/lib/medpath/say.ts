import type { Finding, Severity } from "./contracts";

function unique(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))];
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** A first-person sentence the user can read out or paste to a pharmacist. */
export function sayToPharmacist(finding: Finding): string {
  const others = unique(finding.branches.map((b) => b.inhibitorName));
  const who = joinNames(others);
  const victim = finding.victimName;
  const enzymes = joinNames(finding.enzymes);
  if (finding.rule === "R4")
    return `I take ${victim} together with ${who}. Between them they may block every way my body clears ${victim}. Can we check whether that matters?`;
  if (finding.rule === "R2")
    return `I take ${victim} and ${who}. ${who} may speed up the enzyme (${enzymes}) that clears ${victim}, so it might work less well. Can we check?`;
  if (finding.rule === "R5")
    return `I take ${victim} and ${who}, and an interaction database lists that pair${
      finding.ddinterLevel ? ` as ${finding.ddinterLevel.toLowerCase()}` : ""
    }. Can we check it?`;
  return `I take ${victim} and ${who}. ${who} may block ${enzymes}, which clears ${victim}, so ${victim} levels could rise. Can we check whether that matters?`;
}

export interface Verdict {
  tone: "high" | "moderate" | "none";
  eyebrow: string;
  headline: string;
}

const RANK: Record<Severity, number> = { high: 3, moderate: 2, low: 1, unrated: 0 };

export function verdictFor(findings: Finding[]): Verdict {
  const top = findings.reduce((best, f) => Math.max(best, RANK[f.severity]), -1);
  if (top >= 3) return { tone: "high", eyebrow: "Check first", headline: "Ask a pharmacist before the next dose." };
  if (top >= 1) return { tone: "moderate", eyebrow: "Worth a question", headline: "Mention these to your pharmacist." };
  if (top === 0) return { tone: "moderate", eyebrow: "Worth a question", headline: "A pharmacist can confirm these." };
  return { tone: "none", eyebrow: "No path found", headline: "Nothing matched in this dataset." };
}

export interface Affected {
  id: string;
  name: string;
  note: string;
  severity: Severity;
}

/** One entry per affected medicine, worst finding first. */
export function affectedBy(findings: Finding[]): Affected[] {
  const out = new Map<string, Affected>();
  // A listed pair has no single affected medicine, so only use it when nothing else was found.
  const mechanism = findings.filter((f) => f.rule !== "R5");
  for (const f of mechanism.length > 0 ? mechanism : findings) {
    const existing = out.get(f.victimId);
    if (existing && RANK[existing.severity] >= RANK[f.severity]) continue;
    out.set(f.victimId, {
      id: f.victimId,
      name: f.victimName,
      severity: f.severity,
      note: f.rule === "R2" ? "May work less well" : f.rule === "R5" ? "Listed interaction" : "Levels may rise",
    });
  }
  return [...out.values()];
}
