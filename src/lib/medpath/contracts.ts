export type MedicineKind = "drug" | "food" | "supplement" | "exposure";
export type Severity = "high" | "moderate" | "low" | "unrated";
export type RuleId = "R1" | "R2" | "R3" | "R4" | "R5";
export type EdgeKind = "INHIBITS" | "INDUCES" | "INTERACTS_WITH";

export interface Medicine {
  id: string;
  name: string;
  synonyms: string[];
  kind: MedicineKind;
  atcCode: string | null;
  atcName: string | null;
}

export interface PathBranch {
  inhibitorId: string;
  inhibitorName: string;
  enzyme: string | null;
  edgeKind: EdgeKind;
  strength: string | null;
  source: string;
  sourceUrl: string;
  substrateSource: string | null;
  substrateSourceUrl: string | null;
}

export interface SaferAlternative {
  id: string;
  name: string;
  atcCode: string;
  atcName: string;
}

export interface Finding {
  id: string;
  rule: RuleId;
  severity: Severity;
  score: number;
  title: string;
  summary: string;
  victimId: string;
  victimName: string;
  perpetratorName: string | null;
  enzyme: string | null;
  /** Every enzyme that clears the victim and is touched by this finding. */
  enzymes: string[];
  branches: PathBranch[];
  sources: string[];
  sourceUrls: string[];
  alternatives: SaferAlternative[];
  /** The Cypher file(s) that produced this finding, shown in the "Cypher used" panel. */
  cypher: { name: string; text: string }[];
  /** DDInter level for the same pair, when the dataset also lists it. */
  ddinterLevel: string | null;
}

export type WorkerRequest =
  | { type: "init" }
  | { type: "search"; requestId: number; query: string }
  | { type: "analyze"; requestId: number; ids: string[] }
  | { type: "graph"; requestId: number }
  | { type: "pairs"; requestId: number };

export type WorkerResponse =
  | { type: "ready"; catalogCount: number; edgeCount: number }
  | { type: "error"; message: string; requestId?: number }
  | { type: "search-results"; requestId: number; suggestions: Medicine[] }
  | { type: "findings"; requestId: number; findings: Finding[] }
  | { type: "graph"; requestId: number; edges: MechanismEdge[] }
  | { type: "pairs"; requestId: number; pairs: PairEdge[] };
/** One substrate, inhibitor or inducer edge between a medicine and an enzyme. */
export interface MechanismEdge {
  id: string;
  name: string;
  kind: MedicineKind;
  rel: "SUBSTRATE_OF" | "INHIBITS" | "INDUCES";
  enzyme: string;
  level: string;
}
/** A direct drug-drug interaction listed by DDInter. */
export interface PairEdge {
  a: string;
  b: string;
  level: "Major" | "Moderate" | "Minor";
}
