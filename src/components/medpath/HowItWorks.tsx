const STEPS = [
  {
    title: "Add what's on the bottles",
    body: "Search by generic or brand name. Foods, supplements and smoke count too: grapefruit juice and St John's wort change how the liver clears other medicines.",
  },
  {
    title: "MedPath traces the paths",
    body: "Your list is written into the graph as a MedList node. Five Cypher rules then walk from each item to the liver enzymes that clear it and to whatever blocks or speeds up those enzymes.",
  },
  {
    title: "You get something to act on",
    body: "Ranked warnings in plain English, the path behind each one, its sources, a sentence to read to the pharmacist and same-class alternatives. It never tells you to stop a medicine.",
  },
];

const RULES: { id: string; name: string; plain: string; graphOnly?: boolean }[] = [
  { id: "R1", name: "Blocked enzyme", plain: "A blocks the enzyme that clears B, so B can build up." },
  { id: "R2", name: "Sped-up enzyme", plain: "A speeds up the enzyme that clears B, so B may stop working." },
  { id: "R3", name: "Stacked blockers", plain: "Two or more items on the list block the same enzyme that B depends on.", graphOnly: true },
  {
    id: "R4",
    name: "Blocked escape route",
    plain: "Every enzyme that can clear B is blocked by something else on the list. B has no way out.",
    graphOnly: true,
  },
  { id: "R5", name: "Listed pair", plain: "DDInter lists the pair directly. Shown next to the mechanism when there is one." },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-heading" className="scroll-mt-6 border-t border-border bg-card">
      <div className="mx-auto max-w-[1180px] px-4 py-14">
        <h2 id="how-heading" className="font-serif text-[30px] font-bold">
          How it works
        </h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          A lookup table answers &ldquo;do A and B interact?&rdquo; MedPath answers &ldquo;why, and what else on this list
          is involved?&rdquo; by following paths.
        </p>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title} className="rounded-[14px] border border-border bg-background p-5">
              <span className="grid size-8 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                {i + 1}
              </span>
              <h3 className="mt-3 text-lg font-bold">{step.title}</h3>
              <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">{step.body}</p>
            </li>
          ))}
        </ol>
        <h3 className="mt-12 font-serif text-xl font-bold">What it looks for</h3>
        <ul className="mt-4 divide-y divide-border overflow-hidden rounded-[14px] border border-border">
          {RULES.map((rule) => (
            <li key={rule.id} className="flex flex-col gap-1 bg-background px-5 py-3 sm:flex-row sm:items-center sm:gap-4">
              <span className="w-10 shrink-0 font-mono text-sm font-bold text-primary">{rule.id}</span>
              <span className="w-48 shrink-0 font-bold">{rule.name}</span>
              <span className="flex-1 text-[15px] text-muted-foreground">{rule.plain}</span>
              {rule.graphOnly && (
                <span className="w-fit shrink-0 rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-primary">
                  needs a graph
                </span>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-muted-foreground">
          Not covered: dosing, kidney or liver function, genetics, and effects such as QT prolongation. No warning does
          not mean a combination is safe.
        </p>
      </div>
    </section>
  );
}
