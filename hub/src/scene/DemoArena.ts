import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export type DemoCameraMode = "tv" | "top" | "court";

export interface DemoHudState {
  scoreMaquina: number;
  scoreRival: number;
  rally: number;
  speedKmh: number;
  server: "maquina" | "rival";
  lastEvent: string;
}

const TABLE_W = 1.525;
const TABLE_L = 2.74;
const TABLE_H = 0.76;
const NET_H = 0.1525;
const GRAVITY = 9.81;

export class DemoArena {
  private readonly container: HTMLElement;
  private readonly onHud: (hud: DemoHudState) => void;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;

  private readonly ballMesh: THREE.Mesh;
  private readonly trailLine: THREE.Line;
  private readonly trailPositions: Float32Array;
  private readonly paddleNear = new THREE.Group();
  private readonly paddleFar = new THREE.Group();

  private readonly ballPos = new THREE.Vector3(0, TABLE_H + 0.25, 1.15);
  private readonly ballVel = new THREE.Vector3(0.4, 1.8, -3.8);
  private readonly ballSpin = new THREE.Vector3(0, 0, 0);

  private rafId: number | null = null;
  private lastTime = 0;
  private paused = false;
  private disposed = false;
  private cameraMode: DemoCameraMode = "tv";
  private resizeObserver: ResizeObserver | null = null;

  private scoreMaquina = 0;
  private scoreRival = 0;
  private rally = 0;
  private server: "maquina" | "rival" = "maquina";
  private lastHitter: "maquina" | "rival" = "maquina";
  private bouncedFar = false;
  private bouncedNear = false;
  private servePause = 0.6;
  private hudTimer = 0;
  private lastEvent = "DEMO IA · En curso";

  private readonly _camPos = new THREE.Vector3();
  private readonly _camLook = new THREE.Vector3(0, TABLE_H + 0.12, 0);

  constructor(container: HTMLElement, onHud: (hud: DemoHudState) => void) {
    this.container = container;
    this.onHud = onHud;

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 40);
    this.applyCameraInstant();

    // Luces arena
    this.scene.add(new THREE.HemisphereLight(0x9bd7ff, 0x0b1630, 1.05));
    const spot = new THREE.DirectionalLight(0xffffff, 2.0);
    spot.position.set(1.6, 4.2, 2.2);
    this.scene.add(spot);

    const rim1 = new THREE.PointLight(0x35e0ff, 5, 10);
    rim1.position.set(-2.4, 2.2, -1.6);
    this.scene.add(rim1);

    const rim2 = new THREE.PointLight(0xffd257, 4.5, 10);
    rim2.position.set(2.4, 2.2, 1.6);
    this.scene.add(rim2);

    this.buildTable();

    // Pelota y estela
    const ballGeo = new THREE.SphereGeometry(0.022, 16, 16);
    const ballMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffd257,
      emissiveIntensity: 0.35,
      roughness: 0.25,
    });
    this.ballMesh = new THREE.Mesh(ballGeo, ballMat);
    this.scene.add(this.ballMesh);

    const trailLen = 22;
    this.trailPositions = new Float32Array(trailLen * 3);
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute("position", new THREE.BufferAttribute(this.trailPositions, 3));
    const trailMat = new THREE.LineBasicMaterial({
      color: 0x35e0ff,
      transparent: true,
      opacity: 0.65,
    });
    this.trailLine = new THREE.Line(trailGeo, trailMat);
    this.scene.add(this.trailLine);

    // Palas iniciales (placeholder instantáneo + upgrade con pala_pro.glb real)
    this.paddleNear.position.set(0, TABLE_H + 0.18, TABLE_L / 2 + 0.24);
    this.paddleFar.position.set(0, TABLE_H + 0.18, -TABLE_L / 2 - 0.24);
    this.scene.add(this.paddleNear, this.paddleFar);
    this.loadPaddles();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.resetServe("maquina");
    this.emitHud();
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private buildTable(): void {
    // Tablero ITTF azul profundo con líneas blancas
    const topGeo = new THREE.BoxGeometry(TABLE_W, 0.05, TABLE_L);
    const topMat = new THREE.MeshStandardMaterial({
      color: 0x0e3b70,
      roughness: 0.42,
      metalness: 0.12,
    });
    const top = new THREE.Mesh(topGeo, topMat);
    top.position.y = TABLE_H - 0.025;
    this.scene.add(top);

    // Bordes luminosos y línea central
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xe9f4ff });
    const centerLine = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.003, TABLE_L), lineMat);
    centerLine.position.y = TABLE_H + 0.002;
    this.scene.add(centerLine);

    const edgeFrame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(TABLE_W, 0.006, TABLE_L)),
      new THREE.LineBasicMaterial({ color: 0xffffff })
    );
    edgeFrame.position.y = TABLE_H + 0.003;
    this.scene.add(edgeFrame);

    // Patas estilizadas
    const legGeo = new THREE.BoxGeometry(0.07, TABLE_H - 0.05, 0.07);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x091326, metalness: 0.5, roughness: 0.4 });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(legGeo, legMat);
        leg.position.set(sx * (TABLE_W * 0.42), (TABLE_H - 0.05) / 2, sz * (TABLE_L * 0.36));
        this.scene.add(leg);
      }
    }

    // Red semitransparente con cinta superior
    const netGeo = new THREE.PlaneGeometry(TABLE_W + 0.24, NET_H);
    const netMat = new THREE.MeshBasicMaterial({
      color: 0x8fd3e8,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
    });
    const net = new THREE.Mesh(netGeo, netMat);
    net.position.set(0, TABLE_H + NET_H / 2, 0);
    this.scene.add(net);

    const tape = new THREE.Mesh(
      new THREE.BoxGeometry(TABLE_W + 0.26, 0.016, 0.01),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    tape.position.set(0, TABLE_H + NET_H, 0);
    this.scene.add(tape);

    // Rejilla de pista
    const grid = new THREE.GridHelper(10, 20, 0x1e4b8f, 0x0c1c38);
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.35;
    this.scene.add(grid);
  }

  private createFallbackPaddle(colorHex: number): THREE.Group {
    const g = new THREE.Group();
    const blade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.082, 0.082, 0.014, 24),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.4 })
    );
    blade.rotation.x = Math.PI / 2;
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.018, 0.11, 12),
      new THREE.MeshStandardMaterial({ color: 0x1e293b })
    );
    handle.position.y = -0.11;
    g.add(blade, handle);
    return g;
  }

  private loadPaddles(): void {
    const nearFallback = this.createFallbackPaddle(0xff5b6e);
    const farFallback = this.createFallbackPaddle(0x35e0ff);
    this.paddleNear.add(nearFallback);
    this.paddleFar.add(farFallback);

    const loader = new GLTFLoader();
    loader
      .loadAsync("/assets/models/pala_pro.glb")
      .then((gltf) => {
        if (this.disposed) return;
        const makePaddle = (hex: number) => {
          const clone = gltf.scene.clone(true);
          clone.scale.setScalar(0.026);
          clone.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const m = obj as THREE.Mesh;
              const mat = (m.material as THREE.MeshStandardMaterial).clone();
              if (/goma/i.test(m.name)) {
                mat.color.setHex(hex);
              }
              m.material = mat;
            }
          });
          return clone;
        };
        this.paddleNear.remove(nearFallback);
        this.paddleFar.remove(farFallback);
        this.paddleNear.add(makePaddle(0xff5b6e));
        this.paddleFar.add(makePaddle(0x35e0ff));
      })
      .catch(() => {
        // Mantiene las palas procedurales si falla la carga
      });
  }

  private resetServe(who: "maquina" | "rival"): void {
    this.server = who;
    this.lastHitter = who;
    this.rally = 0;
    this.bouncedFar = false;
    this.bouncedNear = false;
    this.servePause = 0.55;

    const dirZ = who === "maquina" ? 1 : -1;
    const startZ = who === "maquina" ? -TABLE_L / 2 - 0.12 : TABLE_L / 2 + 0.12;
    const startX = (Math.random() - 0.5) * 0.55;
    this.ballPos.set(startX, TABLE_H + 0.24, startZ);

    const targetX = (Math.random() - 0.5) * 0.95;
    const flightT = 0.62 + Math.random() * 0.14;
    const vx = (targetX - startX) / flightT;
    const vz = (dirZ * (TABLE_L * 0.88)) / flightT;
    const vy = 1.45 + Math.random() * 0.35;
    this.ballVel.set(vx, vy, vz);
    this.ballSpin.set(0, (Math.random() - 0.5) * 8, 0);

    for (let i = 0; i < this.trailPositions.length; i += 3) {
      this.trailPositions[i] = this.ballPos.x;
      this.trailPositions[i + 1] = this.ballPos.y;
      this.trailPositions[i + 2] = this.ballPos.z;
    }
    this.trailLine.geometry.attributes.position.needsUpdate = true;
    this.lastEvent = who === "maquina" ? "Saque de Máquina" : "Saque de Rival IA";
  }

  private returnShot(by: "maquina" | "rival"): void {
    this.rally += 1;
    this.lastHitter = by;
    this.bouncedFar = false;
    this.bouncedNear = false;

    const dirZ = by === "maquina" ? 1 : -1;
    const targetZ = dirZ * (TABLE_L * 0.32 + Math.random() * 0.24);
    const targetX = (Math.random() - 0.5) * (TABLE_W * 0.78);
    const speedBoost = Math.min(1.45, 1 + this.rally * 0.035);
    const flightT = (0.56 - Math.min(0.16, this.rally * 0.012)) / speedBoost;

    const vx = (targetX - this.ballPos.x) / Math.max(0.32, flightT);
    const vz = (targetZ - this.ballPos.z) / Math.max(0.32, flightT);
    const vy = 1.65 + (0.5 * GRAVITY * flightT * flightT - (this.ballPos.y - TABLE_H)) / Math.max(0.35, flightT) * 0.35;

    this.ballVel.set(
      THREE.MathUtils.clamp(vx, -4.4, 4.4),
      THREE.MathUtils.clamp(vy, 1.35, 3.1),
      THREE.MathUtils.clamp(vz, -6.4, 6.4)
    );
    this.ballSpin.set(0, (Math.random() - 0.5) * 14, 0);
    this.lastEvent =
      this.rally >= 6 ? `Rally intenso (${this.rally} golpes)` : by === "maquina" ? "Golpe de Máquina" : "Respuesta Rival IA";
  }

  private awardPoint(winner: "maquina" | "rival"): void {
    if (winner === "maquina") {
      this.scoreMaquina += 1;
      this.lastEvent = "Punto para Máquina";
    } else {
      this.scoreRival += 1;
      this.lastEvent = "Punto para Rival IA";
    }
    if (this.scoreMaquina >= 11 || this.scoreRival >= 11) {
      this.scoreMaquina = 0;
      this.scoreRival = 0;
      this.lastEvent = "Nuevo set · Demo IA";
    }
    this.resetServe(winner);
    this.emitHud();
  }

  public setCameraMode(mode: DemoCameraMode): void {
    this.cameraMode = mode;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (!paused) this.lastTime = performance.now();
  }

  public restart(): void {
    this.scoreMaquina = 0;
    this.scoreRival = 0;
    this.resetServe("maquina");
    this.emitHud();
  }

  private getTargetCamPos(): THREE.Vector3 {
    if (this.cameraMode === "top") {
      return this._camPos.set(0, 3.35, 1.45);
    }
    if (this.cameraMode === "court") {
      return this._camPos.set(0, 1.48, 2.75);
    }
    return this._camPos.set(2.15, 1.85, 2.35);
  }

  private applyCameraInstant(): void {
    this.camera.position.copy(this.getTargetCamPos());
    this.camera.lookAt(this._camLook);
  }

  private emitHud(): void {
    this.onHud({
      scoreMaquina: this.scoreMaquina,
      scoreRival: this.scoreRival,
      rally: this.rally,
      speedKmh: Math.round(this.ballVel.length() * 3.6 * 2.4),
      server: this.server,
      lastEvent: this.lastEvent,
    });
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
    if (this.paused || document.hidden) return;

    const dt = Math.min(0.04, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    // Interpolar cámara
    const camTarget = this.getTargetCamPos();
    this.camera.position.lerp(camTarget, 1 - Math.exp(-dt * 5));
    this.camera.lookAt(this._camLook);

    if (this.servePause > 0) {
      this.servePause = Math.max(0, this.servePause - dt);
    } else {
      // Física simplificada con gravedad + efecto Magnus lateral
      this.ballVel.y -= GRAVITY * dt;
      this.ballVel.x += this.ballSpin.y * 0.045 * dt;
      this.ballPos.addScaledVector(this.ballVel, dt);

      // Rebote en mesa
      const onTableX = Math.abs(this.ballPos.x) <= TABLE_W / 2;
      const onTableZ = Math.abs(this.ballPos.z) <= TABLE_L / 2;
      if (onTableX && onTableZ && this.ballPos.y <= TABLE_H + 0.022 && this.ballVel.y < 0) {
        this.ballPos.y = TABLE_H + 0.022;
        this.ballVel.y = Math.abs(this.ballVel.y) * 0.84;
        if (this.ballPos.z < 0) this.bouncedFar = true;
        else this.bouncedNear = true;
      }

      // Respuesta automática IA en extremos (con pequeña probabilidad realista de fallo tras rallies largos)
      if (this.ballPos.z > TABLE_L / 2 + 0.16 && this.ballVel.z > 0) {
        const missChance = this.rally > 7 ? 0.24 : 0.08;
        if (this.bouncedNear && Math.random() > missChance) {
          this.returnShot("rival");
        } else {
          this.awardPoint("maquina");
        }
      } else if (this.ballPos.z < -TABLE_L / 2 - 0.16 && this.ballVel.z < 0) {
        const missChance = this.rally > 7 ? 0.22 : 0.06;
        if (this.bouncedFar && Math.random() > missChance) {
          this.returnShot("maquina");
        } else {
          this.awardPoint("rival");
        }
      } else if (this.ballPos.y < 0.05) {
        this.awardPoint(this.lastHitter === "maquina" ? "rival" : "maquina");
      }
    }

    // Seguimiento de palas
    this.paddleNear.position.x = THREE.MathUtils.lerp(
      this.paddleNear.position.x,
      THREE.MathUtils.clamp(this.ballPos.x, -TABLE_W * 0.58, TABLE_W * 0.58),
      dt * 9
    );
    this.paddleNear.position.y = THREE.MathUtils.lerp(
      this.paddleNear.position.y,
      THREE.MathUtils.clamp(this.ballPos.y, TABLE_H + 0.08, TABLE_H + 0.45),
      dt * 9
    );

    this.paddleFar.position.x = THREE.MathUtils.lerp(
      this.paddleFar.position.x,
      THREE.MathUtils.clamp(this.ballPos.x, -TABLE_W * 0.58, TABLE_W * 0.58),
      dt * 9
    );
    this.paddleFar.position.y = THREE.MathUtils.lerp(
      this.paddleFar.position.y,
      THREE.MathUtils.clamp(this.ballPos.y, TABLE_H + 0.08, TABLE_H + 0.45),
      dt * 9
    );

    this.ballMesh.position.copy(this.ballPos);

    // Actualizar estela
    for (let i = this.trailPositions.length - 1; i >= 3; i--) {
      this.trailPositions[i] = this.trailPositions[i - 3];
    }
    this.trailPositions[0] = this.ballPos.x;
    this.trailPositions[1] = this.ballPos.y;
    this.trailPositions[2] = this.ballPos.z;
    this.trailLine.geometry.attributes.position.needsUpdate = true;

    this.hudTimer += dt;
    if (this.hudTimer >= 0.14) {
      this.hudTimer = 0;
      this.emitHud();
    }

    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver?.disconnect();
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Line).isLine) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => m?.dispose());
      }
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
