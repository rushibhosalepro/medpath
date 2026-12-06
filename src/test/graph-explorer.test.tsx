import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GraphExplorer } from "@/components/medpath/GraphExplorer";
import type { MechanismEdge } from "@/lib/medpath/contracts";

const edges: MechanismEdge[] = [
  { id: "clarithromycin", name: "Clarithromycin", kind: "drug", rel: "INHIBITS", enzyme: "CYP3A4", level: "strong" },
  { id: "simvastatin", name: "Simvastatin", kind: "drug", rel: "SUBSTRATE_OF", enzyme: "CYP3A4", level: "sensitive" },
  { id: "warfarin", name: "Warfarin", kind: "drug", rel: "SUBSTRATE_OF", enzyme: "CYP2C9", level: "sensitive" },
];

describe("GraphExplorer", () => {
  it("draws every edge and lets an enzyme be isolated", () => {
    const { container } = render(<GraphExplorer edges={edges} listIds={["simvastatin"]} />);
    expect(container.querySelectorAll("line")).toHaveLength(3);
    expect(screen.getByText("Clarithromycin")).toBeInTheDocument();
    const button = screen.getByRole("button", { name: /CYP2C9/ });
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-pressed", "true");
  });
});
