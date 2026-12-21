import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { sampleReplayAtTime } from "@/lib/replay-math";
import type { ReplayPayload, SampledReplayState } from "@/lib/replay-types";

export type ReplayCameraMode = "tv" | "top" | "court";

export interface ReplayTickHud extends SampledReplayState {
  playing: boolean;
  speed: number;
  clipStartMs: number;
  clipEndMs: number;
}

const TABLE_W = 1.525;
const TABLE_L = 2.74;
const TABLE_H = 0.76;

export class ReplayViewer3D {
  private readonly container: HTMLElement;
  private readonly payload: ReplayPayload;
  private readonly onTick: (hud: ReplayTickHud) => void;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;

  private readonly ballMesh: THREE.Mesh;
  private readonly bounceRing: THREE.Mesh;
  private readonly trailLine: THREE.Line;
  private readonly trailPositions: Float32Array;
  private readonly paddleA = new THREE.Group();
  private readonly paddleB = new THREE.Group();

  private playing = true;
  private speed = 1;
  private currentMs = 0;
  private clipStartMs = 0;
  private clipEndMs: number;
  private cameraMode: ReplayCameraMode = "tv";

  private rafId: number | null = null;
  private lastTime = 0;
  private hudAccum = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;
  private readonly _camPos = new THREE.Vector3();
  private readonly _camLook = new THREE.Vector3(0, TABLE_H + 0.14, 0);

  constructor(
    container: HTMLElement,
    payload: ReplayPayload,
    onTick: (hud: ReplayTickHud) => void,
    clipRange?: { startMs: number; endMs: number }
  ) {
    this.container = container;
    this.payload = payload;
    this.onTick = onTick;
    this.clipStartMs = clipRange ? Math.max(0, clipRange.startMs) : 0;
    this.clipEndMs = clipRange
      ? Math.min(payload.metadata.durationMs, clipRange.endMs)
      : payload.metadata.durationMs;
    this.currentMs = this.clipStartMs;

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 40);
    this.camera.position.copy(this.getTargetCamPos());
    this.camera.lookAt(this._camLook);

    this.scene.add(new THREE.HemisphereLight(0x9bd7ff, 0x0b1630, 1.1));
    const spot = new THREE.DirectionalLight(0xffffff, 2.0);
    spot.position.set(1.6, 4.2, 2.2);
    this.scene.add(spot);

    const rimCyan = new THREE.PointLight(0x35e0ff, 5, 10);
    rimCyan.position.set(-2.3, 2.1, -1.6);
    this.scene.add(rimCyan);

    const rimGold = new THREE.PointLight(0xffd257, 4.5, 10);
    rimGold.position.set(2.3, 2.1, 1.6);
    this.scene.add(rimGold);

    this.buildTable();

    this.ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.024, 18, 18),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xffd257,
        emissiveIntensity: 0.4,
        roughness: 0.22,
      })
    );
    this.scene.add(this.ballMesh);

    this.bounceRing = new THREE.Mesh(
      new THREE.RingGeometry(0.02, 0.06, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffd257,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      })
    );
    this.bounceRing.rotation.x = -Math.PI / 2;
    this.bounceRing.visible = false;
    this.scene.add(this.bounceRing);

    const trailLen = 20;
    this.trailPositions = new Float32Array(trailLen * 3);
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute("position", new THREE.BufferAttribute(this.trailPositions, 3));
    this.trailLine = new THREE.Line(
      trailGeo,
      new THREE.LineBasicMaterial({ color: 0x35e0ff, transparent: true, opacity: 0.7 })
    );
    this.scene.add(this.trailLine);

    this.scene.add(this.paddleA, this.paddleB);
    this.loadPaddles();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.applyFrame(this.currentMs, true);
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private buildTable(): void {
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(TABLE_W, 0.05, TABLE_L),
      new THREE.MeshStandardMaterial({ color: 0x0e3b70, roughness: 0.4, metalness: 0.12 })
    );
    top.position.y = TABLE_H - 0.025;
    this.scene.add(top);

    const frame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(TABLE_W, 0.006, TABLE_L)),
      new THREE.LineBasicMaterial({ color: 0xffffff })
    );
    frame.position.y = TABLE_H + 0.003;
    this.scene.add(frame);

    const net = new THREE.Mesh(
      new THREE.PlaneGeometry(TABLE_W + 0.24, 0.1525),
      new THREE.MeshBasicMaterial({
        color: 0x8fd3e8,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
      })
    );
    net.position.set(0, TABLE_H + 0.076, 0);
    this.scene.add(net);

    const grid = new THREE.GridHelper(10, 20, 0x1e4b8f, 0x0c1c38);
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.32;
    this.scene.add(grid);
  }

  private loadPaddles(): void {
    const makeFallback = (hex: number) => {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.085, 0.015, 22),
        new THREE.MeshStandardMaterial({ color: hex, roughness: 0.38 })
      );
      m.rotation.x = Math.PI / 2;
      return m;
    };
    const fbA = makeFallback(0xff5b6e);
    const fbB = makeFallback(0x35e0ff);
    this.paddleA.add(fbA);
    this.paddleB.add(fbB);

    const loader = new GLTFLoader();
    loader
      .loadAsync("/assets/models/pala_pro.glb")
      .then((gltf) => {
        if (this.disposed) return;
        const cloneTint = (hex: number) => {
          const c = gltf.scene.clone(true);
          c.scale.setScalar(0.026);
          c.traverse((o) => {
            if ((o as THREE.Mesh).isMesh) {
              const mesh = o as THREE.Mesh;
              const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
              if (/goma/i.test(mesh.name)) mat.color.setHex(hex);
              mesh.material = mat;
            }
          });
          return c;
        };
        this.paddleA.remove(fbA);
        this.paddleB.remove(fbB);
        this.paddleA.add(cloneTint(0xff5b6e));
        this.paddleB.add(cloneTint(0x35e0ff));
      })
      .catch(() => {});
  }

  private getTargetCamPos(): THREE.Vector3 {
    if (this.cameraMode === "top") return this._camPos.set(0, 3.35, 1.45);
    if (this.cameraMode === "court") return this._camPos.set(0, 1.50, 2.75);
    return this._camPos.set(2.2, 1.88, 2.38);
  }

  private applyFrame(tMs: number, resetTrail = false): SampledReplayState {
    const s = sampleReplayAtTime(this.payload.frames, this.payload.events, tMs);
    this.ballMesh.position.set(s.ball[0], s.ball[1], s.ball[2]);
    this.paddleA.position.set(s.paddleA[0], s.paddleA[1], s.paddleA[2]);
    this.paddleB.position.set(s.paddleB[0], s.paddleB[1], s.paddleB[2]);

    if (resetTrail) {
      for (let i = 0; i < this.trailPositions.length; i += 3) {
        this.trailPositions[i] = s.ball[0];
        this.trailPositions[i + 1] = s.ball[1];
        this.trailPositions[i + 2] = s.ball[2];
      }
    } else {
      for (let i = this.trailPositions.length - 1; i >= 3; i--) {
        this.trailPositions[i] = this.trailPositions[i - 3];
      }
      this.trailPositions[0] = s.ball[0];
      this.trailPositions[1] = s.ball[1];
      this.trailPositions[2] = s.ball[2];
    }
    this.trailLine.geometry.attributes.position.needsUpdate = true;

    if (s.recentBounce) {
      const k = 1 - s.recentBounce.ageMs / 360;
      this.bounceRing.visible = true;
      this.bounceRing.position.set(s.recentBounce.pos[0], TABLE_H + 0.008, s.recentBounce.pos[2]);
      this.bounceRing.scale.setScalar(0.8 + (1 - k) * 1.4);
      (this.bounceRing.material as THREE.MeshBasicMaterial).opacity = k * 0.85;
    } else {
      this.bounceRing.visible = false;
    }
    return s;
  }

  public setPlaying(playing: boolean): void {
    this.playing = playing;
    if (playing) this.lastTime = performance.now();
  }

  public seek(tMs: number): void {
    this.currentMs = Math.max(this.clipStartMs, Math.min(this.clipEndMs, tMs));
    const s = this.applyFrame(this.currentMs, true);
    this.emitHud(s);
  }

  public setSpeed(speed: number): void {
    this.speed = speed;
  }

  public setCameraMode(mode: ReplayCameraMode): void {
    this.cameraMode = mode;
  }

  private emitHud(s: SampledReplayState): void {
    this.onTick({
      ...s,
      playing: this.playing,
      speed: this.speed,
      clipStartMs: this.clipStartMs,
      clipEndMs: this.clipEndMs,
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
    if (document.hidden) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    this.camera.position.lerp(this.getTargetCamPos(), 1 - Math.exp(-dt * 5.5));
    this.camera.lookAt(this._camLook);

    if (this.playing) {
      this.currentMs += dt * 1000 * this.speed;
      if (this.currentMs >= this.clipEndMs) {
        this.currentMs = this.clipStartMs;
        this.applyFrame(this.currentMs, true);
      }
    }

    const s = this.applyFrame(this.currentMs, false);
    this.hudAccum += dt;
    if (this.hudAccum >= 0.08) {
      this.hudAccum = 0;
      this.emitHud(s);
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
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => mat?.dispose());
      }
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
