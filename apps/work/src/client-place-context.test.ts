import { describe, expect, it } from "vitest";
import { createOpeningProofProject } from "./domain";
import { addRadiator } from "./radiator-authoring";
import { calculateDynamicOfferSummary } from "./calculation";
import { getClientPlaceContext } from "./client-place-context";
import { selectModelEntity, selectModelEntityService, showWholeResult } from "./smart-offer-interaction";

function proof() {
  const project = createOpeningProofProject("client-place");
  project.serviceAssignments = project.serviceAssignments.map((assignment) => ({
    ...assignment, included: assignment.id === "assignment-fine-putty-1", unitPriceEur: 5,
  }));
  return project;
}

describe("read-only client place context", () => {
  it("explains different wall shares using their net geometry, without changing the quote", () => {
    const project = proof();
    const original = structuredClone(project);
    const summary = calculateDynamicOfferSummary(project);
    const front = getClientPlaceContext(project, "room-1.wall-front")!;
    const back = getClientPlaceContext(project, "room-1.wall-back")!;
    expect(front.lines).toHaveLength(1);
    expect(back.lines).toHaveLength(1);
    expect(front.lines[0]!.breakdown.quantity.value).toBeCloseTo(4.2 * 2.6 - 0.9 * 2.1);
    expect(back.lines[0]!.breakdown.quantity.value).toBeCloseTo(4.2 * 2.6);
    expect(front.lines[0]!.breakdown.totalEur).toBeCloseTo((4.2 * 2.6 - 0.9 * 2.1) * 5);
    expect(front.label).toBe(project.room.surfaces.find(s => s.id === "room-1.wall-front")!.label);
    let interaction = selectModelEntity(project, front.entityId);
    interaction = selectModelEntityService(project, front.entityId, front.lines[0]!.assignmentId);
    expect(interaction.selectedEntity).toBe(front.entityId);
    expect(showWholeResult().selectedEntity).toBeNull();
    expect(calculateDynamicOfferSummary(project)).toEqual(summary);
    expect(project).toEqual(original);
  });

  it("distinguishes blank from explicit zero and excludes unchecked services", () => {
    const project = proof();
    delete project.serviceAssignments[0]!.unitPriceEur;
    const blank = getClientPlaceContext(project, "room-1.wall-front")!.lines[0]!.breakdown;
    expect(blank.unitPriceEur).toBeNull();
    expect(blank.totalEur).toBeNull();
    project.serviceAssignments[0]!.unitPriceEur = 0;
    const free = getClientPlaceContext(project, "room-1.wall-front")!.lines[0]!.breakdown;
    expect(free.unitPriceEur).toBe(0);
    expect(free.totalEur).toBe(0);
    project.serviceAssignments[0]!.included = false;
    expect(getClientPlaceContext(project, "room-1.wall-front")!.lines).toEqual([]);
  });

  it("never adds a local priced row that the canonical offer omits", () => {
    const project = proof();
    delete project.serviceAssignments[0]!.clientInfo;
    expect(calculateDynamicOfferSummary(project).lines).toEqual([]);
    expect(getClientPlaceContext(project, "room-1.wall-front")!.lines).toEqual([]);
  });

  it("returns empty state for unassigned floor/ceiling/model-only object without inventing a paid service", () => {
    const project = proof();
    const added = addRadiator(project);
    if (!added.ok) throw new Error(added.message);
    project.room.objects = added.objects;
    expect(getClientPlaceContext(project, "room-1.floor")!.lines).toEqual([]);
    expect(getClientPlaceContext(project, "room-1.ceiling")!.lines).toEqual([]);
    expect(getClientPlaceContext(project, added.focusId!)!.label).toBe("Радиатор 1");
    expect(getClientPlaceContext(project, added.focusId!)!.lines).toEqual([]);
    expect(getClientPlaceContext(project, "room-1.object-missing")).toBeNull();
  });
});
