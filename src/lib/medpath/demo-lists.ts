export interface DemoList {
  id: string;
  label: string;
  blurb: string;
  ids: string[];
}
export const DEMO_LISTS: DemoList[] = [
  {
    id: "morning-pills",
    label: "Mom's morning pills",
    blurb: "A statin, a heart pill, a blood thinner, an antibiotic and her daily grapefruit juice.",
    ids: ["simvastatin", "clarithromycin", "grapefruit_juice", "metoprolol", "warfarin"],
  },
  {
    id: "blocked-routes",
    label: "Blood thinner, blocked routes",
    blurb: "Two common prescriptions that together shut every exit warfarin has, plus one that slows metoprolol.",
    ids: ["warfarin", "fluconazole", "ciprofloxacin", "metoprolol", "paroxetine"],
  },
  {
    id: "herbal-trap",
    label: "Supplement that cancels a pill",
    blurb: "St. John's wort and tobacco smoke quietly speed up clearance of other medicines.",
    ids: ["st_johns_wort", "simvastatin", "tobacco_smoke", "theophylline"],
  },
  {
    id: "mood-and-sleep",
    label: "Antidepressants, both exits shut",
    blurb:
      "Duloxetine is cleared by CYP1A2 and CYP2D6. Fluvoxamine blocks one and paroxetine blocks the other, and melatonin shares the same pathway.",
    ids: ["duloxetine", "fluvoxamine", "paroxetine", "melatonin", "tramadol"],
  },
];
