import { isWallId, type ProjectState, type SceneObjectId } from "./domain";
import { isRadiatorObject, updateRadiatorGeometry, type RadiatorObject } from "./radiator-authoring";
import { getSurfaceLocalBounds } from "./scene-object";

export type WallPoint = { uM: number; vM: number };
export type RadiatorMovePreview = {
  object: RadiatorObject;
  error: string | null;
  distances: { leftM: number; rightM: number; bottomM: number };
};

// Renderer previews are deliberately separate from canonical Project State.
export function previewRadiatorMove(
  project: ProjectState,
  id: SceneObjectId,
  point: WallPoint,
  snap: boolean,
): RadiatorMovePreview | null {
  const original = project.room.objects.find((object) => object.id === id);
  if (!original || !isRadiatorObject(original) || !isWallId(original.placement.hostSurfaceId)) return null;
  const round = (value: number) => Number(value.toFixed(snap ? 2 : 4));
  const uM = round(point.uM);
  const vM = round(point.vM);
  const object = { ...original, placement: { ...original.placement, uM, vM } };
  const validation = updateRadiatorGeometry(project, id, { uM, vM });
  const bounds = getSurfaceLocalBounds(project.room, original.placement.hostSurfaceId);
  return {
    object,
    error: validation.ok ? null : validation.message,
    distances: {
      leftM: uM - original.dimensionsM.widthM / 2,
      rightM: bounds.uSpanM - uM - original.dimensionsM.widthM / 2,
      bottomM: vM - original.dimensionsM.heightM / 2,
    },
  };
}
