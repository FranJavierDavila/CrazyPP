import * as THREE from "three";
import { HUB_PANELS, type HubSectionId } from "@/config/panels";
import { unprojectScreenToPlaneZ } from "./ikMath";
import {
  MaquinaRig,
  type AnnouncementPhase,
  type MaquinaState,
} from "./MaquinaRig";

export interface ScreenAnchor {
  x: number; // [0..1] relativo al ancho del canvas
  y: number; // [0..1] relativo al alto del canvas
}

export interface PortalSceneCallbacks {
  onLoaded?: () => void;
  onError?: (err: Error) => void;
  onStateChange?: (state: MaquinaState) => void;
}

export function supportsWebGL(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

export class PortalScene {
  private readonly container: HTMLElement;
  private readonly callbacks: PortalSceneCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly maquina = new MaquinaRig();

  private readonly anchorVectors = new Map<HubSectionId, THREE.Vector3>();
  private readonly anchorBeacons = new Map<HubSectionId, THREE.Mesh>();
  private readonly screenAnchors = new Map<HubSectionId, ScreenAnchor>();
  private readonly pedestalGroup = new THREE.Group();
  private readonly holoTimeUniform = { value: 0 };
  private readonly holoSurgeUniform = { value: 0 };
  private announcementPhase: AnnouncementPhase = "none";
  private readonly holoMotes: THREE.Points;
  private readonly holoMotePositions: Float32Array;
  private readonly holoMoteSpeeds: Float32Array;
  private readonly beamLine: THREE.Line;
  private readonly beamPositions: Float32Array;
  private readonly particles: THREE.Points;

  // Estética real CrazyPP: logo gigante detrás de Máquina + fondo atmosférico del Hall
  private readonly logoGroup = new THREE.Group();
  private logoMesh: THREE.Mesh | null = null;
  private logoHaloMesh: THREE.Mesh | null = null;
  private hallBackdropMesh: THREE.Mesh | null = null;
  private readonly loadedTextures: THREE.Texture[] = [];

  private rafId: number | null = null;
  private lastTime = 0;
  private elapsed = 0;
  private paused = false;
  private disposed = false;
  private isMobile = false;
  private hoveredId: HubSectionId | null = null;
  private lastReportedState: MaquinaState = "juggle";
  private resizeObserver: ResizeObserver | null = null;

  private readonly _vHandTip = new THREE.Vector3();
  private readonly _vCursorW = new THREE.Vector3();
  private readonly _camTargetPos = new THREE.Vector3(0, 1.24, 3.48);
  private readonly _camLookAt = new THREE.Vector3(0, 1.15, 0);

  constructor(container: HTMLElement, callbacks: PortalSceneCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.isMobile = width < 860;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.5 : 2));
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(this.isMobile ? 42 : 36, width / height, 0.1, 40);
    this.updateCameraTargets();
    this.camera.position.copy(this._camTargetPos);
    this.camera.lookAt(this._camLookAt);

    // Iluminación deportiva futurista
    const hemi = new THREE.HemisphereLight(0x9bd7ff, 0x0b1630, 1.18);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.25);
    keyLight.position.set(2.2, 3.4, 3.2);
    this.scene.add(keyLight);

    const rimCyan = new THREE.PointLight(0x35e0ff, 6.8, 9, 1.6);
    rimCyan.position.set(-2.3, 1.9, -1.2);
    this.scene.add(rimCyan);

    const rimGold = new THREE.PointLight(0xffd257, 5.6, 9, 1.6);
    rimGold.position.set(2.3, 1.6, -1.0);
    this.scene.add(rimGold);

    // Estética del juego: Logo gigante de CrazyPP detrás de Máquina + atmósfera del Hall
    this.scene.add(this.logoGroup);
    this.loadBrandingBackdrop();

    // Proyector holográfico volumétrico premium (GLSL: barrido láser perimetral + scanlines + micro-glitch)
    const emitterBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.60, 0.72, 0.045, 48),
      new THREE.MeshStandardMaterial({
        color: 0x0b162c,
        metalness: 0.78,
        roughness: 0.28,
        emissive: 0x0a2548,
        emissiveIntensity: 0.35,
      })
    );
    emitterBase.position.y = 0.475;
    this.pedestalGroup.add(emitterBase);

    // Anillo HUD segmentado giratorio en la base (shader procedural limpio)
    const hudRingGeo = new THREE.RingGeometry(0.32, 0.72, 64);
    const hudRingMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: this.holoTimeUniform,
        uSurge: this.holoSurgeUniform,
      },
      vertexShader: `
        varying vec2 vLocal;
        void main() {
          vLocal = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uSurge;
        varying vec2 vLocal;
        void main() {
          float r = length(vLocal);
          float ang = atan(vLocal.y, vLocal.x);
          float outerBand = smoothstep(0.65, 0.675, r) * (1.0 - smoothstep(0.695, 0.718, r));
          float midBand = smoothstep(0.51, 0.525, r) * (1.0 - smoothstep(0.54, 0.555, r));
          float innerBand = smoothstep(0.36, 0.375, r) * (1.0 - smoothstep(0.39, 0.405, r));

          // Segmentos rotativos de telemetría
          float speedBoost = 1.0 + uSurge * 1.9;
          float segOuter = step(0.18, fract((ang + uTime * 0.45 * speedBoost) / 0.523598));
          float segMid = step(0.35, fract((-ang + uTime * 0.85 * speedBoost) / 1.047197));
          float pulse = 0.72 + 0.28 * sin(uTime * 3.0 - r * 14.0) + uSurge * 0.35;

          // Haz láser rotativo en el disco base
          float sweep = mod(ang - uTime * (2.35 + uSurge * 3.2), 6.2831853);
          float laserHead = exp(-sweep * 9.0) * smoothstep(0.33, 0.69, r);

          vec3 colCyan = vec3(0.20, 0.88, 1.0);
          vec3 colGold = vec3(1.0, 0.82, 0.34);
          vec3 rgb = colCyan * (outerBand * segOuter * 0.9 + innerBand * 0.75 + laserHead * (1.1 + uSurge * 0.8))
                   + colGold * (midBand * segMid * (0.85 + uSurge * 0.55));
          float alpha = clamp((outerBand * segOuter * 0.8 + midBand * segMid * 0.7 + innerBand * 0.6 + laserHead * 0.75) * pulse, 0.0, 0.98);
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(rgb, alpha);
        }
      `,
    });
    const hudRing = new THREE.Mesh(hudRingGeo, hudRingMat);
    hudRing.rotation.x = -Math.PI / 2;
    hudRing.position.y = 0.502;
    this.pedestalGroup.add(hudRing);

    // Cono holográfico volumétrico con barrido láser perimetral, scanlines y micro-glitch
    const coneGeo = new THREE.CylinderGeometry(0.47, 0.67, 0.56, 64, 1, true);
    const coneMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: this.holoTimeUniform,
        uSurge: this.holoSurgeUniform,
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vLocalPos;
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vLocalPos = position;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uSurge;
        varying vec2 vUv;
        varying vec3 vLocalPos;
        varying vec3 vNormalW;
        varying vec3 vViewDir;

        float hash11(float p) {
          return fract(sin(p * 127.1) * 43758.5453);
        }

        void main() {
          // Puerta de micro-glitch orgánico (se intensifica durante desintegración/rematerialización)
          float gWave = sin(uTime * 1.75) * sin(uTime * 0.68 + 1.1);
          float glitchGate = max(smoothstep(0.84, 0.96, gWave), smoothstep(0.55, 0.95, uSurge) * 0.9);
          float bandIdx = floor(vUv.y * 22.0 + floor(uTime * (18.0 + uSurge * 12.0)));
          float bandRand = hash11(bandIdx);
          float glitchShift = glitchGate * (bandRand - 0.5) * (0.55 + uSurge * 0.45);

          float ang = atan(vLocalPos.z, vLocalPos.x) + glitchShift;
          // Barrido láser principal cian recorriendo el perímetro 360°
          float sweep1 = mod(ang - uTime * (2.35 + uSurge * 3.4), 6.2831853);
          float laserCore = exp(-sweep1 * 18.0);
          float laserTrail = exp(-sweep1 * 2.6) * (0.55 + uSurge * 0.45);

          // Segundo pulso láser dorado más lento en sentido inverso
          float sweep2 = mod(-ang - uTime * (1.15 + uSurge * 1.8), 6.2831853);
          float goldPulse = exp(-sweep2 * 10.0) * (0.42 + uSurge * 0.45);

          // Scanlines ascendentes finas + líneas verticales de proyección
          float scan = 0.62 + 0.38 * sin(vUv.y * 105.0 - uTime * (6.5 + uSurge * 9.0));
          float glitchFlash = glitchGate * step(0.80, bandRand) * (0.75 + uSurge * 0.45);

          // Atenuación vertical exponencial + fresnel suave en bordes
          float vFade = pow(max(0.0, 1.0 - vUv.y), max(0.85, 1.65 - uSurge * 0.55)) * smoothstep(0.0, 0.08, vUv.y);
          float fresnel = pow(1.0 - abs(dot(normalize(vNormalW), normalize(vViewDir))), 1.4);
          float baseGlow = (0.14 + uSurge * 0.22 + 0.24 * fresnel) * scan;

          vec3 colCyan = vec3(0.18, 0.88, 1.0);
          vec3 colHot = vec3(0.85, 0.98, 1.0);
          vec3 colGold = vec3(1.0, 0.82, 0.34);

          vec3 rgb = colCyan * (baseGlow + laserTrail + glitchFlash)
                   + colHot * (laserCore * (1.35 + uSurge * 0.55))
                   + colGold * goldPulse;

          float alpha = clamp((baseGlow + laserCore * 0.95 + laserTrail * 0.65 + goldPulse * 0.55 + glitchFlash) * vFade, 0.0, 0.95);
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(rgb, alpha);
        }
      `,
    });
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.y = 0.78;
    this.pedestalGroup.add(cone);

    // Motas de datos holográficas ascendiendo dentro del haz
    const moteCount = 46;
    this.holoMotePositions = new Float32Array(moteCount * 3);
    this.holoMoteSpeeds = new Float32Array(moteCount);
    for (let i = 0; i < moteCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.22 + Math.random() * 0.38;
      this.holoMotePositions[i * 3] = Math.cos(a) * r;
      this.holoMotePositions[i * 3 + 1] = 0.52 + Math.random() * 0.56;
      this.holoMotePositions[i * 3 + 2] = Math.sin(a) * r;
      this.holoMoteSpeeds[i] = 0.16 + Math.random() * 0.24;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute("position", new THREE.BufferAttribute(this.holoMotePositions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0x5ce8ff,
      size: 0.022,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.holoMotes = new THREE.Points(moteGeo, moteMat);
    this.pedestalGroup.add(this.holoMotes);

    // Rejilla de suelo arena
    const grid = new THREE.GridHelper(12, 24, 0x265499, 0x0f2447);
    grid.position.y = 0.0;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.34;
    this.scene.add(grid);

    this.scene.add(this.pedestalGroup);
    this.scene.add(this.maquina.root);

    // Anclas y balizas 3D para los 6 paneles en arco
    const beaconGeo = new THREE.SphereGeometry(0.032, 16, 16);
    for (const panel of HUB_PANELS) {
      const vec = new THREE.Vector3(...panel.anchorDesktop);
      this.anchorVectors.set(panel.id, vec);
      const beaconMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(panel.accentHex),
        transparent: true,
        opacity: 0.55,
      });
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.copy(vec);
      this.scene.add(beacon);
      this.anchorBeacons.set(panel.id, beacon);
    }

    // Haz holográfico desde la mano señaladora hasta el ancla activa
    this.beamPositions = new Float32Array(6);
    const beamGeo = new THREE.BufferGeometry();
    beamGeo.setAttribute("position", new THREE.BufferAttribute(this.beamPositions, 3));
    const beamMat = new THREE.LineBasicMaterial({
      color: 0xffd257,
      transparent: true,
      opacity: 0.55,
    });
    this.beamLine = new THREE.Line(beamGeo, beamMat);
    this.beamLine.visible = false;
    this.scene.add(this.beamLine);

    // Partículas ambientales sutiles
    const pCount = 72;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 6.5;
      pPos[i * 3 + 1] = 0.35 + Math.random() * 2.4;
      pPos[i * 3 + 2] = -2.2 + Math.random() * 3.4;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0x7fd6ff,
      size: 0.028,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.particles = new THREE.Points(pGeo, pMat);
    this.scene.add(this.particles);

    // Eventos de redimensionado, visibilidad y seguimiento continuo del cursor
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    document.addEventListener("visibilitychange", this.handleVisibility);
    window.addEventListener("pointermove", this.handlePointerMove, { passive: true });
    document.addEventListener("pointerleave", this.handlePointerLeave);

    // Cargar Máquina + pala de forma asíncrona
    this.maquina
      .load()
      .then(() => {
        if (!this.disposed) {
          this.callbacks.onLoaded?.();
        }
      })
      .catch((err) => {
        if (!this.disposed) {
          this.callbacks.onError?.(err instanceof Error ? err : new Error(String(err)));
        }
      });

    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private loadBrandingBackdrop(): void {
    const texLoader = new THREE.TextureLoader();

    // 1. Logo gigante oficial de CrazyPP detrás de Máquina
    texLoader.load(
      "/assets/brand/logo_main.png",
      (tex) => {
        if (this.disposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        this.loadedTextures.push(tex);

        const img = tex.image as { width?: number; height?: number } | undefined;
        const aspect = img && img.width && img.height ? img.width / img.height : 2.1;
        const widthM = 2.45;
        const heightM = widthM / aspect;

        // Halo luminoso suave detrás del logo
        const haloGeo = new THREE.PlaneGeometry(widthM * 1.18, heightM * 1.25);
        const haloMat = new THREE.MeshBasicMaterial({
          color: 0x1b4e9b,
          transparent: true,
          opacity: 0.18,
          depthWrite: false,
        });
        this.logoHaloMesh = new THREE.Mesh(haloGeo, haloMat);
        this.logoHaloMesh.position.set(0, 0, -0.08);
        this.logoGroup.add(this.logoHaloMesh);

        const logoGeo = new THREE.PlaneGeometry(widthM, heightM);
        const logoMat = new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          opacity: 0.92,
          depthWrite: false,
        });
        this.logoMesh = new THREE.Mesh(logoGeo, logoMat);
        this.logoGroup.add(this.logoMesh);
        this.positionLogoForViewport();
      },
      undefined,
      () => {
        // Sin fallo fatal si no existe la textura
      }
    );

    // 2. Fondo atmosférico sutil del Hall real de CrazyPP
    texLoader.load(
      "/assets/brand/hall_backdrop.jpg",
      (tex) => {
        if (this.disposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        this.loadedTextures.push(tex);

        const bgGeo = new THREE.PlaneGeometry(11.5, 6.2);
        const bgMat = new THREE.MeshBasicMaterial({
          map: tex,
          color: 0x2a4f8a,
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
        });
        this.hallBackdropMesh = new THREE.Mesh(bgGeo, bgMat);
        this.hallBackdropMesh.position.set(0, 1.55, -3.6);
        this.scene.add(this.hallBackdropMesh);
      },
      undefined,
      () => {}
    );
  }

  private positionLogoForViewport(): void {
    if (this.isMobile) {
      this.logoGroup.position.set(0, 1.72, -1.55);
      this.logoGroup.scale.setScalar(0.76);
    } else {
      this.logoGroup.position.set(0, 1.66, -1.45);
      this.logoGroup.scale.setScalar(1.0);
    }
  }

  private updateCameraTargets(): void {
    if (this.isMobile) {
      this._camTargetPos.set(0, 1.32, 2.75);
      this._camLookAt.set(0, 1.22, 0);
    } else {
      this._camTargetPos.set(0, 1.24, 3.48);
      this._camLookAt.set(0, 1.15, 0);
    }
    this.positionLogoForViewport();
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.isMobile = width < 860;
    this.camera.fov = this.isMobile ? 42 : 36;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.updateCameraTargets();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.5 : 2));
    this.renderer.setSize(width, height);
  }

  private readonly handleVisibility = (): void => {
    if (document.hidden) {
      this.lastTime = performance.now();
    }
  };

  private readonly handlePointerMove = (e: PointerEvent): void => {
    if (this.disposed || this.paused) return;
    const rect = this.container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;

    // Convertir cursor a punto 3D virtual frente a Máquina
    const clampedX = THREE.MathUtils.clamp(nx, -1.2, 1.2);
    const clampedY = THREE.MathUtils.clamp(ny, -1.2, 1.2);
    this._vCursorW.set(clampedX * 1.45, 1.32 - clampedY * 0.58, 1.65);
    this.maquina.setCursorWorld(this._vCursorW);
  };

  private readonly handlePointerLeave = (): void => {
    this.maquina.setCursorWorld(null);
  };

  public setPanelScreenAnchors(
    anchors: Partial<Record<HubSectionId, ScreenAnchor>>
  ): void {
    this.screenAnchors.clear();
    for (const [id, pt] of Object.entries(anchors)) {
      if (!pt) continue;
      this.screenAnchors.set(id as HubSectionId, { x: pt.x, y: pt.y });
    }
    this.syncWorldAnchorsFromScreen();
  }

  private syncWorldAnchorsFromScreen(): void {
    if (this.isMobile || this.screenAnchors.size === 0) return;
    this.camera.updateMatrixWorld(true);

    for (const panel of HUB_PANELS) {
      const scr = this.screenAnchors.get(panel.id);
      const worldVec = this.anchorVectors.get(panel.id);
      if (!scr || !worldVec) continue;

      if (unprojectScreenToPlaneZ(scr.x, scr.y, this.camera, 0.36, worldVec)) {
        const beacon = this.anchorBeacons.get(panel.id);
        if (beacon) {
          beacon.position.copy(worldVec);
        }
      }
    }

    if (this.hoveredId) {
      const activeVec = this.anchorVectors.get(this.hoveredId);
      if (activeVec) {
        this.maquina.setTarget(activeVec);
      }
    }
  }

  public setHoveredPanel(id: HubSectionId | null): void {
    this.hoveredId = id;
    if (!id) {
      this.maquina.setTarget(null);
      return;
    }
    this.syncWorldAnchorsFromScreen();
    const anchor = this.anchorVectors.get(id);
    if (anchor) {
      this.maquina.setTarget(anchor);
    }
  }

  public confirmPanel(id: HubSectionId): void {
    this.setHoveredPanel(id);
    this.maquina.triggerConfirm();
  }

  public setAnnouncementPhase(phase: AnnouncementPhase): void {
    this.announcementPhase = phase;
    this.maquina.setAnnouncementPhase(phase);
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (!paused) {
      this.lastTime = performance.now();
    }
  }

  private readonly loop = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);
    if (this.paused || document.hidden) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    this.maquina.update(dt);
    if (this.maquina.state !== this.lastReportedState) {
      this.lastReportedState = this.maquina.state;
      this.callbacks.onStateChange?.(this.maquina.state);
    }

    // Animar proyector holográfico, sobrecarga de anuncio, motas ascendentes y logo
    this.holoTimeUniform.value = this.elapsed;
    const targetSurge =
      this.announcementPhase === "disintegrating" ||
      this.announcementPhase === "rematerializing"
        ? 1.0
        : this.announcementPhase === "hidden"
          ? 0.48
          : this.announcementPhase === "pointing"
            ? 0.32
            : 0.0;
    this.holoSurgeUniform.value = THREE.MathUtils.lerp(
      this.holoSurgeUniform.value,
      targetSurge,
      1 - Math.exp(-dt * 6.5)
    );
    const surge = this.holoSurgeUniform.value;
    const moteCeiling = 1.08 + surge * 0.72;
    const moteSpeedMult = 1 + surge * 2.8;
    for (let i = 0; i < this.holoMoteSpeeds.length; i++) {
      let y = this.holoMotePositions[i * 3 + 1] + this.holoMoteSpeeds[i] * moteSpeedMult * dt;
      if (y > moteCeiling) {
        y = 0.51;
      }
      this.holoMotePositions[i * 3 + 1] = y;
    }
    this.holoMotes.geometry.attributes.position.needsUpdate = true;
    this.particles.rotation.y += dt * 0.04;
    if (this.logoMesh) {
      this.logoMesh.position.y = Math.sin(this.elapsed * 1.15) * 0.032;
    }

    // Cámara suave con ligera inclinación hacia el panel enfocado
    let camBiasX = 0;
    let camBiasY = 0;
    if (this.hoveredId && !this.isMobile) {
      const target = this.anchorVectors.get(this.hoveredId);
      if (target) {
        camBiasX = target.x * 0.07;
        camBiasY = (target.y - 1.15) * 0.06;
      }
    }
    const camAlpha = 1 - Math.exp(-dt * 4.5);
    this.camera.position.x = THREE.MathUtils.lerp(
      this.camera.position.x,
      this._camTargetPos.x + camBiasX,
      camAlpha
    );
    this.camera.position.y = THREE.MathUtils.lerp(
      this.camera.position.y,
      this._camTargetPos.y + camBiasY,
      camAlpha
    );
    this.camera.position.z = THREE.MathUtils.lerp(
      this.camera.position.z,
      this._camTargetPos.z,
      camAlpha
    );
    this.camera.lookAt(this._camLookAt);
    this.camera.updateMatrixWorld(true);

    // Sincronizar cada frame las anclas 3D exactas desde los bordes reales de los paneles DOM
    this.syncWorldAnchorsFromScreen();

    // Balizas 3D y haz holográfico desde mano señaladora
    for (const [id, mesh] of this.anchorBeacons) {
      const isHover = id === this.hoveredId;
      const targetScale = isHover ? 1.85 : 0.85;
      mesh.scale.setScalar(THREE.MathUtils.lerp(mesh.scale.x, targetScale, dt * 10));
      mesh.visible = !this.isMobile && this.screenAnchors.has(id);
    }

    if (this.announcementPhase === "pointing" && this.maquina.isLoaded()) {
      // Pulso holográfico desde el índice de Máquina hacia el frontal del espectador
      this.maquina.getHandTipWorld(this._vHandTip);
      this.beamPositions[0] = this._vHandTip.x;
      this.beamPositions[1] = this._vHandTip.y;
      this.beamPositions[2] = this._vHandTip.z;
      this.beamPositions[3] = 0;
      this.beamPositions[4] = 1.22;
      this.beamPositions[5] = 1.38;
      this.beamLine.geometry.attributes.position.needsUpdate = true;
      (this.beamLine.material as THREE.LineBasicMaterial).color.setHex(0x35e0ff);
      this.beamLine.visible = true;
    } else if (
      this.announcementPhase === "none" &&
      this.hoveredId &&
      !this.isMobile &&
      this.maquina.isLoaded()
    ) {
      const target = this.anchorVectors.get(this.hoveredId);
      if (target) {
        this.maquina.getHandTipWorld(this._vHandTip);
        this.beamPositions[0] = this._vHandTip.x;
        this.beamPositions[1] = this._vHandTip.y;
        this.beamPositions[2] = this._vHandTip.z;
        this.beamPositions[3] = target.x;
        this.beamPositions[4] = target.y;
        this.beamPositions[5] = target.z;
        this.beamLine.geometry.attributes.position.needsUpdate = true;
        (this.beamLine.material as THREE.LineBasicMaterial).color.setHex(0xffd257);
        this.beamLine.visible = true;
      }
    } else {
      this.beamLine.visible = false;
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
    document.removeEventListener("visibilitychange", this.handleVisibility);
    window.removeEventListener("pointermove", this.handlePointerMove);
    document.removeEventListener("pointerleave", this.handlePointerLeave);
    this.maquina.dispose();

    for (const tex of this.loadedTextures) {
      tex.dispose();
    }
    this.loadedTextures.length = 0;

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Line).isLine || (obj as THREE.Points).isPoints) {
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
