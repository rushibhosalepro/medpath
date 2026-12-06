import { describe, expect, it } from "vitest";
import type { Finding } from "@/lib/medpath/contracts";
import { affectedBy, sayToPharmacist, verdictFor } from "@/lib/medpath/say";

const base: Finding = {
  id: "x",
  rule: "R1",
  severity: "high",
  score: 9,
  title: "t",
  summary: "s",
  victimId: "simvastatin",
  victimName: "Simvastatin",
  perpetratorName: "Clarithromycin",
  enzyme: "CYP3A4",
  enzymes: ["CYP3A4"],
  branches: [
    {
      inhibitorId: "clarithromycin",
      inhibitorName: "Clarithromycin",
      enzyme: "CYP3A4",
      edgeKind: "INHIBITS",
      strength: "strong",
      source: "FDA",
      sourceUrl: "u",
      substrateSource: "FDA",
      substrateSourceUrl: "u",
    },
  ],
  sources: ["FDA"],
  sourceUrls: ["u"],
  alternatives: [],
  cypher: [],
  ddinterLevel: null,
};

describe("say", () => {
  it("writes a first-person sentence for a blocked enzyme", () => {
    expect(sayToPharmacist(base)).toBe(
      "I take Simvastatin and Clarithromycin. Clarithromycin may block CYP3A4, which clears Simvastatin, so Simvastatin levels could rise. Can we check whether that matters?",
    );
  });
  it("picks the verdict from the worst severity", () => {
    expect(verdictFor([base]).tone).toBe("high");
    expect(verdictFor([{ ...base, severity: "moderate" }]).tone).toBe("moderate");
    expect(verdictFor([]).tone).toBe("none");
  });
  it("ignores listed pairs when a mechanism was found", () => {
    const pair: Finding = { ...base, id: "p", rule: "R5", victimId: "other", victimName: "Other" };
    expect(affectedBy([base, pair]).map((a) => a.id)).toEqual(["simvastatin"]);
    expect(affectedBy([pair]).map((a) => a.id)).toEqual(["other"]);
  });
});