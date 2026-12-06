import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GraphExplorer } from "@/components/medpath/GraphExplorer";
import type { MechanismEdge } from "@/lib/medpath/contracts";

const edges: MechanismEdge[] = [
  { id: "clarithromycin", name: "Clarithromycin", kind: "drug", rel: "INHIBITS", enzyme: "CYP3A4", level: "strong" },
  { id: "simvastatin", name: "Simvastatin", kind: "drug", rel: "SUBSTRATE_OF", enzyme: "CYP3A4", level: "sensitive" },
  { id: "warfarin", name: "Warfarin", kind: "drug", rel: "SUBSTRATE_OF", enzyme: "CYP2C9", level: "moderate" },
];

describe("GraphExplorer", () => {
  it("shows one enzyme at a time and switches when another is chosen", () => {
    const { container } = render(<GraphExplorer edges={edges} listIds={["simvastatin"]} />);
    // The list item picks the enzyme that opens first: CYP3A4 has two edges.
    expect(screen.getByRole("button", { name: "CYP3A4" })).toHaveAttribute("aria-pressed", "true");
    expect(container.querySelectorAll("svg line")).toHaveLength(2);
    expect(screen.getAllByText(/Clarithromycin/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "CYP2C9" }));
    expect(screen.getByRole("button", { name: "CYP2C9" })).toHaveAttribute("aria-pressed", "true");
    expect(container.querySelectorAll("svg line")).toHaveLength(1);
  });
});
