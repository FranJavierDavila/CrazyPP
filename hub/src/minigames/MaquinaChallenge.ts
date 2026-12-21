import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export type ChallengeStatus = "ready" | "playing" | "gameover";

export interface ChallengeHudState {
  status: ChallengeStatus;
  score: number;
  bestScore: number;
  streak: number;
  bestStreak: number;
  lives: number;
  wave: number;
  feedback: string;
}

const STORAGE_KEY = "hub_desafio_maquina_v1";
const TABLE_W = 1.525;
const TABLE_L = 2.74;
const TABLE_H = 0.76;
const GRAVITY = 9.81;

export class MaquinaChallenge {
  private readonly container: HTMLElement;
  private readonly onHud: (hud: ChallengeHudState) => void;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;

  private readonly playerPaddle = new THREE.Group();
  private readonly maquinaPod = new THREE.Group();
  private readonly ballMesh: THREE.Mesh;
  private readonly targetRing: THREE.Mesh;

  private readonly ballPos = new THREE.Vector3(0, TABLE_H + 0.25, -1.2);
  private readonly ballVel = new THREE.Vector3(0, 1.5, 3.2);

  private status: ChallengeStatus = "ready";
  private score = 0;
  private bestScore = 0;
  private streak = 0;
  private bestStreak = 0;
  private lives = 3;
  private wave = 1;
  private feedback = "Mueve la pala con ratón, tacto o teclas ←/→";

  private playerTargetX = 0;
  private keyLeft = false;
  private keyRight = false;
  private targetZoneX = 0;
  private ballInPlay = false;
  private returning = false;
  private launchCooldown = 0.6;
  private rafId: number | null = null;
  private lastTime = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement, onHud: (hud: ChallengeHudState) => void) {
    this.container = container;
    this.onHud = onHud;
    this.loadBest();

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.1, 35);
    this.camera.position.set(0, 2.05, 2.68);
    this.camera.lookAt(0, TABLE_H, -0.2);

    this.scene.add(new THREE.HemisphereLight(0xaee2ff, 0x0b1630, 1.15));
    const key = new THREE.DirectionalLight(0xffffff, 2.0);
    key.position.set(1.5, 4.0, 2.4);
    this.scene.add(key);

    const rim = new THREE.PointLight(0x35e0ff, 5.5, 10);
    rim.position.set(0, 2.0, -2.2);
    this.scene.add(rim);

    this.buildArena();

    // Zona objetivo iluminada en el campo de Máquina
    const ringGeo = new THREE.RingGeometry(0.14, 0.22, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffd257,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    this.targetRing = new THREE.Mesh(ringGeo, ringMat);
    this.targetRing.rotation.x = -Math.PI / 2;
    this.targetRing.position.set(0, TABLE_H + 0.008, -TABLE_L * 0.28);
    this.scene.add(this.targetRing);

    // Pelota
    this.ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.026, 16, 16),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0x35e0ff,
        emissiveIntensity: 0.45,
        roughness: 0.2,
      })
    );
    this.ballMesh.visible = false;
    this.scene.add(this.ballMesh);

    // Pala jugador
    this.playerPaddle.position.set(0, TABLE_H + 0.16, TABLE_L / 2 + 0.18);
    this.scene.add(this.playerPaddle);
    this.loadAssets();

    // Listeners de control (ratón, táctil y teclado)
    const dom = this.renderer.domElement;
    dom.style.touchAction = "none";
    dom.addEventListener("pointermove", this.onPointerMove);
    dom.addEventListener("pointerdown", this.onPointerMove);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.emitHud();
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private loadBest(): void {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { bestScore?: number; bestStreak?: number };
      if (typeof parsed.bestScore === "number") this.bestScore = parsed.bestScore;
      if (typeof parsed.bestStreak === "number") this.bestStreak = parsed.bestStreak;
    } catch {
      // ignore storage errors
    }
  }

  private saveBest(): void {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ bestScore: this.bestScore, bestStreak: this.bestStreak })
      );
    } catch {
      // ignore storage errors
    }
  }

  private buildArena(): void {
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(TABLE_W, 0.05, TABLE_L),
      new THREE.MeshStandardMaterial({ color: 0x0d3668, roughness: 0.4 })
    );
    top.position.y = TABLE_H - 0.025;
    this.scene.add(top);

    const frame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(TABLE_W, 0.008, TABLE_L)),
      new THREE.LineBasicMaterial({ color: 0xffffff })
    );
    frame.position.y = TABLE_H + 0.003;
    this.scene.add(frame);

    const net = new THREE.Mesh(
      new THREE.PlaneGeometry(TABLE_W + 0.2, 0.15),
      new THREE.MeshBasicMaterial({ color: 0x8fd3e8, transparent: true, opacity: 0.32, side: THREE.DoubleSide })
    );
    net.position.set(0, TABLE_H + 0.075, 0);
    this.scene.add(net);

    // Anfitrión Máquina en el fondo de la mesa
    const podBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.36, 0.06, 28),
      new THREE.MeshBasicMaterial({ color: 0x35e0ff, transparent: true, opacity: 0.42 })
    );
    podBase.position.set(0, 0.66, -TABLE_L / 2 - 0.42);
    this.maquinaPod.add(podBase);
    this.scene.add(this.maquinaPod);

    const grid = new THREE.GridHelper(10, 20, 0x1e4b8f, 0x0c1c38);
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.3;
    this.scene.add(grid);
  }

  private loadAssets(): void {
    // Pala fallback inmediata
    const fallbackBlade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.016, 24),
      new THREE.MeshStandardMaterial({ color: 0xff5b6e, emissive: 0x441118, roughness: 0.35 })
    );
    fallbackBlade.rotation.x = Math.PI / 2;
    this.playerPaddle.add(fallbackBlade);

    const loader = new GLTFLoader();
    loader
      .loadAsync("/assets/models/pala_pro.glb")
      .then((gltf) => {
        if (this.disposed) return;
        const model = gltf.scene;
        model.scale.setScalar(0.032);
        this.playerPaddle.remove(fallbackBlade);
        this.playerPaddle.add(model);
      })
      .catch(() => {});

    // Cargar Máquina real en el extremo lejano de la mesa
    loader
      .loadAsync("/assets/models/maquina_hub.glb")
      .then((gltf) => {
        if (this.disposed) return;
        const m = gltf.scene;
        const box = new THREE.Box3().setFromObject(m);
        const size = new THREE.Vector3();
        box.getSize(size);
        const scale = 1.05 / Math.max(0.1, size.y);
        m.scale.setScalar(scale);
        const scaledBox = new THREE.Box3().setFromObject(m);
        const center = new THREE.Vector3();
        scaledBox.getCenter(center);
        m.position.set(-center.x, 0.68 - scaledBox.min.y, -TABLE_L / 2 - 0.42 - center.z);
        this.maquinaPod.add(m);
      })
      .catch(() => {});
  }

  public start(): void {
    this.status = "playing";
    this.score = 0;
    this.streak = 0;
    this.lives = 3;
    this.wave = 1;
    this.ballInPlay = false;
    this.returning = false;
    this.launchCooldown = 0.45;
    this.pickNextTargetZone();
    this.feedback = "¡Prepárate! Máquina va a lanzar";
    this.emitHud();
  }

  private pickNextTargetZone(): void {
    this.targetZoneX = (Math.random() - 0.5) * (TABLE_W * 0.68);
    this.targetRing.position.x = this.targetZoneX;
  }

  private launchBall(): void {
    this.ballInPlay = true;
    this.returning = false;
    this.ballMesh.visible = true;

    const speedFactor = 1 + (this.wave - 1) * 0.11;
    const startX = (Math.random() - 0.5) * 0.45;
    const destX = (Math.random() - 0.5) * (TABLE_W * 0.80);
    const flightTime = Math.max(0.58, 1.05 / speedFactor);

    this.ballPos.set(startX, TABLE_H + 0.36, -TABLE_L / 2 - 0.15);
    const vx = (destX - startX) / flightTime;
    const vz = (TABLE_L + 0.30) / flightTime;
    const vy = 1.75;
    this.ballVel.set(vx, vy, vz);
    this.feedback = `Oleada ${this.wave} · ¡Devuélvela hacia el anillo dorado!`;
    this.emitHud();
  }

  private readonly onPointerMove = (e: PointerEvent): void => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    this.playerTargetX = THREE.MathUtils.clamp(nx * (TABLE_W * 0.65), -TABLE_W * 0.58, TABLE_W * 0.58);
  };

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") this.keyLeft = true;
    if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") this.keyRight = true;
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") this.keyLeft = false;
    if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") this.keyRight = false;
  };

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private emitHud(): void {
    this.onHud({
      status: this.status,
      score: this.score,
      bestScore: this.bestScore,
      streak: this.streak,
      bestStreak: this.bestStreak,
      lives: this.lives,
      wave: this.wave,
      feedback: this.feedback,
    });
  }

  private readonly loop = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);
    if (document.hidden) return;

    const dt = Math.min(0.04, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    // Control teclado
    if (this.keyLeft) this.playerTargetX -= 2.1 * dt;
    if (this.keyRight) this.playerTargetX += 2.1 * dt;
    this.playerTargetX = THREE.MathUtils.clamp(this.playerTargetX, -TABLE_W * 0.58, TABLE_W * 0.58);
    this.playerPaddle.position.x = THREE.MathUtils.lerp(this.playerPaddle.position.x, this.playerTargetX, 1 - Math.exp(-dt * 18));

    // Pulso del anillo objetivo
    const pulse = 1 + Math.sin(now * 0.006) * 0.08;
    this.targetRing.scale.setScalar(pulse);

    if (this.status === "playing") {
      if (!this.ballInPlay) {
        this.launchCooldown -= dt;
        if (this.launchCooldown <= 0) {
          this.launchBall();
        }
      } else {
        this.ballVel.y -= GRAVITY * dt;
        this.ballPos.addScaledVector(this.ballVel, dt);

        // Rebote en mesa
        if (
          Math.abs(this.ballPos.x) <= TABLE_W / 2 &&
          Math.abs(this.ballPos.z) <= TABLE_L / 2 &&
          this.ballPos.y <= TABLE_H + 0.026 &&
          this.ballVel.y < 0
        ) {
          this.ballPos.y = TABLE_H + 0.026;
          this.ballVel.y = Math.abs(this.ballVel.y) * 0.80;

          // Si la bola vuelve al campo de Máquina, comprobar diana de precisión
          if (this.returning && this.ballPos.z < -0.15) {
            const distToTarget = Math.hypot(
              this.ballPos.x - this.targetZoneX,
              this.ballPos.z - this.targetRing.position.z
            );
            const bonus = distToTarget <= 0.28 ? 3 : distToTarget <= 0.48 ? 2 : 1;
            const gained = 100 * bonus + this.streak * 15;
            this.score += gained;
            if (this.score > this.bestScore) {
              this.bestScore = this.score;
              this.saveBest();
            }
            this.feedback =
              bonus === 3
                ? `¡DIANA PERFECTA ×3! +${gained} pts`
                : bonus === 2
                  ? `¡Gran precisión ×2! +${gained} pts`
                  : `¡Devuelta válida! +${gained} pts`;
            this.wave = 1 + Math.floor(this.streak / 4);
            this.pickNextTargetZone();
            this.ballInPlay = false;
            this.ballMesh.visible = false;
            this.launchCooldown = Math.max(0.32, 0.7 - this.wave * 0.05);
            this.emitHud();
          }
        }

        // Comprobar golpeo con la pala del jugador
        if (!this.returning && this.ballVel.z > 0 && this.ballPos.z >= TABLE_L / 2 + 0.04 && this.ballPos.z <= TABLE_L / 2 + 0.34) {
          const dx = this.ballPos.x - this.playerPaddle.position.x;
          if (Math.abs(dx) <= 0.24) {
            this.returning = true;
            this.streak += 1;
            if (this.streak > this.bestStreak) {
              this.bestStreak = this.streak;
              this.saveBest();
            }
            // Desvío lateral en función de dónde golpea en la pala para apuntar a la diana
            const aimX = THREE.MathUtils.clamp(dx * 5.2, -1.9, 1.9);
            this.ballVel.set(aimX, 2.35, -(4.1 + this.wave * 0.18));
            this.feedback = `Racha ×${this.streak}`;
            this.emitHud();
          }
        }

        // Fallo: la bola pasa al jugador
        if (!this.returning && this.ballPos.z > TABLE_L / 2 + 0.65) {
          this.lives -= 1;
          this.streak = 0;
          this.ballInPlay = false;
          this.ballMesh.visible = false;
          if (this.lives <= 0) {
            this.status = "gameover";
            this.feedback = "Fin del desafío · ¡Comparte tu puntuación!";
          } else {
            this.launchCooldown = 0.85;
            this.feedback = `¡Fallaste! Te quedan ${this.lives} vidas`;
          }
          this.emitHud();
        } else if (this.returning && (this.ballPos.z < -TABLE_L / 2 - 0.5 || this.ballPos.y < 0.05)) {
          this.ballInPlay = false;
          this.ballMesh.visible = false;
          this.launchCooldown = 0.55;
        }

        this.ballMesh.position.copy(this.ballPos);
      }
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
    const dom = this.renderer.domElement;
    dom.removeEventListener("pointermove", this.onPointerMove);
    dom.removeEventListener("pointerdown", this.onPointerMove);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Line).isLine) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => m?.dispose());
      }
    });
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
