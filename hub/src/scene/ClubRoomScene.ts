import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import {
  CLUB_MAX_MEMBERS,
  resolveClubDivision,
  resolveClubInsigniaId,
  type ClubMember,
  type ClubNewsItem,
  type ClubRecord,
  type PresenceRecord,
} from "@/lib/club-types";

export type ClubCameraView = "relax" | "mesa" | "estrategia";

export interface ClubRoomData {
  club: ClubRecord;
  memberCount: number;
  onlineCount: number;
  news: ClubNewsItem[];
  members?: ClubMember[];
  presence?: PresenceRecord[];
}

const CLUB_GLB_URL = "/assets/club/CLUB.glb";
const FREE_WALK_SPEED = 3.2; // m/s
const FREE_WALK_EYE_Y = 1.72;

// Coordenadas nativas exactas de CLUB.glb (idénticas al escenario VR)
const CAMERA_PRESETS: Record<
  ClubCameraView,
  { pos: [number, number, number]; look: [number, number, number] }
> = {
  // Desde las gradas mirando directamente a la mesa de ping pong
  mesa: {
    pos: [0.0, 2.02, -4.12],
    look: [0.0, 0.88, -1.45],
  },
  // Zona Relax mirando a PantallaRelax con los sofás en encuadre
  relax: {
    pos: [-2.45, 1.82, 2.95],
    look: [-6.94, 2.38, 2.95],
  },
  // Mesa de Estrategia (Terreno) en primer plano con Pantalla_Estrategias detrás
  estrategia: {
    pos: [4.53, 1.88, 0.65],
    look: [4.54, 1.45, 3.65],
  },
};

const DEFAULT_ALLY_PIECES: Array<{ type: "bastion" | "tower" | "wall"; x: number; z: number }> = [
  { type: "bastion", x: -0.22, z: -0.64 },
  { type: "tower", x: -0.46, z: -0.38 },
  { type: "tower", x: 0.46, z: -0.38 },
  { type: "tower", x: 0.24, z: -0.64 },
  { type: "wall", x: -0.18, z: -0.22 },
  { type: "wall", x: 0.22, z: -0.22 },
];

const DEFAULT_RIVAL_PIECES: Array<{ type: "bastion" | "tower" | "wall"; x: number; z: number }> = [
  { type: "bastion", x: 0.22, z: 0.64 },
  { type: "tower", x: 0.46, z: 0.38 },
  { type: "tower", x: -0.46, z: 0.38 },
  { type: "tower", x: -0.24, z: 0.64 },
  { type: "wall", x: 0.18, z: 0.22 },
  { type: "wall", x: -0.22, z: 0.22 },
];

const CONQUEST_FOG_PUFFS = 48;

function getConquestPhase(nowDate = new Date()): "prep" | "live" | "results" {
  let weekday = "Mon";
  let hour = 12;
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Madrid",
      weekday: "short",
      hour: "2-digit",
      hour12: false,
    }).formatToParts(nowDate);
    for (const p of parts) {
      if (p.type === "weekday") weekday = p.value;
      else if (p.type === "hour") hour = parseInt(p.value, 10) % 24;
    }
  } catch {
    return "prep";
  }
  if (weekday === "Sat") return "live";
  if (weekday === "Sun") return hour < 15 ? "live" : "results";
  return "prep";
}

function drawRoundedRect(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  c.beginPath();
  if (typeof c.roundRect === "function") {
    c.roundRect(x, y, w, h, r);
  } else {
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y);
    c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }
}

function yawPitchFromLook(
  pos: [number, number, number],
  look: [number, number, number]
): { yaw: number; pitch: number } {
  const dx = look[0] - pos[0];
  const dy = look[1] - pos[1];
  const dz = look[2] - pos[2];
  const horiz = Math.max(1e-5, Math.hypot(dx, dz));
  // Three.js camera forward with rotation order 'YXZ': (-sin(yaw)*cos(pitch), sin(pitch), -cos(yaw)*cos(pitch))
  const yaw = Math.atan2(-dx, -dz);
  const pitch = THREE.MathUtils.clamp(Math.atan2(dy, horiz), -0.85, 0.65);
  return { yaw, pitch };
}

function shortestAngleDiff(current: number, target: number): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

/**
 * Visor 3D de la sede social real «CLUB.glb» en CrazyPP Hub:
 *  - Idéntico escenario, orientación de mesa (+90° paralela a gradas),
 *    iluminación, zonas y pantallas dinámicas que en CrazyPP VR (club_social.js).
 *  - Cámaras: "relax", "mesa" (por defecto), "estrategia".
 *  - Movimiento libre con WASD / flechas del teclado + rotación libre con ratón.
 */
export class ClubRoomScene {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly ktx2Loader: KTX2Loader;
  private readonly ownedTextures: THREE.Texture[] = [];

  private loaded = false;
  private lastData: ClubRoomData;
  private logoLoadGen = 0;

  // Referencias a mallas dinámicas dentro de CLUB.glb
  private logoMesh: THREE.Mesh | null = null;
  private pantallaRelax: THREE.Mesh | null = null;
  private pantallaEstrategias: THREE.Mesh | null = null;
  private terrenoMesh: THREE.Mesh | null = null;
  private playerMeshes: Array<THREE.Mesh | null> = new Array(CLUB_MAX_MEMBERS).fill(null);
  private paddleDummies: Array<THREE.Object3D | null> = new Array(9).fill(null);
  private defaultPlayerMat: THREE.Material | null = null;
  private dummyMesaPos = new THREE.Vector3(0, 0, -1.5);

  private logoTex: THREE.CanvasTexture | null = null;
  private clubNameMesh: THREE.Mesh | null = null;
  private clubNameTex: THREE.CanvasTexture | null = null;
  private stratTex: THREE.CanvasTexture | null = null;
  private relaxTex: THREE.CanvasTexture | null = null;
  private memberTexs: Array<THREE.CanvasTexture | null> = new Array(CLUB_MAX_MEMBERS).fill(null);
  private memberMats: Array<THREE.MeshBasicMaterial | null> = new Array(CLUB_MAX_MEMBERS).fill(null);

  // Estado animado del tablero de estrategia (niebla rival en fase 'prep' + estandartes)
  private conquestCenter = new THREE.Vector3(4.532, 0.808, 2.703);
  private conquestAllyGroup: THREE.Group | null = null;
  private conquestRivalGroup: THREE.Group | null = null;
  private conquestFogGroup: THREE.Group | null = null;
  private conquestFogBaseTex: THREE.CanvasTexture | null = null;
  private conquestFogPuffs: THREE.InstancedMesh | null = null;
  private conquestFogSeeds: Array<{
    bx: number;
    by: number;
    bz: number;
    rx: number;
    rz: number;
    spd: number;
    ph: number;
    sc: number;
  }> = [];
  private conquestFogT = 0;
  private readonly fogDummy = new THREE.Object3D();
  private allyBannerMesh: THREE.Mesh | null = null;
  private rivalBannerMesh: THREE.Mesh | null = null;
  private allyBannerTex: THREE.CanvasTexture | null = null;
  private rivalBannerTex: THREE.CanvasTexture | null = null;
  private allyBannerGen = 0;
  private rivalBannerGen = 0;
  private allyBannerMixer: THREE.AnimationMixer | null = null;
  private rivalBannerMixer: THREE.AnimationMixer | null = null;

  // Estado de cámara y navegación libre (WASD / Flechas + arrastre ratón)
  private camPos = new THREE.Vector3(...CAMERA_PRESETS.mesa.pos);
  private camYaw = 0;
  private camPitch = 0;
  private targetPos = new THREE.Vector3(...CAMERA_PRESETS.mesa.pos);
  private targetYaw = 0;
  private targetPitch = 0;
  private presetTransition = false;

  private readonly keys = new Set<string>();
  private dragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragStartYaw = 0;
  private dragStartPitch = 0;

  private rafId: number | null = null;
  private lastTime = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement, initialData: ClubRoomData) {
    this.container = container;
    this.lastData = initialData;
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(52, w / h, 0.08, 60);
    this.camera.rotation.order = "YXZ";

    // KTX2 + Meshopt para cargar exactamente el mismo CLUB.glb que en VR
    this.ktx2Loader = new KTX2Loader();
    this.ktx2Loader.setTranscoderPath("/vendor/basis/");
    this.ktx2Loader.setWorkerLimit(2);
    this.ktx2Loader.detectSupport(this.renderer);

    // Iluminación arquitectónica idéntica a _applyClubLoungeLights() en VR
    this.scene.background = new THREE.Color(0x0b1019);
    this.scene.add(new THREE.HemisphereLight(0xf5f2ec, 0x7a746c, 0.68));
    this.scene.add(new THREE.AmbientLight(0xe8e6e1, 0.38));
    const dir = new THREE.DirectionalLight(0xfff8ef, 0.52);
    dir.position.set(3, 6, 4);
    this.scene.add(dir);

    // Inicializar cámara en "mesa" (desde las gradas mirando a la mesa)
    const initPreset = CAMERA_PRESETS.mesa;
    const initAngles = yawPitchFromLook(initPreset.pos, initPreset.look);
    this.camPos.set(...initPreset.pos);
    this.camYaw = initAngles.yaw;
    this.camPitch = initAngles.pitch;
    this.targetPos.copy(this.camPos);
    this.targetYaw = this.camYaw;
    this.targetPitch = this.camPitch;
    this.applyCameraTransform();

    this.loadClubGlb();

    const dom = this.renderer.domElement;
    dom.style.cursor = "grab";
    dom.tabIndex = 0;
    dom.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onWindowBlur);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private loadClubGlb(): void {
    const loader = new GLTFLoader();
    loader.setKTX2Loader(this.ktx2Loader);
    loader.setMeshoptDecoder(MeshoptDecoder);

    loader.load(
      CLUB_GLB_URL,
      (gltf) => {
        if (this.disposed) return;
        this.ingestModel(gltf.scene);
        this.scene.add(gltf.scene);
        this.buildZoneGlows();
        this.buildTableAndProps();
        this.buildConquestPreview();
        this.loaded = true;
        this.updateData(this.lastData);
      },
      undefined,
      (err) => {
        console.warn("[ClubRoomScene] Error cargando CLUB.glb:", err);
      }
    );
  }

  private ingestModel(model: THREE.Object3D): void {
    const MASKAS: Record<string, number> = { LOGO: 1, Player: 1, HallOfFame: 1 };

    model.traverse((o) => {
      const nm = o.name || "";
      if (nm === "Dummy_Mesa") {
        this.dummyMesaPos.copy(o.position);
      } else if (nm === "LOGO" && (o as THREE.Mesh).isMesh) {
        this.logoMesh = o as THREE.Mesh;
      } else if (nm === "LOGO_CLUB" && !this.logoMesh) {
        const child = o.children.find((ch) => (ch as THREE.Mesh).isMesh);
        if (child) this.logoMesh = child as THREE.Mesh;
      } else if (nm === "PantallaRelax" && (o as THREE.Mesh).isMesh) {
        this.pantallaRelax = o as THREE.Mesh;
      } else if (nm === "PantallaEstrategia" && (o as THREE.Mesh).isMesh) {
        this.pantallaEstrategias = o as THREE.Mesh;
      } else if (nm === "Pantalla_Estrategias" && !this.pantallaEstrategias) {
        const child = o.children.find((ch) => (ch as THREE.Mesh).isMesh);
        if (child) this.pantallaEstrategias = child as THREE.Mesh;
      } else if (nm === "Terreno" && (o as THREE.Mesh).isMesh) {
        this.terrenoMesh = o as THREE.Mesh;
      } else if (/^Player([1-9]|10)$/.test(nm) && (o as THREE.Mesh).isMesh) {
        const slot = parseInt(nm.slice(6), 10);
        if (slot >= 1 && slot <= CLUB_MAX_MEMBERS) {
          this.playerMeshes[slot - 1] = o as THREE.Mesh;
        }
      } else if (/^Dummy_P00([1-9])$/.test(nm)) {
        const idx = parseInt(nm.slice(7), 10);
        if (idx >= 1 && idx <= 9) this.paddleDummies[idx - 1] = o;
      }

      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const old = mesh.material as THREE.MeshStandardMaterial;
      const mName = old.name || "";

      if (/^Player([1-9]|10)$/.test(nm) && !this.defaultPlayerMat) {
        const def = old.clone();
        def.alphaTest = 0.5;
        def.transparent = false;
        this.defaultPlayerMat = def;
      }

      // Conversión exacta a MeshLambertMaterial (idéntico a club_social.js)
      if (old.type === "MeshStandardMaterial" && mName !== "Pantalla" && mName !== "Terreno") {
        const isWhite = mName === "blanco";
        const lam = new THREE.MeshLambertMaterial({
          name: mName,
          map: old.map || null,
          color: new THREE.Color(isWhite ? 0xe4e2de : 0xd4d0ca),
          emissive: isWhite ? new THREE.Color(0xfaf6ee) : new THREE.Color(0x000000),
          emissiveIntensity: isWhite ? 0.22 : 0.0,
          side: old.side,
        });
        if (MASKAS[mName]) {
          lam.alphaTest = 0.5;
          lam.transparent = false;
        }
        mesh.material = lam;
      } else if (old.type === "MeshStandardMaterial" && mName === "Terreno") {
        old.roughness = 0.84;
        old.metalness = 0.04;
        old.color.setHex(0xd2cfc8);
        old.envMapIntensity = 0.45;
      }
      mesh.castShadow = false;
      mesh.receiveShadow = false;
    });
  }

  private buildZoneGlows(): void {
    const cv = document.createElement("canvas");
    cv.width = 64;
    cv.height = 64;
    const c = cv.getContext("2d");
    if (!c) return;
    const gr = c.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0.0, "rgba(255,255,255,0.95)");
    gr.addColorStop(0.45, "rgba(255,255,255,0.38)");
    gr.addColorStop(1.0, "rgba(255,255,255,0.0)");
    c.fillStyle = gr;
    c.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.ownedTextures.push(tex);

    const mkPool = (
      x: number,
      y: number,
      z: number,
      rx: number,
      rz: number,
      color: number,
      op: number,
      rotX = -Math.PI / 2,
      rotY = 0
    ) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(rx, rz),
        new THREE.MeshBasicMaterial({
          map: tex,
          color,
          transparent: true,
          opacity: op,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      m.position.set(x, y, z);
      m.rotation.set(rotX, rotY, 0);
      this.scene.add(m);
    };

    mkPool(0.0, 0.015, -1.5, 4.6, 3.8, 0xeef3f8, 0.09);
    mkPool(-4.7, 0.015, 2.85, 4.2, 4.2, 0xf2ece2, 0.08);
    mkPool(4.53, 0.015, 2.7, 3.4, 3.4, 0xe8eef5, 0.07);
    mkPool(0.0, 2.7, 6.62, 5.2, 3.0, 0xf2ece2, 0.06, 0, Math.PI);
    mkPool(-4.95, 1.62, -4.62, 2.8, 2.2, 0xf2ece2, 0.06, 0, 0);
  }

  private buildTableAndProps(): void {
    const tableGroup = new THREE.Group();
    tableGroup.position.copy(this.dummyMesaPos);
    // Girada 90° en Y para quedar paralela a las gradas (idéntico a club_social.js)
    tableGroup.rotation.y = Math.PI / 2;

    const tableW = 1.525;
    const tableL = 2.74;
    const tableH = 0.76;

    const topMat = new THREE.MeshStandardMaterial({
      color: 0x0e3b70,
      roughness: 0.42,
      metalness: 0.12,
    });
    const tableTop = new THREE.Mesh(
      new THREE.BoxGeometry(tableW, 0.055, tableL),
      topMat
    );
    tableTop.position.set(0, tableH - 0.027, 0);
    tableGroup.add(tableTop);

    // Líneas reglamentarias blancas ITTF
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xf4f7fb });
    const edgeThick = 0.022;
    const borderN = new THREE.Mesh(new THREE.PlaneGeometry(tableW, edgeThick), lineMat);
    borderN.rotation.x = -Math.PI / 2;
    borderN.position.set(0, tableH + 0.002, -tableL / 2 + edgeThick / 2);
    tableGroup.add(borderN);
    const borderS = borderN.clone();
    borderS.position.z = tableL / 2 - edgeThick / 2;
    tableGroup.add(borderS);
    const borderW = new THREE.Mesh(new THREE.PlaneGeometry(edgeThick, tableL), lineMat);
    borderW.rotation.x = -Math.PI / 2;
    borderW.position.set(-tableW / 2 + edgeThick / 2, tableH + 0.002, 0);
    tableGroup.add(borderW);
    const borderE = borderW.clone();
    borderE.position.x = tableW / 2 - edgeThick / 2;
    tableGroup.add(borderE);
    const centerLine = new THREE.Mesh(new THREE.PlaneGeometry(0.012, tableL), lineMat);
    centerLine.rotation.x = -Math.PI / 2;
    centerLine.position.set(0, tableH + 0.002, 0);
    tableGroup.add(centerLine);

    const net = new THREE.Mesh(
      new THREE.PlaneGeometry(tableW + 0.28, 0.152),
      new THREE.MeshBasicMaterial({
        color: 0xd0e7ff,
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
      })
    );
    net.position.set(0, tableH + 0.076, 0);
    tableGroup.add(net);

    const legMat = new THREE.MeshStandardMaterial({
      color: 0x162133,
      metalness: 0.55,
      roughness: 0.38,
    });
    const legGeo = new THREE.BoxGeometry(0.06, tableH - 0.055, 0.06);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(legGeo, legMat);
        leg.position.set(sx * 0.62, (tableH - 0.055) / 2, sz * 1.0);
        tableGroup.add(leg);
      }
    }
    this.scene.add(tableGroup);

    // Cargar palas reales para la mesa y la estantería Dummy_P001/Dummy_P002
    const paddleLoader = new GLTFLoader();
    paddleLoader
      .loadAsync("/assets/models/pala_pro.glb")
      .then((gltf) => {
        if (this.disposed) return;
        for (const side of [-1, 1]) {
          const p = gltf.scene.clone(true);
          p.scale.setScalar(0.025);
          p.position.set(side * 0.36, tableH + 0.025, side * 1.02);
          p.rotation.set(Math.PI / 2, 0, side * 0.42);
          tableGroup.add(p);
        }
        for (let i = 0; i < 2; i++) {
          const dummy = this.paddleDummies[i];
          if (!dummy) continue;
          const rackP = gltf.scene.clone(true);
          rackP.scale.setScalar(0.024);
          rackP.position.copy(dummy.position);
          rackP.position.y += 0.02;
          this.scene.add(rackP);
        }
      })
      .catch(() => {});
  }

  private buildConquestPreview(): void {
    const center = new THREE.Vector3(4.532, 0.8076, 2.703);
    let sizeX = 1.338;
    let sizeZ = 1.903;
    if (this.terrenoMesh) {
      this.scene.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(this.terrenoMesh);
      if (!bb.isEmpty()) {
        center.set(
          (bb.min.x + bb.max.x) * 0.5,
          bb.max.y,
          (bb.min.z + bb.max.z) * 0.5
        );
        sizeX = Math.max(0.8, bb.max.x - bb.min.x);
        sizeZ = Math.max(1.0, bb.max.z - bb.min.z);
      }
    }
    this.conquestCenter.copy(center);

    const boardGroup = new THREE.Group();
    boardGroup.position.copy(center);
    this.scene.add(boardGroup);

    const allyGroup = new THREE.Group();
    const rivalGroup = new THREE.Group();
    boardGroup.add(allyGroup);
    boardGroup.add(rivalGroup);
    this.conquestAllyGroup = allyGroup;
    this.conquestRivalGroup = rivalGroup;

    const geoBase = new THREE.CylinderGeometry(0.082, 0.088, 0.014, 12).translate(0, 0.007, 0);
    const geoBastion = new THREE.BoxGeometry(0.11, 0.095, 0.11).translate(0, 0.061, 0);
    const geoTower = new THREE.CylinderGeometry(0.036, 0.052, 0.145, 8).translate(0, 0.086, 0);
    const geoWall = new THREE.BoxGeometry(0.18, 0.065, 0.044).translate(0, 0.046, 0);
    const allyMat = new THREE.MeshLambertMaterial({ color: 0x3b8ea5 });
    const rivalMat = new THREE.MeshLambertMaterial({ color: 0xb85252 });

    const addPieces = (
      target: THREE.Group,
      list: Array<{ type: "bastion" | "tower" | "wall"; x: number; z: number }>,
      mat: THREE.Material
    ) => {
      for (const piece of list) {
        const grp = new THREE.Group();
        grp.position.set(piece.x, 0, piece.z);
        grp.add(new THREE.Mesh(geoBase, mat));
        const bodyGeo =
          piece.type === "tower"
            ? geoTower
            : piece.type === "wall"
              ? geoWall
              : geoBastion;
        grp.add(new THREE.Mesh(bodyGeo, mat));
        target.add(grp);
      }
    };

    // División 5: 6 edificaciones azules propias y 6 rojas rivales (ocultas hasta el fin de semana)
    addPieces(allyGroup, DEFAULT_ALLY_PIECES, allyMat);
    addPieces(rivalGroup, DEFAULT_RIVAL_PIECES, rivalMat);

    // Línea táctica divisoria entre mitad aliada (z<0) y rival (z>0)
    const frontier = new THREE.Mesh(
      new THREE.PlaneGeometry(sizeX - 0.04, 0.018),
      new THREE.MeshBasicMaterial({
        color: 0xe6edf5,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    frontier.rotation.x = -Math.PI / 2;
    frontier.position.set(0, 0.002, 0);
    boardGroup.add(frontier);

    // Niebla volumétrica idéntica a VR sobre la mitad rival (z > 0)
    const fogGroup = new THREE.Group();
    const bCv = document.createElement("canvas");
    bCv.width = 256;
    bCv.height = 128;
    const bc = bCv.getContext("2d");
    if (bc) {
      bc.fillStyle = "#c8cfd8";
      bc.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 42; i++) {
        const cx = (i * 59) % 256;
        const cy = (i * 37) % 128;
        const r = 24 + (i % 5) * 10;
        const gr = bc.createRadialGradient(cx, cy, 4, cx, cy, r);
        const bright = i % 2 === 0 ? "rgba(238,242,248,0.65)" : "rgba(154,164,178,0.52)";
        gr.addColorStop(0, bright);
        gr.addColorStop(1, "rgba(200,207,216,0)");
        bc.fillStyle = gr;
        bc.beginPath();
        bc.arc(cx, cy, r, 0, Math.PI * 2);
        bc.fill();
      }
    }
    const baseTex = new THREE.CanvasTexture(bCv);
    baseTex.colorSpace = THREE.SRGBColorSpace;
    baseTex.wrapS = THREE.RepeatWrapping;
    baseTex.wrapT = THREE.RepeatWrapping;
    this.conquestFogBaseTex = baseTex;
    this.ownedTextures.push(baseTex);

    const fogW = Math.max(1.3, sizeX + 0.02);
    const fogD = Math.max(0.92, sizeZ * 0.5);
    const baseMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(fogW * 0.96, fogD * 0.96).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: baseTex,
        color: 0xcbd2dc,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    baseMesh.position.set(0, 0.025, fogD * 0.5 + 0.01);
    baseMesh.renderOrder = 4;
    fogGroup.add(baseMesh);

    const pCv = document.createElement("canvas");
    pCv.width = 128;
    pCv.height = 128;
    const pc = pCv.getContext("2d");
    if (pc) {
      pc.clearRect(0, 0, 128, 128);
      const lobes: Array<[number, number, number]> = [
        [64, 68, 44],
        [40, 74, 30],
        [88, 74, 30],
        [50, 48, 28],
        [78, 50, 26],
        [64, 82, 32],
      ];
      for (const [lx, ly, lr] of lobes) {
        const gr = pc.createRadialGradient(lx, ly, 4, lx, ly, lr);
        gr.addColorStop(0.0, "rgba(232,238,245,0.88)");
        gr.addColorStop(0.48, "rgba(206,214,225,0.58)");
        gr.addColorStop(0.82, "rgba(186,196,210,0.22)");
        gr.addColorStop(1.0, "rgba(180,190,204,0.0)");
        pc.fillStyle = gr;
        pc.beginPath();
        pc.arc(lx, ly, lr, 0, Math.PI * 2);
        pc.fill();
      }
    }
    const puffTex = new THREE.CanvasTexture(pCv);
    puffTex.colorSpace = THREE.SRGBColorSpace;
    this.ownedTextures.push(puffTex);

    const puffGeo = new THREE.PlaneGeometry(0.56, 0.42);
    const puffMat = new THREE.MeshBasicMaterial({
      map: puffTex,
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const inst = new THREE.InstancedMesh(puffGeo, puffMat, CONQUEST_FOG_PUFFS);
    inst.renderOrder = 5;
    inst.frustumCulled = false;

    this.conquestFogSeeds = [];
    for (let i = 0; i < CONQUEST_FOG_PUFFS; i++) {
      const tier = i % 3;
      const fracX = ((i * 29 + 11) % 100) / 100;
      const fracZ = ((i * 43 + 7) % 100) / 100;
      this.conquestFogSeeds.push({
        bx: (fracX - 0.5) * (fogW - 0.14),
        by: 0.06 + tier * 0.092 + (i % 4) * 0.014,
        bz: 0.12 + fracZ * (fogD - 0.14),
        rx: 0.045 + (i % 4) * 0.016,
        rz: 0.035 + (i % 3) * 0.014,
        spd: 0.3 + (i % 5) * 0.08,
        ph: i * 1.13,
        sc: 0.9 + tier * 0.16 + (i % 3) * 0.09,
      });
    }
    this.conquestFogPuffs = inst;
    fogGroup.add(inst);
    boardGroup.add(fogGroup);
    this.conquestFogGroup = fogGroup;

    const phase = getConquestPhase();
    rivalGroup.visible = phase !== "prep";
    fogGroup.visible = phase === "prep";
    this.loadConquestBanners();
  }

  private loadConquestBanners(): void {
    const allyGroup = this.conquestAllyGroup;
    const rivalGroup = this.conquestRivalGroup;
    if (!allyGroup || !rivalGroup) return;
    const loader = new GLTFLoader();

    const mount = (team: "ally" | "rival", parent: THREE.Group, posZ: number) => {
      loader.load(
        "/assets/club/Estandarte.glb",
        (gltf) => {
          if (this.disposed) return;
          const s = gltf.scene;
          s.scale.setScalar(0.145);
          s.position.set(0, 0, posZ);
          s.rotation.set(0, Math.PI / 2, 0);

          let bannerMesh: THREE.Mesh | null = null;
          s.traverse((o) => {
            const m = o as THREE.Mesh;
            if (m.isMesh || (o as THREE.SkinnedMesh).isSkinnedMesh) {
              m.castShadow = false;
              m.receiveShadow = false;
              if ((o as THREE.SkinnedMesh).isSkinnedMesh) {
                o.frustumCulled = false;
              }
              if (/estandarte/i.test(o.name || "")) bannerMesh = m;
            }
          });
          parent.add(s);

          if (team === "ally") {
            this.allyBannerMesh = bannerMesh;
            this.applyBannerTexture("ally", this.lastData.club.crestIcon);
          } else {
            this.rivalBannerMesh = bannerMesh;
            const allyId = resolveClubInsigniaId(this.lastData.club.crestIcon);
            this.applyBannerTexture("rival", allyId === "club2" ? "club7" : "club2");
          }

          if (gltf.animations && gltf.animations.length > 0) {
            const mixer = new THREE.AnimationMixer(s);
            const act = mixer.clipAction(gltf.animations[0]);
            act.timeScale = 0.65;
            act.play();
            if (team === "ally") this.allyBannerMixer = mixer;
            else this.rivalBannerMixer = mixer;
          }
        },
        undefined,
        (err) => {
          console.warn(`[ClubRoomScene] Error cargando Estandarte.glb (${team}):`, err);
        }
      );
    };

    mount("ally", allyGroup, -0.78);
    mount("rival", rivalGroup, 0.78);
  }

  private applyBannerTexture(team: "ally" | "rival", crestIcon?: string): void {
    const isAlly = team === "ally";
    const mesh = isAlly ? this.allyBannerMesh : this.rivalBannerMesh;
    if (!mesh) return;
    const baseSrc = isAlly
      ? "/assets/clubs/estandarte_azul.png"
      : "/assets/clubs/estandarte_rojo.png";
    const fallbackCol = isAlly ? "#0070ff" : "#e60000";
    const crestId = resolveClubInsigniaId(crestIcon);
    const insSrc = `/assets/clubs/insignias/${crestId}.png`;
    const gen = isAlly ? ++this.allyBannerGen : ++this.rivalBannerGen;

    const loadImg = (src: string) =>
      new Promise<HTMLImageElement | null>((resolve) => {
        const im = new Image();
        im.crossOrigin = "anonymous";
        im.onload = () => resolve(im);
        im.onerror = () => resolve(null);
        im.src = src;
      });

    Promise.all([loadImg(baseSrc), loadImg(insSrc)]).then(([baseImg, insImg]) => {
      const curGen = isAlly ? this.allyBannerGen : this.rivalBannerGen;
      if (this.disposed || gen !== curGen) return;
      const cv = document.createElement("canvas");
      cv.width = 512;
      cv.height = 512;
      const c = cv.getContext("2d");
      if (!c) return;
      if (baseImg) {
        c.drawImage(baseImg, 0, 0, 512, 512);
      } else {
        c.fillStyle = fallbackCol;
        c.fillRect(0, 0, 512, 512);
      }
      if (insImg) {
        const size = 366;
        c.drawImage(insImg, (512 - size) / 2, (512 - size) / 2, size, size);
      }
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.flipY = false;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.anisotropy = 4;

      if (isAlly) {
        this.allyBannerTex?.dispose();
        this.allyBannerTex = tex;
      } else {
        this.rivalBannerTex?.dispose();
        this.rivalBannerTex = tex;
      }

      const mat = mesh.material as THREE.MeshLambertMaterial;
      if (mat && mat.isMeshLambertMaterial && mat.userData?.isClubBanner) {
        mat.map = tex;
        mat.needsUpdate = true;
      } else {
        const nextMat = new THREE.MeshLambertMaterial({
          map: tex,
          side: THREE.DoubleSide,
        });
        nextMat.userData.isClubBanner = true;
        mesh.material = nextMat;
      }
    });
  }

  public updateData(data: ClubRoomData): void {
    this.lastData = data;
    if (!this.loaded) return;

    this.updateLogoWall(data.club);
    this.updateClubNamePlaque(data.club);
    this.updateStrategyScreen(data);
    this.updateRelaxScreen(data);
    this.updateMembersWall(data.members ?? [], data.presence ?? []);
    this.applyBannerTexture("ally", data.club.crestIcon);
  }

  private updateClubNamePlaque(club: ClubRecord): void {
    const cv = document.createElement("canvas");
    cv.width = 1024;
    cv.height = 168;
    const c = cv.getContext("2d");
    if (!c) return;
    c.clearRect(0, 0, 1024, 168);

    drawRoundedRect(c, 12, 12, 1000, 144, 24);
    const bg = c.createLinearGradient(0, 12, 0, 156);
    bg.addColorStop(0, "rgba(10, 22, 46, 0.94)");
    bg.addColorStop(1, "rgba(6, 13, 28, 0.96)");
    c.fillStyle = bg;
    c.fill();
    c.lineWidth = 5;
    c.strokeStyle = "#ffd257";
    c.stroke();

    const nameStr = String(club.name || "CRAZY PP CLUB").toUpperCase();
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#ffffff";
    let fontPx = 56;
    c.font = `900 ${fontPx}px Outfit, system-ui, sans-serif`;
    while (fontPx > 30 && c.measureText(nameStr).width > 930) {
      fontPx -= 3;
      c.font = `900 ${fontPx}px Outfit, system-ui, sans-serif`;
    }
    c.fillText(nameStr, 512, 68);

    const division = resolveClubDivision(club.division);
    c.fillStyle = "#ffd257";
    c.font = "800 26px Outfit, system-ui, sans-serif";
    c.fillText(`[${club.tag.toUpperCase()}] · DIVISIÓN ${division}`, 512, 124);

    if (this.clubNameTex) this.clubNameTex.dispose();
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.anisotropy = 4;
    this.clubNameTex = tex;

    if (!this.clubNameMesh) {
      this.clubNameMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(2.75, 0.44),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
      );
      this.clubNameMesh.renderOrder = 10;
      this.scene.add(this.clubNameMesh);
    } else {
      const mat = this.clubNameMesh.material as THREE.MeshBasicMaterial;
      mat.map = tex;
      mat.needsUpdate = true;
    }

    let cx = 0.01;
    let topY = 3.42;
    let maxZ = -4.79;
    if (this.logoMesh) {
      this.scene.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(this.logoMesh);
      if (!bb.isEmpty()) {
        cx = (bb.min.x + bb.max.x) * 0.5;
        topY = bb.max.y;
        maxZ = bb.max.z;
      }
    }
    this.clubNameMesh.position.set(cx, Math.min(topY + 0.28, 4.15), maxZ + 0.05);
    this.clubNameMesh.rotation.set(0, 0, 0);
  }

  private updateLogoWall(club: ClubRecord): void {
    if (!this.logoMesh) return;
    const division = resolveClubDivision(club.division);
    const insId = resolveClubInsigniaId(club.crestIcon);

    const paint = (insImg?: HTMLImageElement | null, divImg?: HTMLImageElement | null) => {
      if (!this.logoMesh) return;
      const cv = document.createElement("canvas");
      cv.width = 512;
      cv.height = 512;
      const c = cv.getContext("2d");
      if (!c) return;
      c.clearRect(0, 0, 512, 512);
      const cx = 256;

      if (insImg || divImg) {
        const grad = c.createRadialGradient(cx, 214, 32, cx, 240, 260);
        grad.addColorStop(0, "#1a3057");
        grad.addColorStop(0.55, "#0e1c36");
        grad.addColorStop(1, "#08101e");
        drawRoundedRect(c, 28, 12, 456, 452, 68);
        c.fillStyle = grad;
        c.fill();
        if (insImg) {
          const s = 348;
          c.drawImage(insImg, (512 - s) / 2, 214 - s / 2, s, s);
        }
        if (divImg) {
          c.drawImage(divImg, 0, 0, 512, 512);
        }
      } else {
        c.beginPath();
        c.arc(cx, 256, 224, 0, Math.PI * 2);
        c.fillStyle = "#0e2242";
        c.fill();
        c.lineWidth = 14;
        c.strokeStyle = "#ffd257";
        c.stroke();
        c.fillStyle = "#ffffff";
        c.font = "900 58px Outfit, sans-serif";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(club.tag.slice(0, 5).toUpperCase(), cx, 256);
      }

      if (this.logoTex) this.logoTex.dispose();
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.flipY = false;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.anisotropy = 4;
      this.logoTex = tex;
      const mat = this.logoMesh.material as THREE.MeshBasicMaterial;
      if (mat && mat.isMeshBasicMaterial && mat.userData?.isClubLogo) {
        mat.map = tex;
        mat.needsUpdate = true;
      } else {
        const nextMat = new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          depthWrite: false,
        });
        nextMat.userData.isClubLogo = true;
        this.logoMesh.material = nextMat;
      }
    };

    paint();
    const gen = ++this.logoLoadGen;
    const loadImg = (url: string) =>
      new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = url;
      });
    Promise.all([
      loadImg(`/assets/clubs/insignias/${insId}.png`),
      loadImg(`/assets/clubs/divisions/Division${division}.png`),
    ]).then(([insImg, divImg]) => {
      if (this.disposed || gen !== this.logoLoadGen) return;
      if (insImg || divImg) paint(insImg, divImg);
    });
  }

  private updateStrategyScreen(data: ClubRoomData): void {
    if (!this.pantallaEstrategias) return;
    const { club, memberCount, news } = data;
    const division = resolveClubDivision(club.division);
    const maxMembers = club.maxMembers || CLUB_MAX_MEMBERS;

    const cv = document.createElement("canvas");
    cv.width = 1024;
    cv.height = 576;
    const c = cv.getContext("2d");
    if (!c) return;
    c.scale(1024 / 640, 576 / 360);
    const bg = c.createLinearGradient(0, 0, 0, 360);
    bg.addColorStop(0, "#0a1628");
    bg.addColorStop(1, "#12294a");
    c.fillStyle = bg;
    c.fillRect(0, 0, 640, 360);
    c.strokeStyle = "#ffd257";
    c.lineWidth = 6;
    drawRoundedRect(c, 10, 10, 620, 340, 18);
    c.stroke();

    c.fillStyle = "#ffd257";
    c.font = "900 30px Outfit, system-ui, sans-serif";
    c.textAlign = "center";
    c.fillText("CAMPEONATOS SOCIALES DE CLUBES", 320, 56);

    c.fillStyle = "#8fd3e8";
    c.font = "700 21px Outfit, system-ui, sans-serif";
    c.fillText(
      `${club.name} [${club.tag}] · División ${division} · ${memberCount}/${maxMembers} Miembros`,
      320,
      96
    );

    const phase = getConquestPhase();
    const phaseCol = phase === "live" ? "#ff8787" : phase === "results" ? "#ffd257" : "#51cf66";
    drawRoundedRect(c, 34, 122, 572, 92, 14);
    c.fillStyle = "rgba(255,255,255,0.06)";
    c.fill();
    c.strokeStyle = phaseCol;
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = "#35c8ff";
    c.font = "800 22px Outfit, system-ui, sans-serif";
    c.textAlign = "left";
    c.fillText(`NUESTRO CLUB: ${DEFAULT_ALLY_PIECES.length} Estructuras`, 58, 158);
    c.fillStyle = phase === "prep" ? "#b0bac7" : "#ff6b6b";
    c.textAlign = "right";
    c.fillText(phase === "prep" ? "RIVAL: Oculto (niebla)" : "CLUB RIVAL: Visible", 582, 158);
    c.fillStyle = phaseCol;
    c.textAlign = "center";
    c.font = "700 16px Outfit, system-ui, sans-serif";
    const statusLine =
      phase === "live"
        ? "CAMPEONATO EN CURSO · Tablero bloqueado (Sáb–Dom hasta 15:00)"
        : phase === "results"
          ? "RESULTADOS DEL FIN DE SEMANA · Preparación el lunes"
          : "PREPARACIÓN · Distribuye tus estructuras (bloquea Sáb 00:00 Madrid)";
    c.fillText(statusLine, 320, 194);

    c.textAlign = "left";
    c.fillStyle = "#e9edf2";
    c.font = "600 20px Outfit, system-ui, sans-serif";
    const items = news.length
      ? news.map((n) => n.title)
      : [
          "Bienvenidos a la sede oficial 3D del Club",
          "Usa WASD o flechas para recorrer la sala",
          "Campeonatos sociales de conquista · Próximamente",
        ];
    for (let i = 0; i < Math.min(3, items.length); i++) {
      c.fillText(`• ${String(items[i]).slice(0, 48)}`, 44, 250 + i * 32);
    }

    if (this.stratTex) this.stratTex.dispose();
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.anisotropy = 4;
    this.stratTex = tex;
    this.pantallaEstrategias.material = new THREE.MeshBasicMaterial({ map: tex });
  }

  private updateRelaxScreen(data: ClubRoomData): void {
    if (!this.pantallaRelax) return;
    const { club, memberCount, onlineCount } = data;
    const maxMembers = club.maxMembers || CLUB_MAX_MEMBERS;
    const division = resolveClubDivision(club.division);

    const cv = document.createElement("canvas");
    cv.width = 640;
    cv.height = 360;
    const c = cv.getContext("2d");
    if (!c) return;
    c.fillStyle = "#07111f";
    c.fillRect(0, 0, 640, 360);
    c.strokeStyle = "#35c8ff";
    c.lineWidth = 4;
    drawRoundedRect(c, 8, 8, 624, 344, 16);
    c.stroke();

    c.fillStyle = "#ffd257";
    c.font = "800 22px Outfit, system-ui, sans-serif";
    c.textAlign = "left";
    c.fillText("▶ CANAL DEL CLUB · ZONA RELAX", 26, 40);

    c.textAlign = "center";
    c.fillStyle = "#35c8ff";
    c.font = "900 38px Outfit, system-ui, sans-serif";
    c.fillText(club.name.slice(0, 22), 320, 122);

    c.fillStyle = "#e9edf2";
    c.font = "600 22px Outfit, system-ui, sans-serif";
    c.fillText(`"${club.motto.slice(0, 40)}"`, 320, 168);

    c.fillStyle = "#ffd257";
    c.font = "700 22px Outfit, system-ui, sans-serif";
    c.fillText(
      `[${club.tag}] · División ${division} · ${memberCount}/${maxMembers} Miembros · ${onlineCount} en línea`,
      320,
      230
    );

    c.fillStyle = "#8ce99a";
    c.font = "600 18px Outfit, system-ui, sans-serif";
    c.fillText(
      "WASD / Flechas: moverse libremente · Arrastrar: mirar",
      320,
      298
    );

    if (this.relaxTex) this.relaxTex.dispose();
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.anisotropy = 4;
    this.relaxTex = tex;
    this.pantallaRelax.material = new THREE.MeshBasicMaterial({ map: tex });
  }

  private updateMembersWall(
    members: ClubMember[],
    presence: PresenceRecord[]
  ): void {
    const onlineSet = new Set(presence.map((p) => p.accountId));
    for (let i = 0; i < CLUB_MAX_MEMBERS; i++) {
      const mesh = this.playerMeshes[i];
      if (!mesh) continue;
      if (this.memberTexs[i]) {
        this.memberTexs[i]?.dispose();
        this.memberTexs[i] = null;
      }
      if (this.memberMats[i]) {
        this.memberMats[i]?.dispose();
        this.memberMats[i] = null;
      }
      const m = members[i];
      if (!m) {
        if (this.defaultPlayerMat) mesh.material = this.defaultPlayerMat;
        continue;
      }
      const online = onlineSet.has(m.accountId);
      const cv = document.createElement("canvas");
      cv.width = 512;
      cv.height = 512;
      const c = cv.getContext("2d");
      if (!c) continue;
      c.scale(2, 2);
      c.clearRect(0, 0, 256, 256);
      c.beginPath();
      c.arc(128, 128, 122, 0, Math.PI * 2);
      c.fillStyle = "#0c1628";
      c.fill();
      c.lineWidth = 8;
      c.strokeStyle = online ? "#51cf66" : "#ffd257";
      c.stroke();

      c.fillStyle = "#cfe6ff";
      c.beginPath();
      c.arc(128, 92, 30, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(128, 148, 44, Math.PI, 0);
      c.fill();

      c.fillStyle = "#ffffff";
      c.font = "800 26px Outfit, system-ui, sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(String(m.displayName || m.handle).slice(0, 12), 128, 186);

      c.fillStyle = "#ffd257";
      c.font = "700 18px Outfit, system-ui, sans-serif";
      const roleTxt =
        m.role === "owner" || m.role === "captain" ? "CAPITÁN" : "MIEMBRO";
      c.fillText(roleTxt, 128, 218);

      if (online) {
        c.beginPath();
        c.arc(208, 42, 12, 0, Math.PI * 2);
        c.fillStyle = "#51cf66";
        c.fill();
        c.lineWidth = 3;
        c.strokeStyle = "#0c1628";
        c.stroke();
      }

      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.flipY = false;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.anisotropy = 4;
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
      });
      this.memberTexs[i] = tex;
      this.memberMats[i] = mat;
      mesh.material = mat;
    }
  }

  public setView(view: ClubCameraView): void {
    const preset = CAMERA_PRESETS[view] ?? CAMERA_PRESETS.mesa;
    const angles = yawPitchFromLook(preset.pos, preset.look);
    this.targetPos.set(...preset.pos);
    this.targetYaw = angles.yaw;
    this.targetPitch = angles.pitch;
    this.presetTransition = true;
  }

  private isWalkable(x: number, z: number): boolean {
    if (x < -6.15 || x > 6.15 || z < -4.45 || z > 5.85) return false;
    // Evitar interior de la mesa de ping pong (girada 90°, centro en (0, -1.5))
    if (Math.abs(x) < 1.55 && Math.abs(z + 1.5) < 1.05) return false;
    // Evitar interior de la mesa circular de Estrategia (4.53, 2.70)
    if (Math.hypot(x - 4.53, z - 2.7) < 0.95) return false;
    return true;
  }

  private applyCameraTransform(): void {
    this.camera.position.copy(this.camPos);
    this.camera.rotation.set(this.camPitch, this.camYaw, 0, "YXZ");
  }

  private readonly onPointerDown = (e: PointerEvent): void => {
    this.dragging = true;
    this.presetTransition = false;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.dragStartYaw = this.camYaw;
    this.dragStartPitch = this.camPitch;
    this.renderer.domElement.style.cursor = "grabbing";
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    if (!this.dragging) return;
    const dx = e.clientX - this.dragStartX;
    const dy = e.clientY - this.dragStartY;
    this.camYaw = this.dragStartYaw - dx * 0.005;
    this.camPitch = THREE.MathUtils.clamp(
      this.dragStartPitch - dy * 0.004,
      -0.85,
      0.65
    );
  };

  private readonly onPointerUp = (): void => {
    this.dragging = false;
    this.renderer.domElement.style.cursor = "grab";
  };

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (isEditableElement(e.target) || isEditableElement(document.activeElement)) {
      return;
    }
    const code = e.code;
    if (
      code === "KeyW" ||
      code === "KeyA" ||
      code === "KeyS" ||
      code === "KeyD" ||
      code === "ArrowUp" ||
      code === "ArrowDown" ||
      code === "ArrowLeft" ||
      code === "ArrowRight"
    ) {
      if (code.startsWith("Arrow")) e.preventDefault();
      this.keys.add(code);
      this.presetTransition = false;
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private readonly onWindowBlur = (): void => {
    this.keys.clear();
  };

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private readonly loop = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);
    if (document.hidden) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    // 1. Movimiento libre con WASD o flechas del teclado
    let moveFwd = 0;
    let moveRight = 0;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) moveFwd += 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) moveFwd -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) moveRight += 1;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) moveRight -= 1;

    if (moveFwd !== 0 || moveRight !== 0) {
      const len = Math.hypot(moveFwd, moveRight);
      moveFwd /= len;
      moveRight /= len;
      const fx = -Math.sin(this.camYaw);
      const fz = -Math.cos(this.camYaw);
      const rx = Math.cos(this.camYaw);
      const rz = -Math.sin(this.camYaw);
      const step = FREE_WALK_SPEED * dt;
      const nx = this.camPos.x + (fx * moveFwd + rx * moveRight) * step;
      const nz = this.camPos.z + (fz * moveFwd + rz * moveRight) * step;
      if (this.isWalkable(nx, this.camPos.z)) this.camPos.x = nx;
      if (this.isWalkable(this.camPos.x, nz)) this.camPos.z = nz;
      this.camPos.y = THREE.MathUtils.lerp(this.camPos.y, FREE_WALK_EYE_Y, 1 - Math.exp(-dt * 6));
    } else if (this.presetTransition) {
      const alpha = 1 - Math.exp(-dt * 5.5);
      this.camPos.lerp(this.targetPos, alpha);
      this.camYaw += shortestAngleDiff(this.camYaw, this.targetYaw) * alpha;
      this.camPitch = THREE.MathUtils.lerp(this.camPitch, this.targetPitch, alpha);
      if (
        this.camPos.distanceTo(this.targetPos) < 0.01 &&
        Math.abs(shortestAngleDiff(this.camYaw, this.targetYaw)) < 0.005
      ) {
        this.presetTransition = false;
      }
    }

    // Animación de niebla volumétrica sobre la mitad rival durante preparación entre semana
    if (this.conquestFogGroup && this.conquestRivalGroup) {
      const phase = getConquestPhase();
      const fogOn = phase === "prep";
      this.conquestFogGroup.visible = fogOn;
      this.conquestRivalGroup.visible = !fogOn;
      if (fogOn && this.conquestFogPuffs) {
        this.conquestFogT += dt;
        const t = this.conquestFogT;
        if (this.conquestFogBaseTex) {
          this.conquestFogBaseTex.offset.x = Math.sin(t * 0.14) * 0.08;
          this.conquestFogBaseTex.offset.y = (t * 0.018) % 1;
        }
        const camX = this.camPos.x - this.conquestCenter.x;
        const camZ = this.camPos.z - this.conquestCenter.z;
        for (let i = 0; i < this.conquestFogSeeds.length; i++) {
          const s = this.conquestFogSeeds[i];
          const px = s.bx + Math.sin(t * s.spd + s.ph) * s.rx;
          const pz = s.bz + Math.cos(t * s.spd * 0.82 + s.ph) * s.rz;
          const py = s.by + Math.sin(t * s.spd * 1.15 + s.ph * 0.7) * 0.018;
          this.fogDummy.position.set(px, py, pz);
          this.fogDummy.rotation.set(0, Math.atan2(camX - px, camZ - pz), 0);
          this.fogDummy.scale.setScalar(s.sc * (0.94 + 0.06 * Math.sin(t * 0.6 + s.ph)));
          this.fogDummy.updateMatrix();
          this.conquestFogPuffs.setMatrixAt(i, this.fogDummy.matrix);
        }
        this.conquestFogPuffs.instanceMatrix.needsUpdate = true;
      }
    }

    // Animación de estandartes de guerra 3D
    if (this.allyBannerMixer) this.allyBannerMixer.update(dt);
    if (this.rivalBannerMixer && this.conquestRivalGroup?.visible) {
      this.rivalBannerMixer.update(dt);
    }

    this.applyCameraTransform();
    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver?.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onWindowBlur);

    this.logoTex?.dispose();
    this.clubNameTex?.dispose();
    this.allyBannerTex?.dispose();
    this.rivalBannerTex?.dispose();
    this.allyBannerMixer?.stopAllAction();
    this.rivalBannerMixer?.stopAllAction();
    this.stratTex?.dispose();
    this.relaxTex?.dispose();
    for (const t of this.memberTexs) t?.dispose();
    for (const m of this.memberMats) m?.dispose();
    for (const t of this.ownedTextures) t.dispose();
    this.ownedTextures.length = 0;
    this.ktx2Loader.dispose();

    this.scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh || (obj as THREE.Line).isLine) {
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => mat?.dispose());
      }
    });
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      dom.parentNode.removeChild(dom);
    }
  }
}
