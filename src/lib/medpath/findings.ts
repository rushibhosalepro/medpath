import type {
  Finding,
  PathBranch,
  RuleId,
  SaferAlternative,
  Severity,
} from "./contracts";

/** Runs one Cypher statement and returns its rows. Throws on engine errors. */
export type RunQuery = (cypher: string, params?: Record<string, unknown>) => any[];

export interface QuerySet {
  setMedList: string;
  writeMedList: string;
  r1: string;
  r2: string;
  r3: string;
  r4: string;
  r5: string;
  alternatives: string;
}

const RULE_ORDER: Record<RuleId, number> = { R4: 0, R3: 1, R1: 2, R2: 3, R5: 4 };
const SEVERITY_RANK: Record<Severity, number> = { high: 3, moderate: 2, low: 1, unrated: 0 };

const RULE_FILE: Record<RuleId, string> = {
  R1: "r1-inhibition.cypher",
  R2: "r2-induction.cypher",
  R3: "r3-stacked-inhibitors.cypher",
  R4: "r4-blocked-escape-routes.cypher",
  R5: "r5-direct-interaction.cypher",
};

const LIST_ID = "current";

function adverb(strength: string | null): string {
  if (strength === "strong") return "strongly";
  if (strength === "moderate") return "moderately";
  if (strength === "weak") return "weakly";
  return "";
}

function withAdverb(strength: string | null, verb: string): string {
  const a = adverb(strength);
  return a ? `${a} ${verb}` : verb;
}

/** "Simvastatin" -> "simvastatin", "St. John's wort" stays as written. */
export function inline(name: string): string {
  return /^[A-Z][a-z]/.test(name) && !name.startsWith("St.") ? name[0]!.toLowerCase() + name.slice(1) : name;
}

function role(sensitivity: string | null): string {
  if (sensitivity === "sensitive") return "the main enzyme that clears";
  if (sensitivity === "moderate") return "one of the enzymes that clear";
  return "an enzyme that helps clear";
}

function list(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

function inhibitionTail(victim: string, effect: string | null): string {
  if (effect === "active_metabolite_may_fall")
    return `${inline(victim)} may be converted less to its active form and work less well`;
  if (effect === "levels_may_change") return `${inline(victim)} levels may change`;
  return `${inline(victim)} levels may rise`;
}

function inductionTail(victim: string, effect: string | null): string {
  if (effect === "active_metabolite_may_fall")
    return `more of ${inline(victim)}'s active form may be produced, so its effect may be stronger`;
  if (effect === "levels_may_change") return `${inline(victim)} levels may change`;
  return `${inline(victim)} may be cleared faster and work less well`;
}

function maxSeverity(a: Severity, b: Severity): Severity {
  return SEVERITY_RANK[a] >= SEVERITY_RANK[b] ? a : b;
}

function ddinterToSeverity(level: string | null): Severity {
  if (level === "Major") return "high";
  if (level === "Moderate") return "moderate";
  if (level === "Minor") return "low";
  return "unrated";
}

function dedupe(values: (string | null | undefined)[]): string[] {
  return [...new Set(values.filter((v): v is string => !!v))];
}

function cypherFor(queries: QuerySet, rule: RuleId, withAlternatives: boolean) {
  const text: Record<RuleId, string> = {
    R1: queries.r1,
    R2: queries.r2,
    R3: queries.r3,
    R4: queries.r4,
    R5: queries.r5,
  };
  const out = [{ name: RULE_FILE[rule], text: text[rule].trim() }];
  if (withAlternatives) out.push({ name: "safer-alternatives.cypher", text: queries.alternatives.trim() });
  return out;
}

/** Writes the user's list into the graph, runs R1-R5 and shapes the rows for the UI. */
export function analyzeList(run: RunQuery, queries: QuerySet, ids: string[]): Finding[] {
  if (ids.length < 2) return [];
  run(queries.setMedList, { listId: LIST_ID });
  run(queries.writeMedList, { listId: LIST_ID, ids });
  const params = { listId: LIST_ID };

  const findings: Finding[] = [];

  const r3Rows = run(queries.r3, params);
  const r4Rows = run(queries.r4, params);
  // R3 and R4 already show each blocker and its enzyme, so a single-pair card for the same path would repeat them.
  const coveredByR3 = new Set(r3Rows.map((r: any) => `${r.victimId}|${r.enzyme}`));
  const coveredByR4 = new Set(r4Rows.flatMap((r: any) => r.blockers.map((b: any) => `${r.victimId}|${b.id}`)));

  for (const kind of ["R1", "R2"] as const) {
    const inhibit = kind === "R1";
    const rows: any[] = run(inhibit ? queries.r1 : queries.r2, params).filter(
      (r: any) => !coveredByR3.has(`${r.victimId}|${r.enzyme}`) && !coveredByR4.has(`${r.victimId}|${r.perpetratorId}`),
    );
    const groups = new Map<string, any[]>();
    for (const r of rows) {
      const key = `${r.perpetratorId}|${r.victimId}`;
      groups.set(key, [...(groups.get(key) ?? []), r]);
    }
    for (const group of groups.values()) {
      const r = group[0]; // rows arrive best score first
      const verb = inhibit ? "blocks" : "speeds up";
      const others = group.slice(1).map((g) => g.enzyme);
      const tail = inhibit ? inhibitionTail(r.victim, r.effect) : inductionTail(r.victim, r.effect);
      findings.push({
        id: `${kind}:${r.perpetratorId}:${r.victimId}`,
        rule: kind,
        severity: r.severity,
        score: r.score,
        title: `${r.perpetrator} can affect ${r.victim}`,
        summary:
          `${r.perpetrator} ${withAdverb(r.strength, verb)} ${r.enzyme}, ${role(r.sensitivity)} ${inline(r.victim)}, so ${tail}.` +
          (others.length ? ` It also ${verb} ${list(others)}.` : ""),
        victimId: r.victimId,
        victimName: r.victim,
        perpetratorName: r.perpetrator,
        enzyme: r.enzyme,
        enzymes: group.map((g) => g.enzyme),
        branches: group.map((g) => ({
          inhibitorId: g.perpetratorId,
          inhibitorName: g.perpetrator,
          enzyme: g.enzyme,
          edgeKind: inhibit ? ("INHIBITS" as const) : ("INDUCES" as const),
          strength: g.strength,
          source: inhibit ? g.inhibitorSource : g.inducerSource,
          sourceUrl: inhibit ? g.inhibitorSourceUrl : g.inducerSourceUrl,
          substrateSource: g.substrateSource,
          substrateSourceUrl: g.substrateSourceUrl,
        })),
        sources: dedupe(group.flatMap((g) => [inhibit ? g.inhibitorSource : g.inducerSource, g.substrateSource])),
        sourceUrls: dedupe(
          group.flatMap((g) => [inhibit ? g.inhibitorSourceUrl : g.inducerSourceUrl, g.substrateSourceUrl]),
        ),
        alternatives: [],
        cypher: cypherFor(queries, kind, true),
        ddinterLevel: null,
      });
    }
  }

  for (const r of r3Rows) {
    const blockers: any[] = r.blockers;
    const names = blockers.map((b) => b.name);
    findings.push({
      id: `R3:${r.victimId}:${r.enzyme}`,
      rule: "R3",
      severity: r.severity,
      score: r.score,
      title: `${blockers.length} medicines stack up on ${r.victim}`,
      summary: `${list(names)} ${blockers.length === 2 ? "both block" : "all block"} ${r.enzyme}, ${role(r.sensitivity)} ${inline(
        r.victim,
      )}. Together they can push ${inline(r.victim)} levels higher than any one of them would alone.`,
      victimId: r.victimId,
      victimName: r.victim,
      perpetratorName: list(names),
      enzyme: r.enzyme,
      enzymes: [r.enzyme],
      branches: blockers.map((b) => ({
        inhibitorId: b.id,
        inhibitorName: b.name,
        enzyme: r.enzyme,
        edgeKind: "INHIBITS" as const,
        strength: b.strength,
        source: b.source,
        sourceUrl: b.sourceUrl,
        substrateSource: r.substrateSource,
        substrateSourceUrl: r.substrateSourceUrl,
      })),
      sources: dedupe([...blockers.map((b) => b.source), r.substrateSource]),
      sourceUrls: dedupe([...blockers.map((b) => b.sourceUrl), r.substrateSourceUrl]),
      alternatives: [],
      cypher: cypherFor(queries, "R3", true),
      ddinterLevel: null,
    });
  }

  for (const r of r4Rows) {
    const blockers: any[] = r.blockers;
    const routes: string[] = [...r.routes].sort();
    const names = dedupe(blockers.map((b) => b.name));
    findings.push({
      id: `R4:${r.victimId}`,
      rule: "R4",
      severity: r.severity,
      score: r.score,
      title: `Every way the body clears ${inline(r.victim)} is blocked`,
      summary: `${r.victim} is cleared by ${list(routes)}. ${list(names)} ${
        names.length > 1 ? "block" : "blocks"
      } every one of them, so ${inline(r.victim)} has no easy way out and levels may rise sharply.`,
      victimId: r.victimId,
      victimName: r.victim,
      perpetratorName: list(names),
      enzyme: null,
      enzymes: routes,
      branches: blockers.map((b) => ({
        inhibitorId: b.id,
        inhibitorName: b.name,
        enzyme: b.enzyme,
        edgeKind: "INHIBITS" as const,
        strength: b.strength,
        source: b.source,
        sourceUrl: b.sourceUrl,
        substrateSource: b.substrateSource,
        substrateSourceUrl: b.substrateSourceUrl,
      })),
      sources: dedupe(blockers.flatMap((b) => [b.source, b.substrateSource])),
      sourceUrls: dedupe(blockers.flatMap((b) => [b.sourceUrl, b.substrateSourceUrl])),
      alternatives: [],
      cypher: cypherFor(queries, "R4", true),
      ddinterLevel: null,
    });
  }

  // R5 pairs. When R1/R2 already explain a pair, fold DDInter into that finding instead of
  // showing the same two medicines twice.
  const direct = run(queries.r5, params);
  for (const r of direct) {
    const covering = findings.filter(
      (f) =>
        f.rule !== "R5" &&
        ((f.victimId === r.victimId && f.branches.some((b) => b.inhibitorId === r.perpetratorId)) ||
          (f.victimId === r.perpetratorId && f.branches.some((b) => b.inhibitorId === r.victimId))),
    );
    if (covering.length) {
      for (const f of covering) {
        f.ddinterLevel = r.level;
        f.severity = maxSeverity(f.severity, ddinterToSeverity(r.level));
        f.sources = dedupe([...f.sources, "DDInter"]);
        f.sourceUrls = dedupe([...f.sourceUrls, r.sourceUrl]);
        f.cypher = [...f.cypher, { name: RULE_FILE.R5, text: queries.r5.trim() }];
      }
      continue;
    }
    findings.push({
      id: `R5:${r.perpetratorId}:${r.victimId}`,
      rule: "R5",
      severity: r.severity,
      score: r.score,
      title: `${r.perpetrator} and ${r.victim} are listed as interacting`,
      summary: `DDInter lists a ${String(r.level).toLowerCase()} interaction between ${r.perpetrator} and ${
        r.victim
      }. The source does not describe a liver-enzyme path for this pair.`,
      victimId: r.victimId,
      victimName: r.victim,
      perpetratorName: r.perpetrator,
      enzyme: null,
      enzymes: [],
      branches: [
        {
          inhibitorId: r.perpetratorId,
          inhibitorName: r.perpetrator,
          enzyme: null,
          edgeKind: "INTERACTS_WITH",
          strength: r.level,
          source: r.source,
          sourceUrl: r.sourceUrl,
          substrateSource: null,
          substrateSourceUrl: null,
        },
      ],
      sources: [r.source],
      sourceUrls: dedupe([r.sourceUrl]),
      alternatives: [],
      cypher: cypherFor(queries, "R5", false),
      ddinterLevel: r.level,
    });
  }

  // Safer alternatives: same ATC class, none of its enzymes in the blocked set, not already on the list.
  const cache = new Map<string, SaferAlternative[]>();
  for (const f of findings) {
    if (f.rule === "R5" || f.enzymes.length === 0) continue;
    const key = `${f.victimId}|${[...f.enzymes].sort().join(",")}`;
    if (!cache.has(key)) {
      const rows = run(queries.alternatives, { targetId: f.victimId, blockedEnzymes: f.enzymes });
      cache.set(
        key,
        rows
          .filter((a) => !ids.includes(a.id))
          .map((a) => ({ id: a.id, name: a.name, atcCode: a.atcCode, atcName: a.atcName })),
      );
    }
    f.alternatives = cache.get(key) ?? [];
  }

  return findings.sort(
    (a, b) =>
      SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity] ||
      RULE_ORDER[a.rule] - RULE_ORDER[b.rule] ||
      b.score - a.score ||
      a.title.localeCompare(b.title),
  );
}
