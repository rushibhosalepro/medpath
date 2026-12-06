import { ShieldAlert } from "lucide-react";

export function Disclaimer() {
  return (
    <aside
      role="note"
      className="flex gap-3 rounded-xl border border-sev-moderate/30 bg-sev-moderate-soft p-4 text-sm leading-relaxed text-foreground"
    >
      <ShieldAlert className="mt-0.5 size-5 shrink-0 text-sev-moderate" aria-hidden />
      <p>
        <strong>Informational only, not medical advice.</strong> No warning does not mean a combination is safe, because
        this demo covers a small set of liver-enzyme interactions. Doses, kidney and liver function, genetics and other
        effects are not considered. Ask your pharmacist or doctor before changing anything.
      </p>
    </aside>
  );
}
