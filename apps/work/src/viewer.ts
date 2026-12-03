import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  isWallId,
  type EntityId,
  type ProjectState,
  type SceneObjectId,
  type SurfaceId,
  type WallId,
} from "./domain";
import { isRadiatorObject } from "./radiator-authoring";
import { previewRadiatorMove, type WallPoint, type RadiatorMovePreview } from "./radiator-move";
import { getSurfaceLocalBounds } from "./scene-object";
import { getRadiatorWorldTransform } from "./radiator-transform";
import { getWallOpeningRects, getWallSpanM } from "./opening-geometry";
import {
  getAutoHiddenSurfaceIds,
  isHostedObjectVisible,
  isSurfaceVisible,
} from "./viewer-visibility";
import { calculateShowcaseFrame } from "./viewer-framing";

type ViewerOptions = {
  container: HTMLElement;
  onEntitySelect?: (id: EntityId) => void;
  onOpeningSelect?: (id: string) => void;
  onRadiatorMoveCommit?: (id: SceneObjectId, point: WallPoint) => void;
  canMoveRadiator?: () => boolean;
  onRadiatorMoveRejected?: (message: string) => void;
};

const WALL_THICKNESS = 0.08;

export class RoomViewer {
  private readonly container: HTMLElement;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(45, 1, 0.01, 100);
  private readonly renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  private readonly controls: OrbitControls;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly pointerDown = new THREE.Vector2();
  private readonly entityMeshes = new Map<SurfaceId, THREE.Mesh>();
  private readonly entityOutlines = new Map<SurfaceId, THREE.LineSegments>();
  private readonly openingHitMeshes = new Map<string, THREE.Mesh>();
  private readonly openingHitOutlines = new Map<string, THREE.LineSegments>();
  private readonly objectGroups = new Map<SceneObjectId, THREE.Group>();
  private readonly objectPickMeshes = new Map<SceneObjectId, THREE.Mesh[]>();
  private readonly objectOutlines = new Map<SceneObjectId, THREE.LineSegments>();
  private readonly manualHidden = new Set<SurfaceId>();
  private readonly autoHidden = new Set<SurfaceId>();
  private highlighted = new Set<EntityId>();
  private highlightedOpeningId: string | null = null;
  private floorFinishMesh: THREE.Mesh | null = null;
  private laminateFloorVisible = false;
  private project: ProjectState | null = null;
  private autoCutaway = true;
  private showcaseFrameActive = true;
  private readonly onEntitySelect?: (id: EntityId) => void;
  private readonly onOpeningSelect?: (id: string) => void;
  private animationFrame = 0;
  private move: {
    id: SceneObjectId;
    preview: RadiatorMovePreview;
    pointerId: number | null;
    anchor: WallPoint | null;
    origin: WallPoint;
    moved: boolean;
  } | null = null;
  private readonly movePanel = document.createElement("section");
  private readonly moveMetrics = document.createElement("div");
  private readonly moveMessage = document.createElement("p");
  private readonly moveSnap = document.createElement("input");
  private readonly cancelMoveButton = document.createElement("button");
  private readonly moveOptions: ViewerOptions;
  private cancelledMovePointerId: number | null = null;
  private moveReleaseClick: { x: number; y: number; expires: number } | null = null;

  constructor(options: ViewerOptions) {
    this.container = options.container;
    this.moveOptions = options;
    this.onEntitySelect = options.onEntitySelect;
    this.onOpeningSelect = options.onOpeningSelect;

    this.scene.background = new THREE.Color(0x0a0e17);

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    // Keep the first slice visually clean and deterministic.
    // Shadow mapping caused visible moire/acne artifacts in headless and low-end renders.
    this.renderer.shadowMap.enabled = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);
    this.movePanel.className = "radiator-move-panel";
    this.movePanel.hidden = true;
    this.movePanel.setAttribute("aria-label", "Преместване на радиатор");
    const title = document.createElement("strong");
    title.dataset.moveTitle = "";
    title.textContent = "Преместване";
    this.moveMetrics.className = "radiator-move-metrics";
    this.moveMetrics.dataset.moveMetrics = "";
    this.moveMessage.setAttribute("role", "status");
    this.moveMessage.dataset.moveMessage = "";
    const actions = document.createElement("div");
    actions.className = "radiator-move-actions";
    const snapLabel = document.createElement("label");
    this.moveSnap.type = "checkbox";
    this.moveSnap.dataset.moveSnap = "";
    snapLabel.append(this.moveSnap, "Стъпка 1 см");
    this.cancelMoveButton.type = "button";
    this.cancelMoveButton.textContent = "Отказ";
    this.cancelMoveButton.dataset.moveCancel = "";
    this.cancelMoveButton.addEventListener("click", () => this.cancelRadiatorMove());
    this.moveSnap.addEventListener("change", () => {
      if (this.move?.pointerId != null) this.updateMovePreview(this.move.preview.object.placement);
    });
    actions.append(snapLabel, this.cancelMoveButton);
    this.movePanel.append(title, this.moveMetrics, this.moveMessage, actions);
    this.container.parentElement!.append(this.movePanel);

    this.camera.position.set(1, 1, 1);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.target.set(0, 0, 0);
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minDistance = 2;
    this.controls.maxDistance = 18;

    const hemi = new THREE.HemisphereLight(0xffffff, 0x1b2538, 2.2);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffffff, 2.6);
    key.position.set(3.5, 7, 5);
    this.scene.add(key);

    this.renderer.domElement.addEventListener("pointerdown", this.handlePointerDown, true);
    this.renderer.domElement.addEventListener("pointermove", this.handlePointerMove, true);
    this.renderer.domElement.addEventListener("pointercancel", this.handlePointerCancel, true);
    this.renderer.domElement.addEventListener("lostpointercapture", this.handlePointerCancel, true);
    window.addEventListener("keydown", this.handleMoveKey);
    window.addEventListener("blur", this.handleMoveBlur);
    document.addEventListener("click", this.handleMoveClick, true);
    document.addEventListener("pointerup", this.handleCancelledMoveRelease, true);
    this.renderer.domElement.addEventListener("pointerup", this.handlePointerUp, true);
    this.controls.addEventListener("start", this.handleControlsStart);
    window.addEventListener("resize", this.resize);

    this.resize();
    this.animate();
  }

  setProject(project: ProjectState): void {
    this.cancelRadiatorMove(false);
    this.project = project;
    this.rebuildRoom();
    this.showcaseFrameActive = true;
    this.applyShowcaseFrame();
    this.updateVisibility();
  }

  setHighlightedEntities(ids: EntityId[]): void {
    this.highlighted = new Set(ids);
    this.applyMaterials();
    this.applyObjectHighlights();
  }

  setHighlightedOpening(id: string | null): void {
    this.highlightedOpeningId = id;
    this.applyOpeningHighlights();
  }

  setLaminateFloorVisible(visible: boolean): void {
    this.laminateFloorVisible = visible;
    this.updateFloorFinishVisibility();
  }

  setManualVisibility(id: SurfaceId, visible: boolean): void {
    this.cancelRadiatorMove();
    if (visible) this.manualHidden.delete(id);
    else this.manualHidden.add(id);
    this.updateVisibility();
  }

  showAll(): void {
    this.cancelRadiatorMove();
    this.manualHidden.clear();
    this.autoHidden.clear();
    this.autoCutaway = false;
    this.updateVisibility();
  }

  setAutoCutaway(enabled: boolean): void {
    this.cancelRadiatorMove();
    this.autoCutaway = enabled;
    if (!enabled) this.autoHidden.clear();
    this.updateVisibility();
  }

  resetCamera(): void {
    this.cancelRadiatorMove();
    this.showcaseFrameActive = true;
    this.applyShowcaseFrame();
  }

  dispose(): void {
    this.cancelRadiatorMove(false);
    this.movePanel.remove();
    window.removeEventListener("keydown", this.handleMoveKey);
    window.removeEventListener("blur", this.handleMoveBlur);
    document.removeEventListener("click", this.handleMoveClick, true);
    document.removeEventListener("pointerup", this.handleCancelledMoveRelease, true);
    cancelAnimationFrame(this.animationFrame);
    window.removeEventListener("resize", this.resize);
    this.renderer.domElement.removeEventListener("pointerdown", this.handlePointerDown, true);
    this.renderer.domElement.removeEventListener("pointermove", this.handlePointerMove, true);
    this.renderer.domElement.removeEventListener("pointercancel", this.handlePointerCancel, true);
    this.renderer.domElement.removeEventListener("lostpointercapture", this.handlePointerCancel, true);
    this.renderer.domElement.removeEventListener("pointerup", this.handlePointerUp, true);
    this.controls.removeEventListener("start", this.handleControlsStart);
    this.controls.dispose();
    this.disposeFloorFinish();
    this.disposeOpeningHitAreas();
    this.disposeSceneObjects();
    this.renderer.dispose();
    this.container.replaceChildren();
  }

  private rebuildRoom(): void {
    this.disposeFloorFinish();
    this.disposeOpeningHitAreas();
    this.disposeSceneObjects();

    for (const mesh of this.entityMeshes.values()) {
      mesh.geometry.dispose();
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((material) => material.dispose());
      } else {
        mesh.material.dispose();
      }
      this.scene.remove(mesh);
    }
    for (const outline of this.entityOutlines.values()) {
      outline.geometry.dispose();
      const material = outline.material;
      if (Array.isArray(material)) material.forEach((item) => item.dispose());
      else material.dispose();
    }
    this.entityMeshes.clear();
    this.entityOutlines.clear();

    if (!this.project) return;

    const { widthM: width, lengthM: length, heightM: height } = this.project.room;

    this.makeMesh(
      "room-1.floor",
      new THREE.BoxGeometry(width, WALL_THICKNESS, length),
      new THREE.Vector3(0, -WALL_THICKNESS / 2, 0),
    );
    this.makeLaminateFloor(width, length);

    this.makeMesh(
      "room-1.ceiling",
      new THREE.BoxGeometry(width, WALL_THICKNESS, length),
      new THREE.Vector3(0, height + WALL_THICKNESS / 2, 0),
    );

    this.makeWallMesh(
      "room-1.wall-front",
      width,
      height,
      new THREE.Vector3(0, height / 2, length / 2),
    );
    this.makeWallMesh(
      "room-1.wall-back",
      width,
      height,
      new THREE.Vector3(0, height / 2, -length / 2),
    );
    this.makeWallMesh(
      "room-1.wall-left",
      length,
      height,
      new THREE.Vector3(-width / 2, height / 2, 0),
      Math.PI / 2,
    );
    this.makeWallMesh(
      "room-1.wall-right",
      length,
      height,
      new THREE.Vector3(width / 2, height / 2, 0),
      Math.PI / 2,
    );

    this.makeOpeningHitAreas();
    this.makeSceneObjects();
    this.applyMaterials();
    this.applyOpeningHighlights();
    this.applyObjectHighlights();
  }

  private makeWallMesh(
    id: WallId,
    spanM: number,
    heightM: number,
    position: THREE.Vector3,
    rotationY = 0,
  ): THREE.Mesh {
    const geometry = this.createWallGeometry(id, spanM, heightM);
    const mesh = this.makeMesh(id, geometry, position);
    mesh.rotation.y = rotationY;
    return mesh;
  }

  private createWallGeometry(
    wallId: WallId,
    spanM: number,
    heightM: number,
  ): THREE.BufferGeometry {
    if (!this.project) {
      return new THREE.BoxGeometry(spanM, heightM, WALL_THICKNESS);
    }

    const openings = getWallOpeningRects(this.project, wallId);
    if (!openings.length) {
      return new THREE.BoxGeometry(spanM, heightM, WALL_THICKNESS);
    }

    const halfSpan = spanM / 2;
    const halfHeight = heightM / 2;
    const bottomOpenings = openings.filter(
      (opening) => opening.bottomM <= 1e-9,
    );
    const interiorOpenings = openings.filter(
      (opening) => opening.bottomM > 1e-9,
    );

    const shape = new THREE.Shape();
    shape.moveTo(-halfSpan, -halfHeight);

    for (const opening of bottomOpenings) {
      const xStart = -halfSpan + opening.startM;
      const xEnd = -halfSpan + opening.endM;
      const yTop = -halfHeight + opening.topM;

      shape.lineTo(xStart, -halfHeight);
      shape.lineTo(xStart, yTop);
      shape.lineTo(xEnd, yTop);
      shape.lineTo(xEnd, -halfHeight);
    }

    shape.lineTo(halfSpan, -halfHeight);
    shape.lineTo(halfSpan, halfHeight);
    shape.lineTo(-halfSpan, halfHeight);
    shape.lineTo(-halfSpan, -halfHeight);

    for (const opening of interiorOpenings) {
      const xStart = -halfSpan + opening.startM;
      const xEnd = -halfSpan + opening.endM;
      const yBottom = -halfHeight + opening.bottomM;
      const yTop = -halfHeight + opening.topM;

      const hole = new THREE.Path();
      hole.moveTo(xStart, yBottom);
      hole.lineTo(xStart, yTop);
      hole.lineTo(xEnd, yTop);
      hole.lineTo(xEnd, yBottom);
      hole.lineTo(xStart, yBottom);
      shape.holes.push(hole);
    }

    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: WALL_THICKNESS,
      bevelEnabled: false,
      steps: 1,
    });
    geometry.translate(0, 0, -WALL_THICKNESS / 2);
    geometry.computeVertexNormals();
    return geometry;
  }

  private makeMesh(
    id: SurfaceId,
    geometry: THREE.BufferGeometry,
    position: THREE.Vector3,
  ): THREE.Mesh {
    const material = new THREE.MeshStandardMaterial({
      color: 0x27364c,
      roughness: 0.78,
      metalness: 0.03,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(position);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.userData.entityId = id;
    const outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(geometry),
      new THREE.LineBasicMaterial({
        color: 0x60718a,
        transparent: true,
        opacity: 0.28,
      }),
    );
    outline.renderOrder = 2;
    mesh.add(outline);

    this.scene.add(mesh);
    this.entityMeshes.set(id, mesh);
    this.entityOutlines.set(id, outline);
    return mesh;
  }

  private makeOpeningHitAreas(): void {
    if (!this.project) return;

    const { widthM, lengthM, heightM } = this.project.room;
    const yAxis = new THREE.Vector3(0, 1, 0);

    for (const opening of this.project.room.openings) {
      const wallId = opening.hostSurfaceId;
      const spanM = getWallSpanM(this.project, wallId);
      const localX =
        -spanM / 2 + opening.offsetM + opening.widthM / 2;
      const bottomM = opening.sillM ?? 0;
      const localY =
        -heightM / 2 + bottomM + opening.heightM / 2;

      let wallPosition: THREE.Vector3;
      let rotationY = 0;

      switch (wallId) {
        case "room-1.wall-front":
          wallPosition = new THREE.Vector3(0, heightM / 2, lengthM / 2);
          break;
        case "room-1.wall-back":
          wallPosition = new THREE.Vector3(0, heightM / 2, -lengthM / 2);
          break;
        case "room-1.wall-left":
          wallPosition = new THREE.Vector3(-widthM / 2, heightM / 2, 0);
          rotationY = Math.PI / 2;
          break;
        case "room-1.wall-right":
          wallPosition = new THREE.Vector3(widthM / 2, heightM / 2, 0);
          rotationY = Math.PI / 2;
          break;
      }

      const localPosition = new THREE.Vector3(localX, localY, 0);
      localPosition.applyAxisAngle(yAxis, rotationY);
      localPosition.add(wallPosition);

      const geometry = new THREE.PlaneGeometry(
        opening.widthM,
        opening.heightM,
      );
      const material = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const hitMesh = new THREE.Mesh(geometry, material);
      hitMesh.position.copy(localPosition);
      hitMesh.rotation.y = rotationY;
      hitMesh.userData.openingId = opening.id;
      hitMesh.userData.hostSurfaceId = wallId;
      hitMesh.renderOrder = 3;

      const outline = new THREE.LineSegments(
        new THREE.EdgesGeometry(geometry),
        new THREE.LineBasicMaterial({
          color: 0xe8b84b,
          transparent: true,
          opacity: 0,
          depthTest: false,
        }),
      );
      outline.position.z = 0.002;
      outline.renderOrder = 4;
      hitMesh.add(outline);

      this.scene.add(hitMesh);
      this.openingHitMeshes.set(opening.id, hitMesh);
      this.openingHitOutlines.set(opening.id, outline);
    }
  }

  private disposeOpeningHitAreas(): void {
    for (const mesh of this.openingHitMeshes.values()) {
      mesh.geometry.dispose();
      const material = mesh.material;
      if (Array.isArray(material)) {
        material.forEach((item) => item.dispose());
      } else {
        material.dispose();
      }
      this.scene.remove(mesh);
    }

    for (const outline of this.openingHitOutlines.values()) {
      outline.geometry.dispose();
      const material = outline.material;
      if (Array.isArray(material)) {
        material.forEach((item) => item.dispose());
      } else {
        material.dispose();
      }
    }

    this.openingHitMeshes.clear();
    this.openingHitOutlines.clear();
  }

  private makeSceneObjects(): void {
    if (!this.project) return;

    for (const object of this.project.room.objects) {
      if (!isRadiatorObject(object) || !isWallId(object.placement.hostSurfaceId)) {
        continue;
      }

      const group = new THREE.Group();
      const transform = getRadiatorWorldTransform(
        this.project.room,
        object,
        WALL_THICKNESS / 2,
      );
      group.position.set(transform.x, transform.y, transform.z);
      group.rotation.y = transform.rotationY;
      group.userData.entityId = object.id;

      const bodyGeometry = new THREE.BoxGeometry(
        object.dimensionsM.widthM,
        object.dimensionsM.heightM,
        object.dimensionsM.depthM,
      );
      const body = this.makeRadiatorPart(
        object.id,
        bodyGeometry,
        0xd7dde5,
      );
      group.add(body);

      const ribCount = Math.max(
        4,
        Math.min(14, Math.round(object.dimensionsM.widthM / 0.12)),
      );
      const ribWidth = Math.min(
        0.035,
        object.dimensionsM.widthM / Math.max(12, ribCount * 3),
      );
      const ribHeight = object.dimensionsM.heightM * 0.82;
      const ribDepth = object.dimensionsM.depthM * 1.08;
      const ribs: THREE.Mesh[] = [];

      for (let index = 0; index < ribCount; index += 1) {
        const ratio = ribCount === 1 ? 0.5 : index / (ribCount - 1);
        const x =
          -object.dimensionsM.widthM * 0.43 +
          ratio * object.dimensionsM.widthM * 0.86;
        const rib = this.makeRadiatorPart(
          object.id,
          new THREE.BoxGeometry(ribWidth, ribHeight, ribDepth),
          0xb8c2cf,
        );
        rib.position.x = x;
        group.add(rib);
        ribs.push(rib);
      }

      const cap = this.makeRadiatorPart(
        object.id,
        new THREE.BoxGeometry(
          object.dimensionsM.widthM * 0.96,
          Math.min(0.04, object.dimensionsM.heightM * 0.08),
          object.dimensionsM.depthM * 1.04,
        ),
        0xcbd3dd,
      );
      cap.position.y =
        object.dimensionsM.heightM / 2 -
        Math.min(0.035, object.dimensionsM.heightM * 0.08);
      group.add(cap);

      const outline = new THREE.LineSegments(
        new THREE.EdgesGeometry(bodyGeometry),
        new THREE.LineBasicMaterial({
          color: 0x8797aa,
          transparent: true,
          opacity: 0.42,
          depthTest: false,
        }),
      );
      outline.renderOrder = 5;
      group.add(outline);

      this.scene.add(group);
      this.objectGroups.set(object.id, group);
      this.objectPickMeshes.set(object.id, [body, ...ribs, cap]);
      this.objectOutlines.set(object.id, outline);
    }
  }

  private makeRadiatorPart(
    id: SceneObjectId,
    geometry: THREE.BufferGeometry,
    color: number,
  ): THREE.Mesh {
    const material = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.62,
      metalness: 0.05,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData.entityId = id;
    mesh.userData.baseColor = color;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    return mesh;
  }

  private disposeSceneObjects(): void {
    for (const group of this.objectGroups.values()) {
      group.traverse((item) => {
        if (item instanceof THREE.Mesh || item instanceof THREE.LineSegments) {
          item.geometry.dispose();
          const material = item.material;
          if (Array.isArray(material)) {
            material.forEach((entry) => entry.dispose());
          } else {
            material.dispose();
          }
        }
      });
      this.scene.remove(group);
    }

    this.objectGroups.clear();
    this.objectPickMeshes.clear();
    this.objectOutlines.clear();
  }

  private applyObjectHighlights(): void {
    for (const [id, meshes] of this.objectPickMeshes) {
      const selected = this.highlighted.has(id);

      for (const mesh of meshes) {
        const material = mesh.material as THREE.MeshStandardMaterial;
        const baseColor = mesh.userData.baseColor as number | undefined;
        if (baseColor !== undefined) material.color.setHex(baseColor);
        material.emissive.setHex(selected ? 0x7a4f00 : 0x000000);
        material.emissiveIntensity = selected ? 0.38 : 0;
        material.needsUpdate = true;
      }

      const outline = this.objectOutlines.get(id);
      if (outline) {
        const material = outline.material as THREE.LineBasicMaterial;
        material.color.setHex(selected ? 0xe8b84b : 0x8797aa);
        material.opacity = selected ? 1 : 0.42;
        material.needsUpdate = true;
      }
    }
  }

  private applyOpeningHighlights(): void {
    for (const [id, outline] of this.openingHitOutlines) {
      const material = outline.material as THREE.LineBasicMaterial;
      material.opacity = this.highlightedOpeningId === id ? 1 : 0;
      material.needsUpdate = true;
    }
  }

  private makeLaminateFloor(width: number, length: number): void {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 512;
    const context = canvas.getContext("2d");
    if (!context) return;

    const rows = 6;
    const rowHeight = canvas.height / rows;
    const plankWidth = canvas.width / 2;
    const tones = ["#b58a5d", "#ad8156", "#ba9065", "#a97d53", "#b1865a"];

    context.fillStyle = "#ad8156";
    context.fillRect(0, 0, canvas.width, canvas.height);

    for (let row = 0; row < rows; row += 1) {
      const y = row * rowHeight;
      const offset = row % 2 === 0 ? 0 : plankWidth / 2;

      for (
        let plankIndex = -1;
        plankIndex <= 2;
        plankIndex += 1
      ) {
        const x = plankIndex * plankWidth - offset;
        const toneIndex =
          Math.abs(row * 7 + plankIndex * 11 + 17) % tones.length;

        context.fillStyle = tones[toneIndex]!;
        context.fillRect(x, y, plankWidth, rowHeight);

        context.strokeStyle = "rgba(55, 34, 20, 0.40)";
        context.lineWidth = 2;
        context.strokeRect(x, y, plankWidth, rowHeight);

        context.strokeStyle = "rgba(255, 240, 214, 0.09)";
        context.lineWidth = 1;

        for (let grain = 1; grain <= 4; grain += 1) {
          const grainY = y + (rowHeight * grain) / 5;
          const wave = ((row + plankIndex + grain) % 3 - 1) * 5;

          context.beginPath();
          context.moveTo(x + 18, grainY);
          context.bezierCurveTo(
            x + plankWidth * 0.28,
            grainY + wave,
            x + plankWidth * 0.68,
            grainY - wave,
            x + plankWidth - 18,
            grainY,
          );
          context.stroke();
        }
      }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;

    // One canvas tile represents roughly 4.8 m × 1.2 m:
    // long ~2.4 m planks and ~0.2 m plank width.
    texture.repeat.set(
      Math.max(0.5, width / 4.8),
      Math.max(1, length / 1.2),
    );
    texture.anisotropy = Math.min(
      8,
      this.renderer.capabilities.getMaxAnisotropy(),
    );

    const material = new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.76,
      metalness: 0,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, length),
      material,
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.006;
    mesh.renderOrder = 1;
    mesh.visible = false;

    this.scene.add(mesh);
    this.floorFinishMesh = mesh;
    this.updateFloorFinishVisibility();
  }

  private disposeFloorFinish(): void {
    if (!this.floorFinishMesh) return;

    this.floorFinishMesh.geometry.dispose();
    const material = this.floorFinishMesh.material as THREE.MeshStandardMaterial;
    material.map?.dispose();
    material.dispose();
    this.scene.remove(this.floorFinishMesh);
    this.floorFinishMesh = null;
  }

  private updateFloorFinishVisibility(): void {
    if (!this.floorFinishMesh) return;

    const floorVisible =
      this.entityMeshes.get("room-1.floor")?.visible ?? true;
    this.floorFinishMesh.visible =
      this.laminateFloorVisible && floorVisible;
  }

  private applyMaterials(): void {
    for (const [id, mesh] of this.entityMeshes) {
      const material = mesh.material as THREE.MeshStandardMaterial;
      const isHighlighted = this.highlighted.has(id);
      const isWall = id.includes(".wall-");

      const outline = this.entityOutlines.get(id);
      if (outline) {
        const outlineMaterial = outline.material as THREE.LineBasicMaterial;
        outlineMaterial.color.setHex(isHighlighted ? 0xe8b84b : 0x60718a);
        outlineMaterial.opacity = isHighlighted ? 1 : 0.28;
        outlineMaterial.needsUpdate = true;
      }

      if (isHighlighted) {
        material.color.setHex(0x465164);
        material.emissive.setHex(0x7a4f00);
        material.emissiveIntensity = 0.28;
        material.opacity = 1;
      } else if (id === "room-1.floor") {
        material.color.setHex(0x192536);
        material.emissive.setHex(0x000000);
        material.opacity = 1;
      } else if (id === "room-1.ceiling") {
        material.color.setHex(0x536176);
        material.emissive.setHex(0x000000);
        material.opacity = 0.86;
      } else {
        material.color.setHex(isWall ? 0x27364c : 0x27364c);
        material.emissive.setHex(0x000000);
        material.opacity = 0.96;
      }
      material.needsUpdate = true;
    }
  }

  private updateAutoCutaway(): void {
    if (!this.project || !this.autoCutaway) return;

    const nextAutoHidden = getAutoHiddenSurfaceIds(this.project, {
      x: this.camera.position.x,
      y: this.camera.position.y,
      z: this.camera.position.z,
    });

    this.autoHidden.clear();
    nextAutoHidden.forEach((id) => this.autoHidden.add(id));
  }

  private updateVisibility(): void {
    for (const [id, mesh] of this.entityMeshes) {
      mesh.visible = isSurfaceVisible(id, this.manualHidden, this.autoHidden);
    }

    for (const mesh of this.openingHitMeshes.values()) {
      const hostSurfaceId = mesh.userData.hostSurfaceId as SurfaceId | undefined;
      mesh.visible = hostSurfaceId
        ? isSurfaceVisible(
            hostSurfaceId,
            this.manualHidden,
            this.autoHidden,
          )
        : true;
    }

    if (this.project) {
      for (const object of this.project.room.objects) {
        const group = this.objectGroups.get(object.id);
        if (!group) continue;
        group.visible = isHostedObjectVisible(
          object.placement.hostSurfaceId,
          this.manualHidden,
          this.autoHidden,
        );
      }
    }

    this.updateFloorFinishVisibility();
  }

  private readonly handleControlsStart = (): void => {
    this.showcaseFrameActive = false;
  };

  private readonly handlePointerDown = (event: PointerEvent): void => {
    if (this.move) {
      event.stopImmediatePropagation();
      event.preventDefault();
      if (this.move.pointerId !== null) {
        this.cancelRadiatorMove();
        return;
      }
      if (event.button !== 0 || !this.project) return;
      this.setPointerRay(event);
      const visibleObjects = [...this.objectPickMeshes.values()].flat()
        .filter((mesh) => mesh.visible && mesh.parent?.visible !== false);
      const hit = this.raycaster.intersectObjects([
        ...visibleObjects, ...this.openingHitMeshes.values(), ...this.entityMeshes.values(),
      ].filter((mesh) => mesh.visible), false)[0]?.object;
      if (hit?.userData.entityId !== this.move.id) return;
      const anchor = this.getWallPoint(event);
      if (!anchor) return;
      this.pointerDown.set(event.clientX, event.clientY);
      this.move.moved = false;
      this.move.pointerId = event.pointerId;
      this.move.anchor = anchor;
      this.renderer.domElement.setPointerCapture(event.pointerId);
      return;
    }
    this.pointerDown.set(event.clientX, event.clientY);
  };

  private readonly handlePointerUp = (event: PointerEvent): void => {
    if (this.move) {
      event.stopImmediatePropagation();
      event.preventDefault();
      if (event.pointerId !== this.move.pointerId) return;
      this.handlePointerMove(event);
      const move = this.move;
      if (!move) return;
      const shouldCommit = move.moved && !move.preview.error && this.moveOptions.canMoveRadiator?.();
      const point = move.preview.object.placement;
      this.moveReleaseClick = { x: event.clientX, y: event.clientY, expires: performance.now() + 500 };
      this.cancelRadiatorMove(false);
      this.cancelledMovePointerId = null;
      if (shouldCommit) this.moveOptions.onRadiatorMoveCommit?.(move.id, point);
      else if (move.preview.error) this.moveOptions.onRadiatorMoveRejected?.(move.preview.error);
      return;
    }
    const dragDistance = this.pointerDown.distanceTo(
      new THREE.Vector2(event.clientX, event.clientY),
    );

    if (dragDistance > 5) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const visibleObjectMeshes = [...this.objectPickMeshes.values()]
      .flat()
      .filter((mesh) => mesh.visible && mesh.parent?.visible !== false);

    const hits = this.raycaster.intersectObjects(
      [
        ...this.openingHitMeshes.values(),
        ...visibleObjectMeshes,
        ...this.entityMeshes.values(),
      ].filter((mesh) => mesh.visible),
      false,
    );

    const firstHit = hits[0]?.object;
    const openingId = firstHit?.userData.openingId as string | undefined;
    if (openingId) {
      this.onOpeningSelect?.(openingId);
      return;
    }

    const id = firstHit?.userData.entityId as EntityId | undefined;
    if (id) this.onEntitySelect?.(id);
  };

  beginRadiatorMove(id: SceneObjectId): boolean {
    this.cancelRadiatorMove(false);
    if (!this.project || !this.moveOptions.canMoveRadiator?.()) return false;
    const object = this.project.room.objects.find((item) => item.id === id);
    if (!object || !isRadiatorObject(object) || object.locked) return false;
    const preview = previewRadiatorMove(this.project, id, object.placement, false);
    if (!preview || preview.error) return false;
    const group = this.objectGroups.get(id);
    if (!group?.visible) return false;
    this.move = { id, preview, pointerId: null, anchor: null, origin: { ...object.placement }, moved: false };
    const damping = this.controls.enableDamping;
    this.controls.enableDamping = false;
    this.controls.update();
    this.controls.enableDamping = damping;
    this.controls.enabled = false;
    this.renderer.domElement.style.cursor = "grab";
    this.movePanel.hidden = false;
    this.container.parentElement!.classList.add("radiator-moving");
    this.movePanel.querySelector("strong")!.textContent = `Премести · Радиатор ${id.match(/radiator-(\d+)$/)?.[1] ?? "радиатор"}`;
    this.renderMoveStatus();
    this.resizeViewport();
    this.cancelMoveButton.focus({ preventScroll: true });
    return true;
  }

  cancelRadiatorMove(restoreFocus = true): void {
    const move = this.move;
    this.move = null;
    if (move && this.project) {
      const original = this.project.room.objects.find((object) => object.id === move.id);
      const group = this.objectGroups.get(move.id);
      if (original && isRadiatorObject(original) && group) {
        const transform = getRadiatorWorldTransform(this.project.room, original, WALL_THICKNESS / 2);
        group.position.set(transform.x, transform.y, transform.z);
      }
      const canvas = this.renderer.domElement;
      if (move.pointerId !== null) {
        this.cancelledMovePointerId = move.pointerId;
        if (canvas.hasPointerCapture(move.pointerId)) canvas.releasePointerCapture(move.pointerId);
      }
      this.applyObjectHighlights();
      if (restoreFocus) {
        document.querySelector<HTMLButtonElement>(`[data-radiator-action="move"][data-object-id="${CSS.escape(move.id)}"]`)?.focus({ preventScroll: true });
      }
    }
    const wasMoving = !this.movePanel.hidden;
    this.movePanel.hidden = true;
    this.container.parentElement?.classList.remove("radiator-moving");
    if (wasMoving) this.resizeViewport();
    this.controls.enabled = true;
    this.renderer.domElement.style.cursor = "";
  }

  private setPointerRay(event: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
  }

  private getWallPoint(event: PointerEvent): WallPoint | null {
    if (!this.move || !this.project) return null;
    const object = this.move.preview.object;
    const host = object.placement.hostSurfaceId;
    if (!isWallId(host)) return null;
    this.setPointerRay(event);
    const transform = getRadiatorWorldTransform(this.project.room, object, WALL_THICKNESS / 2);
    const side = host === "room-1.wall-left" || host === "room-1.wall-right";
    const normal = side ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, new THREE.Vector3(transform.x, transform.y, transform.z));
    const point = this.raycaster.ray.intersectPlane(plane, new THREE.Vector3());
    if (!point) return null;
    const bounds = getSurfaceLocalBounds(this.project.room, host);
    return { uM: bounds.uSpanM / 2 + (side ? -point.z : point.x), vM: point.y };
  }

  private readonly handlePointerMove = (event: PointerEvent): void => {
    if (!this.move) return;
    event.stopImmediatePropagation();
    if (event.pointerId !== this.move.pointerId || !this.move.anchor) return;
    if (!this.moveOptions.canMoveRadiator?.()) { this.cancelRadiatorMove(); return; }
    if (!this.move.moved && this.pointerDown.distanceTo(new THREE.Vector2(event.clientX, event.clientY)) <= 3) return;
    const point = this.getWallPoint(event);
    if (!point) return;
    const uM = this.move.origin.uM + point.uM - this.move.anchor.uM;
    const vM = this.move.origin.vM + point.vM - this.move.anchor.vM;
    this.updateMovePreview({ uM, vM });
    this.renderer.domElement.style.cursor = "grabbing";
  };

  private updateMovePreview(point: WallPoint): void {
    if (!this.move || !this.project) return;
    const preview = previewRadiatorMove(this.project, this.move.id, point, this.moveSnap.checked);
    if (!preview) { this.cancelRadiatorMove(); return; }
    this.move.preview = preview;
    this.move.moved = Math.abs(preview.object.placement.uM - this.move.origin.uM) > 0.00005 || Math.abs(preview.object.placement.vM - this.move.origin.vM) > 0.00005;
    const transform = getRadiatorWorldTransform(this.project.room, preview.object, WALL_THICKNESS / 2);
    this.objectGroups.get(this.move.id)?.position.set(transform.x, transform.y, transform.z);
    this.renderMoveStatus();
  }

  private renderMoveStatus(): void {
    if (!this.move) return;
    const { error, distances } = this.move.preview;
    const cm = (value: number) => `${Number((value * 100).toFixed(2)).toLocaleString("bg-BG")} см`;
    this.moveMetrics.textContent = `Отляво ${cm(distances.leftM)} · Отдясно ${cm(distances.rightM)} · От пода ${cm(distances.bottomM)}`;
    this.moveMessage.textContent = error ? `${error} При отпускане се връща.` : "Влачи радиатора по стената. Отпусни за потвърждение.";
    this.movePanel.dataset.state = error ? "invalid" : "valid";
    const outline = this.objectOutlines.get(this.move.id);
    if (outline) (outline.material as THREE.LineBasicMaterial).color.setHex(error ? 0xff7676 : 0xe8b84b);
  }

  // Touch can synthesize a click after release. Docking changes layout, so that
  // click must not activate whichever toolbar control moves under the finger.
  private readonly handleMoveClick = (event: MouseEvent): void => {
    const click = this.moveReleaseClick;
    if (!click || event.detail === 0 || performance.now() > click.expires) return;
    if (Math.abs(event.clientX - click.x) > 3 || Math.abs(event.clientY - click.y) > 3) return;
    this.moveReleaseClick = null;
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  private readonly handleCancelledMoveRelease = (event: PointerEvent): void => {
    if (this.move || event.pointerId !== this.cancelledMovePointerId) return;
    this.cancelledMovePointerId = null;
    this.moveReleaseClick = { x: event.clientX, y: event.clientY, expires: performance.now() + 500 };
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  private readonly handlePointerCancel = (): void => {
    if (this.move && this.move.pointerId !== null) this.cancelRadiatorMove();
  };
  private readonly handleMoveKey = (event: KeyboardEvent): void => {
    if (event.key === "Escape" && this.move) { event.preventDefault(); this.cancelRadiatorMove(); }
  };
  private readonly handleMoveBlur = (): void => { this.cancelRadiatorMove(false); };

  private applyShowcaseFrame(
    width = Math.max(1, this.container.clientWidth),
    height = Math.max(1, this.container.clientHeight),
  ): void {
    if (!this.project) return;

    const frame = calculateShowcaseFrame(
      this.project.room,
      { width, height },
      this.camera.fov,
    );

    this.camera.position.set(frame.camera.x, frame.camera.y, frame.camera.z);
    this.controls.target.set(frame.target.x, frame.target.y, frame.target.z);
    this.controls.maxDistance = Math.max(18, frame.distance * 2.25);
    this.controls.update();
    this.updateAutoCutaway();
    this.updateVisibility();
  }

  private readonly resize = (): void => {
    this.cancelRadiatorMove(false);
    this.resizeViewport();
  };

  private resizeViewport(): void {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);

    if (this.showcaseFrameActive && this.project) {
      this.applyShowcaseFrame(width, height);
    }
  }

  private animate = (): void => {
    this.animationFrame = requestAnimationFrame(this.animate);
    if (!this.move) this.controls.update();
    if (this.autoCutaway) {
      this.updateAutoCutaway();
      this.updateVisibility();
    }
    this.renderer.render(this.scene, this.camera);
  };
}

export const wallSurfaceIds: WallId[] = [
  "room-1.wall-front",
  "room-1.wall-back",
  "room-1.wall-left",
  "room-1.wall-right",
];
