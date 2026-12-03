import { describe, expect, it } from "vitest";
import { createDefaultProject, createOpeningProofProject } from "./domain";
import { addRadiator, updateRadiatorGeometry } from "./radiator-authoring";
import { previewRadiatorMove } from "./radiator-move";
import { createProjectHistory, commitProjectState, getCurrentProjectState, undoProjectState, redoProjectState } from "./project-history";

function proof() {
  const project = createDefaultProject("move-proof");
  const result = addRadiator(project);
  if (!result.ok) throw new Error(result.message);
  project.room.objects = result.objects;
  return project;
}
const id = "room-1.object-radiator-1" as const;

describe("P3.6c temporary radiator move", () => {
  it("rounds to the optional centimetre grid and reports edge distances, not center coordinates", () => {
    const project = proof();
    const original = structuredClone(project);
    const preview = previewRadiatorMove(project, id, {uM: 1.2374, vM: 0.6386}, true)!;
    expect(preview.error).toBeNull();
    expect(preview.object.placement.uM).toBe(1.24);
    expect(preview.object.placement.vM).toBe(0.64);
    expect(preview.distances.leftM).toBeCloseTo(0.74);
    expect(preview.distances.rightM).toBeCloseTo(project.room.widthM - 1.74);
    expect(preview.distances.bottomM).toBeCloseTo(0.34);
    expect(project).toEqual(original);
    expect(previewRadiatorMove(project, id, {uM: 1.2374, vM: 0.6386}, false)!.object.placement.uM).toBe(1.2374);
  });

  it("previews invalid bounds/opening/collision without mutating the project", () => {
    const project = proof();
    expect(previewRadiatorMove(project, id, {uM: -1, vM: 0.5}, false)!.error).toBeTruthy();
    const openings = createOpeningProofProject("opening");
    project.room.openings = openings.room.openings;
    project.room.objects[0]!.placement.hostSurfaceId = "room-1.wall-front";
    expect(previewRadiatorMove(project, id, {uM: 0.9, vM: 0.6}, false)!.error).toContain("врата или прозорец");
    project.room.objects[0]!.placement.hostSurfaceId = "room-1.wall-back";
    project.room.objects.push({...structuredClone(project.room.objects[0]!), id: "room-1.object-radiator-2", placement: {...project.room.objects[0]!.placement, uM: 3}});
    expect(previewRadiatorMove(project, id, {uM: 3, vM: 0.42}, false)!.error).toContain("радиатор");
  });

  it("retains wall/identity/dimensions and rejects a locked or missing object", () => {
    const project = proof();
    for (const host of ["room-1.wall-front", "room-1.wall-back", "room-1.wall-left", "room-1.wall-right"] as const) {
      project.room.objects[0]!.placement.hostSurfaceId = host;
      const preview = previewRadiatorMove(project, id, {uM: 1.4, vM: 0.8}, false)!;
      expect(preview.object.placement.hostSurfaceId).toBe(host);
      expect(preview.object.id).toBe(id);
      expect(preview.object.dimensionsM).toEqual(project.room.objects[0]!.dimensionsM);
      expect(preview.error).toBeNull();
    }
    project.room.objects[0]!.locked = true;
    expect(previewRadiatorMove(project, id, {uM: 1.4, vM: 0.8}, true)!.error).toContain("заключен");
    expect(previewRadiatorMove(project, "room-1.object-radiator-99", {uM: 1, vM: 1}, false)).toBeNull();
  });

  it("keeps many transient previews out of history and commits a whole move in one undo", () => {
    const project = proof();
    let history = createProjectHistory(project);
    const original = structuredClone(project);
    for (let uM = 1; uM < 2; uM += 0.01) previewRadiatorMove(project, id, {uM, vM: 0.5}, false);
    expect(history.past).toHaveLength(0);
    const result = updateRadiatorGeometry(project, id, {uM: 1.3, vM: 0.6});
    if (!result.ok) throw new Error(result.message);
    const next = structuredClone(project);
    next.room.objects = result.objects;
    history = commitProjectState(history, next);
    expect(history.past).toHaveLength(1);
    expect(getCurrentProjectState(undoProjectState(history))).toEqual(original);
    expect(getCurrentProjectState(redoProjectState(undoProjectState(history)))).toEqual(next);
    expect(next.serviceAssignments).toEqual(original.serviceAssignments);
  });
});
