import * as THREE from "three";
import { BroadcastAvatarRig } from "./BroadcastAvatarRig";
import type { ReplayFrame } from "@/lib/replay-types";
import {
  AVATAR_CATALOG_HUB,
  PADDLE_SKIN_STYLES,
  createDefaultManifest,
  type AvatarCatalogId,
  type AvatarManifest,
  type BroadcastAnimState,
  type BroadcastBallState,
  type BroadcastCameraMode,
  type BroadcastDisplayProfile,
  type BroadcastPlayerSlot,
  type BroadcastSportEvent,
  type CompactPlayerPose,
} from "@/lib/broadcast-types";

export interface LiveBroadcastCallbacks {
  onHudUpdate?: (hud: {
    score: [number, number];
    games: [number, number];
    rally: number;
    lastSpeedKmh: number;
    lastEventText: string;
  }) => void;
}

interface ReplaySnapshot {
  tMs: number;
  ballP: [number, number, number];
  poseA: CompactPlayerPose | null;
  poseB: CompactPlayerPose | null;
}

/**
 * Escena independiente CrazyPP Live 3D Broadcast:
 * - Mesa ITTF completa (2.74 × 1.525 × 0.76 m), red, pelota + estela + anillos de bote.
 * - Dos avatares 3D completos (`BroadcastAvatarRig`) siempre encuadrados en cámara en cualquier aspect ratio.
 * - Simulador realista con fase de SAQUE (lanzamiento con mano libre + golpeo) y RALLY (derecha/revés con contacto exacto).
 */
export class LiveBroadcastScene {
  private readonly container: HTMLElement;
  private readonly callbacks: LiveBroadcastCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;

  private readonly avatarA = new BroadcastAvatarRig("A");
  private readonly avatarB = new BroadcastAvatarRig("B");

  private readonly ballMesh: THREE.Mesh;
  private readonly trailLine: THREE.Line;
  private readonly trailPositions: Float32Array;
  private readonly trailCount = 26;
  private readonly bounceRing: THREE.Mesh;
  private bounceRingLife = 0;

  private cameraMode: BroadcastCameraMode = "lateral";
  private profile: BroadcastDisplayProfile = "desktop";
  private simulationActive = true;
  private paused = false;

  // Estado deportivo visual
  private ballTargetPos = new THREE.Vector3(0, 1.05, 0);
  private score: [number, number] = [0, 0];
  private games: [number, number] = [0, 0];
  private rally = 0;
  private lastSpeedKmh = 0;
  private lastEventText = "Retransmisión 3D lista";

  // Buffer circular de 12 s para repetición instantánea 0.5×
  private readonly replayRing: ReplaySnapshot[] = [];
  private latestPoseA: CompactPlayerPose | null = null;
  private latestPoseB: CompactPlayerPose | null = null;
  private replayCursorSec = 0;

  // Simulador realista de 2 fases (SAQUE -> RALLY) a 30 Hz
  private simTime = 0;
  private simSeq = 0;
  private simAccum = 0;
  private simPhase: "serve" | "rally" = "serve";
  private simServer: BroadcastPlayerSlot = "A";
  private simFromSide: BroadcastPlayerSlot = "A";
  private simPhaseT = 0;
  private simSegmentDur = 0.78;
  private simStartX = -0.22;
  private simEndX = 0.28;
  private simBouncedOwn = false;
  private simBouncedOpp = false;
  private simIsServeFlight = false;
  private simPlayerAX = -0.22;
  private simPlayerBX = 0.15;

  private rafId: number | null = null;
  private lastTime = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;

  private readonly _camDesiredPos = new THREE.Vector3(5.2, 2.32, 0);
  private readonly _camDesiredLook = new THREE.Vector3(0, 0.96, 0);
  private readonly _mLook = new THREE.Matrix4();
  private readonly _qLook = new THREE.Quaternion();
  private readonly _vUp = new THREE.Vector3(0, 1, 0);
  private readonly _vEye = new THREE.Vector3();
  private readonly _vLookAt = new THREE.Vector3();
  private readonly _ePad = new THREE.Euler(0, 0, 0, "YXZ");
  private readonly _qPad = new THREE.Quaternion();

  constructor(container: HTMLElement, callbacks: LiveBroadcastCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color(0x060e22);
    this.scene.fog = new THREE.Fog(0x060e22, 10.5, 24);

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 50);
    this.computeCameraGoal();
    this.camera.position.copy(this._camDesiredPos);
    this.camera.lookAt(this._camDesiredLook);

    this.buildArenaAndTable();

    // Pelota 3D ITTF 40 mm
    this.ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.025, 18, 18),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xffd257,
        emissiveIntensity: 0.45,
        roughness: 0.2,
      })
    );
    this.ballMesh.position.set(0, 1.05, 0);
    this.scene.add(this.ballMesh);

    // Estela luminosa de trayectoria
    this.trailPositions = new Float32Array(this.trailCount * 3);
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute("position", new THREE.BufferAttribute(this.trailPositions, 3));
    this.trailLine = new THREE.Line(
      trailGeo,
      new THREE.LineBasicMaterial({
        color: 0x35e0ff,
        transparent: true,
        opacity: 0.72,
      })
    );
    this.scene.add(this.trailLine);

    // Anillo de impacto en la mesa al botar la pelota
    this.bounceRing = new THREE.Mesh(
      new THREE.RingGeometry(0.02, 0.095, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffd257,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.bounceRing.rotation.x = -Math.PI / 2;
    this.bounceRing.position.y = 0.765;
    this.scene.add(this.bounceRing);

    this.scene.add(this.avatarA.root);
    this.scene.add(this.avatarB.root);

    // Cargar manifests iniciales reales (cuerpo completo `basico` + `female`)
    void this.avatarA.applyManifest(createDefaultManifest("A", "basico", "fuego"));
    void this.avatarB.applyManifest(createDefaultManifest("B", "female", "carbon"));

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private buildArenaAndTable(): void {
    const hemi = new THREE.HemisphereLight(0xbbe2ff, 0x0a1326, 1.2);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff7ea, 2.2);
    key.position.set(3.2, 5.6, 2.4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 16;
    key.shadow.camera.left = -4.2;
    key.shadow.camera.right = 4.2;
    key.shadow.camera.top = 4.2;
    key.shadow.camera.bottom = -4.2;
    this.scene.add(key);

    const rimA = new THREE.PointLight(0x35e0ff, 5.8, 12, 1.5);
    rimA.position.set(-2.6, 2.4, 2.8);
    this.scene.add(rimA);

    const rimB = new THREE.PointLight(0xffd257, 5.4, 12, 1.5);
    rimB.position.set(2.6, 2.4, -2.8);
    this.scene.add(rimB);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 20),
      new THREE.MeshStandardMaterial({
        color: 0x09162e,
        roughness: 0.75,
        metalness: 0.12,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const grid = new THREE.GridHelper(16, 32, 0x1d4e89, 0x0e2348);
    grid.position.y = 0.002;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.35;
    this.scene.add(grid);

    // Mesa reglamentaria ITTF: ancho 1.525 m, largo 2.74 m, altura 0.76 m
    const tableGroup = new THREE.Group();
    const topMat = new THREE.MeshStandardMaterial({
      color: 0x0f3b7c,
      roughness: 0.36,
      metalness: 0.08,
    });
    const topMesh = new THREE.Mesh(new THREE.BoxGeometry(1.525, 0.04, 2.74), topMat);
    topMesh.position.y = 0.74;
    topMesh.castShadow = true;
    topMesh.receiveShadow = true;
    tableGroup.add(topMesh);

    const lineMat = new THREE.MeshBasicMaterial({ color: 0xeef6ff });
    const sideL = new THREE.Mesh(new THREE.PlaneGeometry(0.022, 2.74), lineMat);
    sideL.rotation.x = -Math.PI / 2;
    sideL.position.set(-0.751, 0.761, 0);
    const sideR = sideL.clone();
    sideR.position.x = 0.751;
    const endA = new THREE.Mesh(new THREE.PlaneGeometry(1.525, 0.022), lineMat);
    endA.rotation.x = -Math.PI / 2;
    endA.position.set(0, 0.761, 1.359);
    const endB = endA.clone();
    endB.position.z = -1.359;
    const centerLine = new THREE.Mesh(new THREE.PlaneGeometry(0.008, 2.74), lineMat);
    centerLine.rotation.x = -Math.PI / 2;
    centerLine.position.set(0, 0.761, 0);
    tableGroup.add(sideL, sideR, endA, endB, centerLine);

    const legMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.6,
      roughness: 0.35,
    });
    for (const lx of [-0.58, 0.58]) {
      for (const lz of [-0.95, 0.95]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.06), legMat);
        leg.position.set(lx, 0.36, lz);
        leg.castShadow = true;
        tableGroup.add(leg);
      }
    }

    const net = new THREE.Mesh(
      new THREE.PlaneGeometry(1.83, 0.1525),
      new THREE.MeshBasicMaterial({
        color: 0x94d2ff,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
      })
    );
    net.position.set(0, 0.76 + 0.07625, 0);
    tableGroup.add(net);

    const netTape = new THREE.Mesh(
      new THREE.BoxGeometry(1.83, 0.015, 0.008),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    netTape.position.set(0, 0.76 + 0.1525, 0);
    tableGroup.add(netTape);

    this.scene.add(tableGroup);
  }

  public setCameraMode(mode: BroadcastCameraMode): void {
    this.cameraMode = mode;
    if (mode === "replay") {
      this.replayCursorSec = Math.max(0, this.replayRing.length - 1);
    }
  }

  public setProfile(profile: BroadcastDisplayProfile): void {
    this.profile = profile;
    const maxDpr = profile === "mobile" ? 1.25 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.camera.fov = profile === "event" ? 38 : profile === "mobile" ? 48 : 42;
    this.camera.updateProjectionMatrix();
    this.trailLine.visible = profile !== "mobile";
    this.avatarA.setNameplateVisible(profile !== "event");
    this.avatarB.setNameplateVisible(profile !== "event");
  }

  public setSimulationActive(active: boolean): void {
    this.simulationActive = active;
    if (!active) {
      this.avatarA.resetSequence();
      this.avatarB.resetSequence();
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public restart(): void {
    this.score = [0, 0];
    this.games = [0, 0];
    this.rally = 0;
    this.lastSpeedKmh = 0;
    this.simPhase = "serve";
    this.simServer = "A";
    this.simFromSide = "A";
    this.simPhaseT = 0;
    this.simIsServeFlight = false;
    this.simBouncedOwn = false;
    this.simBouncedOpp = false;
    this.replayRing.length = 0;
    this.avatarA.resetSequence();
    this.avatarB.resetSequence();
    this.lastEventText = "Saque inicial · Exhibición 3D";
    this.callbacks.onHudUpdate?.({
      score: [...this.score] as [number, number],
      games: [...this.games] as [number, number],
      rally: this.rally,
      lastSpeedKmh: this.lastSpeedKmh,
      lastEventText: this.lastEventText,
    });
  }

  public randomizeExhibitionMatch(): {
    manifestA: AvatarManifest;
    manifestB: AvatarManifest;
  } {
    const avatarKeys = Object.keys(AVATAR_CATALOG_HUB) as AvatarCatalogId[];
    const paddleKeys = Object.keys(PADDLE_SKIN_STYLES);

    const pickIdxA = Math.floor(Math.random() * avatarKeys.length);
    let pickIdxB = Math.floor(Math.random() * (avatarKeys.length - 1));
    if (pickIdxB >= pickIdxA) pickIdxB += 1;

    const padIdxA = Math.floor(Math.random() * paddleKeys.length);
    let padIdxB = Math.floor(Math.random() * (paddleKeys.length - 1));
    if (padIdxB >= padIdxA) padIdxB += 1;

    const avA = avatarKeys[pickIdxA];
    const avB = avatarKeys[pickIdxB];
    const padA = paddleKeys[padIdxA];
    const padB = paddleKeys[padIdxB];

    const manifestA = createDefaultManifest("A", avA, padA);
    manifestA.displayName = `${AVATAR_CATALOG_HUB[avA].label.split(" ")[0]} (IA)`;
    manifestA.clubTag = "DEMO";

    const manifestB = createDefaultManifest("B", avB, padB);
    manifestB.displayName = `${AVATAR_CATALOG_HUB[avB].label.split(" ")[0]} (IA)`;
    manifestB.clubTag = "DEMO";

    void this.avatarA.applyManifest(manifestA);
    void this.avatarB.applyManifest(manifestB);
    this.restart();

    return { manifestA, manifestB };
  }

  /**
   * Exporta los últimos ~12 s del buffer circular al formato compacto `ReplayFrame[]`
   * para guardar una repetición 3D compartible (/replays/[id]).
   */
  public exportRecentReplayFrames(): {
    frames: ReplayFrame[];
    finalScore: [number, number];
  } {
    if (this.replayRing.length < 2) {
      return { frames: [], finalScore: [...this.score] as [number, number] };
    }
    const baseT = this.replayRing[0].tMs;
    const frames: ReplayFrame[] = this.replayRing.map((snap) => {
      const pA = snap.poseA?.paddle ?? [0.25, 1.0, 1.45];
      const pB = snap.poseB?.paddle ?? [-0.25, 1.0, -1.45];
      return [
        Math.max(0, Math.round(snap.tMs - baseT)),
        Math.round(snap.ballP[0] * 1000) / 1000,
        Math.round(snap.ballP[1] * 1000) / 1000,
        Math.round(snap.ballP[2] * 1000) / 1000,
        Math.round(pA[0] * 1000) / 1000,
        Math.round(pA[1] * 1000) / 1000,
        Math.round(pA[2] * 1000) / 1000,
        Math.round(pB[0] * 1000) / 1000,
        Math.round(pB[1] * 1000) / 1000,
        Math.round(pB[2] * 1000) / 1000,
      ];
    });
    return { frames, finalScore: [...this.score] as [number, number] };
  }

  public async applyManifest(slot: BroadcastPlayerSlot, manifest: AvatarManifest): Promise<void> {
    if (slot === "A") {
      await this.avatarA.applyManifest(manifest);
    } else {
      await this.avatarB.applyManifest(manifest);
    }
  }

  public ingestPose(pose: CompactPlayerPose): void {
    if (pose.slot === "A") {
      this.latestPoseA = pose;
      this.avatarA.pushPose(pose);
    } else {
      this.latestPoseB = pose;
      this.avatarB.pushPose(pose);
    }
  }

  public ingestBall(ball: BroadcastBallState): void {
    this.ballTargetPos.set(ball.p[0], ball.p[1], ball.p[2]);
  }

  public ingestScoreAndEvents(
    score?: [number, number],
    games?: [number, number],
    rally?: number,
    events?: BroadcastSportEvent[]
  ): void {
    if (score) this.score = score;
    if (games) this.games = games;
    if (typeof rally === "number") this.rally = rally;
    if (events && events.length > 0) {
      for (const ev of events) {
        if (ev.type === "bounce" && ev.pos) {
          this.triggerBounceRing(ev.pos[0], ev.pos[2]);
        }
        if (ev.speedKmh) this.lastSpeedKmh = Math.round(ev.speedKmh);
        if (ev.type === "hit") {
          this.lastEventText = `Golpe Jugador ${ev.slot ?? "?"} · ${Math.round(ev.speedKmh ?? 0)} km/h`;
        } else if (ev.type === "point") {
          this.lastEventText = `Punto · Marcador ${this.score[0]} - ${this.score[1]}`;
        }
      }
    }
    this.callbacks.onHudUpdate?.({
      score: [...this.score] as [number, number],
      games: [...this.games] as [number, number],
      rally: this.rally,
      lastSpeedKmh: this.lastSpeedKmh,
      lastEventText: this.lastEventText,
    });
  }

  private triggerBounceRing(x: number, z: number): void {
    this.bounceRing.position.set(x, 0.764, z);
    this.bounceRingLife = 1;
  }

  private lookQuatAt(eyeX: number, eyeY: number, eyeZ: number, tx: number, ty: number, tz: number): [number, number, number, number] {
    this._vEye.set(eyeX, eyeY, eyeZ);
    this._vLookAt.set(tx, ty, tz);
    // lookAt en Three orienta -Z hacia el target; los huesos Mixamo miran hacia +Z, así que invertimos el vector
    this._mLook.lookAt(this._vLookAt, this._vEye, this._vUp);
    this._qLook.setFromRotationMatrix(this._mLook);
    return [this._qLook.x, this._qLook.y, this._qLook.z, this._qLook.w];
  }

  private paddleQuatFor(slot: BroadcastPlayerSlot, state: BroadcastAnimState): [number, number, number, number] {
    const baseYaw = slot === "A" ? Math.PI : 0;
    const pitch = state === "serve" ? 0.35 : state === "forehand" || state === "smash" ? -0.32 : -0.18;
    const yawOffset = state === "backhand" ? (slot === "A" ? -0.25 : 0.25) : slot === "A" ? 0.22 : -0.22;
    this._ePad.set(pitch, baseYaw + yawOffset, 0, "YXZ");
    this._qPad.setFromEuler(this._ePad);
    return [this._qPad.x, this._qPad.y, this._qPad.z, this._qPad.w];
  }

  private stepDemoSimulator(dt: number): void {
    this.simTime += dt;

    let bx = 0;
    let by = 1.0;
    let bz = 0;

    if (this.simPhase === "serve") {
      const serveDur = 1.15;
      this.simPhaseT += dt / serveDur;
      const u = Math.min(1, this.simPhaseT);
      const isA = this.simServer === "A";
      const zBase = isA ? 1.8 : -1.8;
      const forwardZ = isA ? -1 : 1;
      const rightSign = isA ? 1 : -1;
      const serverX = isA ? -0.25 : 0.25;
      if (isA) {
        this.simPlayerAX = THREE.MathUtils.lerp(this.simPlayerAX, serverX, dt * 6);
        this.simPlayerBX = THREE.MathUtils.lerp(this.simPlayerBX, 0.05, dt * 4);
      } else {
        this.simPlayerBX = THREE.MathUtils.lerp(this.simPlayerBX, serverX, dt * 6);
        this.simPlayerAX = THREE.MathUtils.lerp(this.simPlayerAX, -0.05, dt * 4);
      }

      // Pelota en mano libre (izquierda) y luego lanzamiento vertical de saque (+0.38 m)
      const handX = (isA ? this.simPlayerAX : this.simPlayerBX) - rightSign * 0.14;
      const handZ = zBase + forwardZ * 0.38;
      if (u < 0.32) {
        bx = handX;
        by = 0.96 - Math.sin((u / 0.32) * Math.PI) * 0.05;
        bz = handZ;
      } else {
        const tossU = Math.min(1, (u - 0.32) / 0.56);
        bx = handX;
        by = 0.96 + 4 * 0.38 * tossU * (1 - tossU);
        bz = handZ;
      }

      if (this.simPhaseT >= 0.88) {
        // Impacto del saque -> pasar a vuelo de rally con doble bote
        this.simPhase = "rally";
        this.simPhaseT = 0;
        this.simFromSide = this.simServer;
        this.simIsServeFlight = true;
        this.simStartX = handX;
        this.simEndX = isA ? 0.32 : -0.32;
        this.simBouncedOwn = false;
        this.simBouncedOpp = false;
        this.rally = 1;
        this.lastSpeedKmh = 46;
        this.lastEventText = `Saque Jugador ${this.simServer} · ${this.lastSpeedKmh} km/h`;
        this.callbacks.onHudUpdate?.({
          score: [...this.score] as [number, number],
          games: [...this.games] as [number, number],
          rally: this.rally,
          lastSpeedKmh: this.lastSpeedKmh,
          lastEventText: this.lastEventText,
        });
      }
    } else {
      this.simPhaseT += dt / this.simSegmentDur;
      if (this.simPhaseT >= 1) {
        this.simPhaseT = 0;
        this.simIsServeFlight = false;

        // Fin de punto cada 8 golpes para volver a mostrar saques reales
        if (this.rally >= 8) {
          const winnerIdx = this.simFromSide === "A" ? 0 : 1;
          this.score[winnerIdx] += 1;
          if (this.score[winnerIdx] >= 11 && Math.abs(this.score[0] - this.score[1]) >= 2) {
            this.games[winnerIdx] += 1;
            this.score = [0, 0];
          }
          if ((this.score[0] + this.score[1]) % 2 === 0) {
            this.simServer = this.simServer === "A" ? "B" : "A";
          }
          this.simPhase = "serve";
          this.simPhaseT = 0;
          this.rally = 0;
          this.lastEventText = `Punto Jugador ${winnerIdx === 0 ? "A" : "B"} · ${this.score[0]} - ${this.score[1]}`;
          this.callbacks.onHudUpdate?.({
            score: [...this.score] as [number, number],
            games: [...this.games] as [number, number],
            rally: this.rally,
            lastSpeedKmh: this.lastSpeedKmh,
            lastEventText: this.lastEventText,
          });
          return;
        }

        this.simFromSide = this.simFromSide === "A" ? "B" : "A";
        this.simStartX = this.simEndX;
        this.simEndX = Math.sin(this.simTime * 2.1 + this.rally * 1.4) * 0.56;
        this.simBouncedOpp = false;
        this.rally += 1;
        this.lastSpeedKmh = Math.round(52 + Math.abs(Math.sin(this.simTime * 2.3)) * 32);
        this.lastEventText = `Golpe Jugador ${this.simFromSide} · ${this.lastSpeedKmh} km/h`;
        this.callbacks.onHudUpdate?.({
          score: [...this.score] as [number, number],
          games: [...this.games] as [number, number],
          rally: this.rally,
          lastSpeedKmh: this.lastSpeedKmh,
          lastEventText: this.lastEventText,
        });
      }

      const u = Math.min(1, this.simPhaseT);
      const zStart = this.simFromSide === "A" ? 1.42 : -1.42;
      const zEnd = this.simFromSide === "A" ? -1.42 : 1.42;
      bx = THREE.MathUtils.lerp(this.simStartX, this.simEndX, u);
      bz = THREE.MathUtils.lerp(zStart, zEnd, u);

      if (this.simIsServeFlight) {
        // Trayectoria reglamentaria de saque: bote propio en u=0.25, pasa red en 0.50, bote rival en u=0.76
        if (u < 0.25) {
          const k = u / 0.25;
          by = THREE.MathUtils.lerp(0.96, 0.785, k * k);
        } else if (u < 0.76) {
          if (!this.simBouncedOwn) {
            this.simBouncedOwn = true;
            this.triggerBounceRing(bx, bz);
          }
          const k = (u - 0.25) / 0.51;
          by = 0.785 + Math.sin(k * Math.PI) * 0.34;
        } else {
          if (!this.simBouncedOpp) {
            this.simBouncedOpp = true;
            this.triggerBounceRing(bx, bz);
          }
          const k = (u - 0.76) / 0.24;
          by = 0.785 + Math.sin(k * Math.PI * 0.7) * 0.22;
        }
      } else {
        // Trayectoria de rally: sobre la red -> bote en campo rival (u=0.68) -> subida hacia la pala
        if (u < 0.68) {
          const k = u / 0.68;
          by = 0.785 + Math.sin(k * Math.PI) * 0.34 + (1 - k) * 0.16;
        } else {
          if (!this.simBouncedOpp) {
            this.simBouncedOpp = true;
            this.triggerBounceRing(bx, bz);
          }
          const k = (u - 0.68) / 0.32;
          by = 0.785 + Math.sin(k * Math.PI * 0.72) * 0.24;
        }
      }

      // Desplazamiento lateral suave de ambos jugadores
      const recvX = THREE.MathUtils.clamp(this.simEndX, -0.78, 0.78);
      if (this.simFromSide === "A") {
        this.simPlayerBX = THREE.MathUtils.lerp(this.simPlayerBX, recvX, dt * 6.5);
        this.simPlayerAX = THREE.MathUtils.lerp(this.simPlayerAX, this.simStartX * 0.45, dt * 3.0);
      } else {
        this.simPlayerAX = THREE.MathUtils.lerp(this.simPlayerAX, recvX, dt * 6.5);
        this.simPlayerBX = THREE.MathUtils.lerp(this.simPlayerBX, this.simStartX * 0.45, dt * 3.0);
      }
    }

    this.ballTargetPos.set(bx, by, bz);

    // Publicar poses simuladas a 30 Hz por el MISMO contrato CompactPlayerPose que Quest
    this.simAccum += dt;
    if (this.simAccum >= 1 / 30) {
      this.simAccum = 0;
      this.simSeq += 1;
      const tMs = Math.round(this.simTime * 1000);

      const buildSimulatedPose = (slot: BroadcastPlayerSlot): CompactPlayerPose => {
        const isA = slot === "A";
        const zBase = isA ? 1.82 : -1.82;
        const forwardZ = isA ? -1 : 1; // dirección hacia la mesa/red
        const rightSign = isA ? 1 : -1; // lado del brazo derecho del jugador en espacio mundo
        const px = isA ? this.simPlayerAX : this.simPlayerBX;
        const isServingNow = this.simPhase === "serve" && this.simServer === slot;
        const isReceiving = this.simPhase === "rally" && this.simFromSide !== slot;
        const justHit = this.simPhase === "rally" && this.simFromSide === slot && this.simPhaseT < 0.28;

        let animState: BroadcastAnimState = "ready";
        let crouch = 0.09 + Math.abs(px) * 0.12;

        // Posiciones base de guardia deportiva (mano derecha con pala, mano izquierda libre equilibrando)
        let padX = px + rightSign * 0.28;
        let padY = 1.02;
        let padZ = zBase + forwardZ * 0.36;

        let offX = px - rightSign * 0.26;
        let offY = 1.04;
        let offZ = zBase + forwardZ * 0.28;

        if (isServingNow) {
          animState = "serve";
          const u = Math.min(1, this.simPhaseT);
          // Mano izquierda sujeta y lanza la pelota hacia arriba
          offX = px - rightSign * 0.14;
          offZ = zBase + forwardZ * 0.38;
          offY = u < 0.32 ? 0.94 : 0.94 + Math.sin(Math.min(1, (u - 0.32) / 0.35) * Math.PI) * 0.18;

          // Mano derecha arma atrás y acelera hacia el punto exacto de la pelota al golpear
          if (u < 0.62) {
            padX = px + rightSign * 0.38;
            padY = 0.94;
            padZ = zBase + forwardZ * 0.14;
          } else {
            const k = Math.min(1, (u - 0.62) / 0.28);
            padX = THREE.MathUtils.lerp(px + rightSign * 0.38, bx, k);
            padY = THREE.MathUtils.lerp(0.94, by, k);
            padZ = THREE.MathUtils.lerp(zBase + forwardZ * 0.14, bz, k);
          }
          crouch = 0.14;
        } else if (isReceiving) {
          const u = Math.min(1, this.simPhaseT);
          const isForehand = (this.simEndX - px) * rightSign >= -0.08;
          animState = isForehand ? "forehand" : "backhand";
          crouch = 0.12 + u * 0.06;

          if (u < 0.72) {
            // Preparación (backswing) en el lado de derecha o revés
            const prep = Math.min(1, u / 0.65);
            const prepX = isForehand ? px + rightSign * 0.44 : px - rightSign * 0.22;
            const prepZ = zBase + forwardZ * (isForehand ? 0.16 : 0.24);
            padX = THREE.MathUtils.lerp(padX, prepX, prep);
            padY = THREE.MathUtils.lerp(padY, 0.94, prep);
            padZ = THREE.MathUtils.lerp(padZ, prepZ, prep);
          } else {
            // Aceleración hacia el punto EXACTO de contacto con la pelota (bx, by, bz)
            const k = Math.min(1, (u - 0.72) / 0.28);
            const prepX = isForehand ? px + rightSign * 0.44 : px - rightSign * 0.22;
            const prepZ = zBase + forwardZ * (isForehand ? 0.16 : 0.24);
            padX = THREE.MathUtils.lerp(prepX, bx, k);
            padY = THREE.MathUtils.lerp(0.94, Math.max(0.84, by), k);
            padZ = THREE.MathUtils.lerp(prepZ, bz, k);
          }
        } else if (justHit) {
          // Acompañamiento (follow-through) tras el impacto
          const k = Math.min(1, this.simPhaseT / 0.28);
          animState = "recovery";
          padX = THREE.MathUtils.lerp(this.simStartX, px + rightSign * 0.14, k);
          padY = THREE.MathUtils.lerp(1.16, 1.04, k);
          padZ = THREE.MathUtils.lerp(zBase + forwardZ * 0.48, zBase + forwardZ * 0.36, k);
        }

        const headY = (isA ? 1.66 : 1.56) - crouch;
        const headQ = this.lookQuatAt(px, headY, zBase, bx, by, bz);
        const padQ = this.paddleQuatFor(slot, animState);

        return {
          slot,
          seq: this.simSeq,
          gameTimeMs: tMs,
          flags: 7, // HMD + Left + Right (diestro: mano derecha = pala, mano izquierda = libre)
          head: [px, headY, zBase, headQ[0], headQ[1], headQ[2], headQ[3]],
          leftHand: [offX, offY, offZ, 0, 0, 0, 1],
          rightHand: [padX, padY, padZ, padQ[0], padQ[1], padQ[2], padQ[3]],
          paddle: [padX, padY, padZ, padQ[0], padQ[1], padQ[2], padQ[3]],
          animState,
        };
      };

      this.ingestPose(buildSimulatedPose("A"));
      this.ingestPose(buildSimulatedPose("B"));
    }
  }

  private computeCameraGoal(): void {
    const bx = this.ballMesh ? this.ballMesh.position.x : 0;
    const bz = this.ballMesh ? this.ballMesh.position.z : 0;
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const tanHalfV = Math.tan(vFovRad / 2);
    const tanHalfH = tanHalfV * Math.max(0.55, this.camera.aspect);

    // Garantizar que ambos jugadores (z = ±1.85 m + brazos/márgenes -> ±2.65 m) SIEMPRE caben en pantalla
    const lateralDist = Math.max(4.75, 2.65 / tanHalfH, 1.38 / tanHalfV);

    if (this.cameraMode === "lateral") {
      this._camDesiredPos.set(lateralDist, 2.28, 0.0);
      this._camDesiredLook.set(0, 0.96, 0);
    } else if (this.cameraMode === "top") {
      const topH = Math.max(5.2, 2.65 / tanHalfH);
      this._camDesiredPos.set(0.05, topH, 0.25);
      this._camDesiredLook.set(0, 0.76, 0);
    } else if (this.cameraMode === "follow") {
      const followDist = Math.max(4.5, 2.45 / tanHalfH);
      this._camDesiredPos.set(followDist + bx * 0.22, 2.15, bz * 0.18);
      this._camDesiredLook.set(bx * 0.28, 0.96, bz * 0.15);
    } else {
      const diagX = Math.max(3.9, 2.2 / tanHalfH);
      const orbit = Math.sin(performance.now() * 0.0004) * 0.45;
      this._camDesiredPos.set(diagX + orbit, 2.15, 2.35);
      this._camDesiredLook.set(bx * 0.2, 0.98, 0);
    }
  }

  private updateCamera(dt: number): void {
    this.computeCameraGoal();
    const alpha = 1 - Math.exp(-dt * 4.5);
    this.camera.position.lerp(this._camDesiredPos, alpha);
    this.camera.lookAt(this._camDesiredLook);
  }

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

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (!this.paused) {
      if (this.cameraMode === "replay" && this.replayRing.length > 10) {
        this.replayCursorSec = (this.replayCursorSec + dt * 30 * 0.5) % this.replayRing.length;
        const snap = this.replayRing[Math.floor(this.replayCursorSec)];
        this.ballTargetPos.set(snap.ballP[0], snap.ballP[1], snap.ballP[2]);
      } else {
        if (this.simulationActive) {
          this.stepDemoSimulator(dt);
        }
        if (
          this.replayRing.length === 0 ||
          now - this.replayRing[this.replayRing.length - 1].tMs >= 33
        ) {
          this.replayRing.push({
            tMs: now,
            ballP: [this.ballTargetPos.x, this.ballTargetPos.y, this.ballTargetPos.z],
            poseA: this.latestPoseA,
            poseB: this.latestPoseB,
          });
          if (this.replayRing.length > 360) this.replayRing.shift();
        }
      }

      // Suavizar pelota y estela
      this.ballMesh.position.lerp(this.ballTargetPos, 1 - Math.exp(-dt * 30));
      for (let i = this.trailCount - 1; i > 0; i -= 1) {
        this.trailPositions[i * 3] = this.trailPositions[(i - 1) * 3];
        this.trailPositions[i * 3 + 1] = this.trailPositions[(i - 1) * 3 + 1];
        this.trailPositions[i * 3 + 2] = this.trailPositions[(i - 1) * 3 + 2];
      }
      this.trailPositions[0] = this.ballMesh.position.x;
      this.trailPositions[1] = this.ballMesh.position.y;
      this.trailPositions[2] = this.ballMesh.position.z;
      this.trailLine.geometry.attributes.position.needsUpdate = true;

      // Anillo de bote
      if (this.bounceRingLife > 0.01) {
        this.bounceRingLife = Math.max(0, this.bounceRingLife - dt * 3.4);
        const s = 0.6 + (1 - this.bounceRingLife) * 2.2;
        this.bounceRing.scale.setScalar(s);
        (this.bounceRing.material as THREE.MeshBasicMaterial).opacity =
          this.bounceRingLife * 0.78;
        this.bounceRing.visible = true;
      } else {
        this.bounceRing.visible = false;
      }

      this.avatarA.update(dt);
      this.avatarB.update(dt);
    }

    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver?.disconnect();
    this.avatarA.dispose();
    this.avatarB.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
