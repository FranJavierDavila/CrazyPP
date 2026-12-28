import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  CLUB_HALL_THEME_LOOKUP,
  CLUB_MAX_MEMBERS,
  getClubLanguageLabel,
  resolveClubDivision,
  resolveClubInsigniaId,
  type ClubNewsItem,
  type ClubRecord,
} from "@/lib/club-types";

export type ClubCameraView = "overview" | "table" | "wall";

export interface ClubRoomData {
  club: ClubRecord;
  memberCount: number;
  onlineCount: number;
  news: ClubNewsItem[];
}

function makeCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class ClubRoomScene {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly textures: THREE.Texture[] = [];

  private tableTopMat!: THREE.MeshStandardMaterial;
  private accentStripMat!: THREE.MeshBasicMaterial;
  private rimLightLeft!: THREE.PointLight;
  private rimLightRight!: THREE.PointLight;
  private bannerMat!: THREE.MeshBasicMaterial;
  private newsMat!: THREE.MeshBasicMaterial;
  private activityMat!: THREE.MeshBasicMaterial;
  private bannerLoadGen = 0;

  private view: ClubCameraView = "overview";
  private orbitYaw = 0;
  private targetOrbitYaw = 0;
  private dragging = false;
  private dragStartX = 0;
  private dragStartYaw = 0;

  private rafId: number | null = null;
  private lastTime = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;

  private readonly _camPos = new THREE.Vector3(0, 1.85, 3.6);
  private readonly _camLook = new THREE.Vector3(0, 1.05, -0.4);

  constructor(container: HTMLElement, initialData: ClubRoomData) {
    this.container = container;
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.1, 40);
    this.camera.position.copy(this._camPos);
    this.camera.lookAt(this._camLook);

    this.buildRoom(initialData);
    this.updateData(initialData);

    const dom = this.renderer.domElement;
    dom.style.cursor = "grab";
    dom.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private buildRoom(data: ClubRoomData): void {
    const theme =
      CLUB_HALL_THEME_LOOKUP[data.club.hallTheme] ??
      CLUB_HALL_THEME_LOOKUP.club_classic;
    this.scene.background = new THREE.Color(theme.bgHex);
    this.scene.fog = new THREE.FogExp2(theme.bgHex, 0.085);

    this.scene.add(new THREE.HemisphereLight(0xbbe4ff, 0x0a1324, 1.0));
    const key = new THREE.DirectionalLight(0xffffff, 1.8);
    key.position.set(2, 4.5, 2.5);
    this.scene.add(key);

    this.rimLightLeft = new THREE.PointLight(
      new THREE.Color(data.club.primaryColor),
      7,
      11
    );
    this.rimLightLeft.position.set(-2.6, 2.2, -1.2);
    this.scene.add(this.rimLightLeft);

    this.rimLightRight = new THREE.PointLight(
      new THREE.Color(data.club.accentColor),
      6.5,
      11
    );
    this.rimLightRight.position.set(2.6, 2.2, -1.2);
    this.scene.add(this.rimLightRight);

    // Suelo y rejilla deportiva del club
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      new THREE.MeshStandardMaterial({
        color: theme.floorHex,
        roughness: 0.65,
        metalness: 0.2,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    const grid = new THREE.GridHelper(12, 24, 0x2c65b8, 0x102242);
    grid.position.y = 0.005;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.35;
    this.scene.add(grid);

    // Muro trasero estilizado + tira LED del club
    const backWall = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 4.2),
      new THREE.MeshStandardMaterial({
        color: 0x081122,
        roughness: 0.75,
        metalness: 0.15,
      })
    );
    backWall.position.set(0, 2.1, -2.8);
    this.scene.add(backWall);

    this.accentStripMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(data.club.accentColor),
    });
    const ledTop = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.04, 0.04), this.accentStripMat);
    ledTop.position.set(0, 3.05, -2.74);
    this.scene.add(ledTop);

    // Cartel principal del club (CanvasTexture)
    this.bannerMat = new THREE.MeshBasicMaterial({ transparent: true });
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.15), this.bannerMat);
    banner.position.set(0, 2.25, -2.72);
    this.scene.add(banner);

    // Pantalla izquierda: Noticias y Retos
    this.newsMat = new THREE.MeshBasicMaterial({ transparent: true });
    const newsScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.1), this.newsMat);
    newsScreen.position.set(-2.55, 1.78, -2.15);
    newsScreen.rotation.y = 0.42;
    this.scene.add(newsScreen);

    // Pantalla derecha: Presencia y Actividad
    this.activityMat = new THREE.MeshBasicMaterial({ transparent: true });
    const actScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.1), this.activityMat);
    actScreen.position.set(2.55, 1.78, -2.15);
    actScreen.rotation.y = -0.42;
    this.scene.add(actScreen);

    // Mesa de ping pong ITTF 3D personalizada con los colores del club
    const tableW = 1.525;
    const tableL = 2.74;
    const tableH = 0.76;

    this.tableTopMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(data.club.primaryColor),
      roughness: 0.38,
      metalness: 0.14,
    });
    const tableTop = new THREE.Mesh(
      new THREE.BoxGeometry(tableW, 0.055, tableL),
      this.tableTopMat
    );
    tableTop.position.set(0, tableH - 0.027, 0);
    this.scene.add(tableTop);

    const border = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(tableW, 0.008, tableL)),
      new THREE.LineBasicMaterial({ color: 0xffffff })
    );
    border.position.set(0, tableH + 0.004, 0);
    this.scene.add(border);

    const net = new THREE.Mesh(
      new THREE.PlaneGeometry(tableW + 0.2, 0.15),
      new THREE.MeshBasicMaterial({
        color: 0x9bd7ff,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
      })
    );
    net.position.set(0, tableH + 0.075, 0);
    this.scene.add(net);

    const legMat = new THREE.MeshStandardMaterial({
      color: 0x0b1528,
      metalness: 0.5,
      roughness: 0.4,
    });
    const legGeo = new THREE.BoxGeometry(0.07, tableH - 0.055, 0.07);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(legGeo, legMat);
        leg.position.set(sx * 0.62, (tableH - 0.055) / 2, sz * 1.0);
        this.scene.add(leg);
      }
    }

    // Cargar palas reales decorativas sobre la mesa
    const loader = new GLTFLoader();
    loader
      .loadAsync("/assets/models/pala_pro.glb")
      .then((gltf) => {
        if (this.disposed) return;
        for (const side of [-1, 1]) {
          const p = gltf.scene.clone(true);
          p.scale.setScalar(0.025);
          p.position.set(side * 0.38, tableH + 0.03, side * 1.05);
          p.rotation.set(Math.PI / 2, 0, side * 0.45);
          this.scene.add(p);
        }
      })
      .catch(() => {});
  }

  public updateData(data: ClubRoomData): void {
    const { club, memberCount, onlineCount, news } = data;
    const theme =
      CLUB_HALL_THEME_LOOKUP[club.hallTheme] ?? CLUB_HALL_THEME_LOOKUP.club_classic;
    const division = resolveClubDivision(club.division);
    const insId = resolveClubInsigniaId(club.crestIcon);
    const maxMembers = club.maxMembers || CLUB_MAX_MEMBERS;

    this.scene.background = new THREE.Color(theme.bgHex);
    this.tableTopMat.color.set(club.primaryColor || "#0e3b70");
    this.accentStripMat.color.set(club.accentColor || "#ffd257");
    this.rimLightLeft.color.set(club.primaryColor || "#0e3b70");
    this.rimLightRight.color.set(club.accentColor || "#ffd257");

    // 1. Actualizar cartel principal (con insignia + marco de división compuesto)
    const paintBanner = (
      insImg?: HTMLImageElement | null,
      divImg?: HTMLImageElement | null
    ) => {
      const tex = makeCanvasTexture(1024, 360, (ctx, w, h) => {
        ctx.fillStyle = "rgba(6, 14, 30, 0.92)";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = club.accentColor || "#ffd257";
        ctx.lineWidth = 8;
        ctx.strokeRect(10, 10, w - 20, h - 20);

        const ex = 42;
        const ey = 40;
        const es = 280;
        // Fondo redondeado bajo el marco
        ctx.save();
        ctx.fillStyle = "#0e1c36";
        ctx.beginPath();
        ctx.roundRect(ex + es * 0.055, ey + es * 0.025, es * 0.89, es * 0.88, es * 0.14);
        ctx.fill();
        ctx.restore();

        if (insImg) {
          const iSize = es * 0.8;
          ctx.drawImage(
            insImg,
            ex + (es - iSize) / 2,
            ey + es * 0.05,
            iSize,
            iSize
          );
        } else {
          ctx.fillStyle = "#ffffff";
          ctx.font = "800 54px Outfit, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(club.tag, ex + es / 2, ey + es / 2);
        }
        if (divImg) {
          ctx.drawImage(divImg, ex, ey, es, es);
        }

        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
        ctx.fillStyle = "#ffd257";
        ctx.font = "800 28px Outfit, sans-serif";
        ctx.fillText(`[${club.tag}] · DIVISIÓN ${division}`, 355, 92);

        ctx.fillStyle = "#ffffff";
        ctx.font = "800 58px Outfit, sans-serif";
        ctx.fillText(club.name.slice(0, 22), 355, 162);

        ctx.fillStyle = "#cbd5e1";
        ctx.font = "600 30px Outfit, sans-serif";
        ctx.fillText(`"${club.motto.slice(0, 42)}"`, 355, 228);
      });
      this.replaceTexture(this.bannerMat, tex);
    };

    paintBanner();
    const gen = ++this.bannerLoadGen;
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
      if (this.disposed || gen !== this.bannerLoadGen) return;
      if (insImg || divImg) paintBanner(insImg, divImg);
    });

    // 2. Pantalla de noticias/retos
    const newsTex = makeCanvasTexture(640, 400, (ctx, w, h) => {
      ctx.fillStyle = "rgba(7, 16, 36, 0.92)";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(53, 224, 255, 0.55)";
      ctx.lineWidth = 5;
      ctx.strokeRect(6, 6, w - 12, h - 12);

      ctx.fillStyle = "#35e0ff";
      ctx.font = "800 28px Outfit, sans-serif";
      ctx.fillText("NOTICIAS Y RETOS DEL CLUB", 28, 52);

      if (news.length === 0) {
        ctx.fillStyle = "#93a7bf";
        ctx.font = "500 24px Outfit, sans-serif";
        ctx.fillText("Sin noticias publicadas todavía.", 28, 125);
        ctx.fillText("El Capitán puede anunciar retos aquí.", 28, 165);
      } else {
        news.slice(0, 3).forEach((item, idx) => {
          const y = 108 + idx * 92;
          ctx.fillStyle = club.accentColor || "#ffd257";
          ctx.font = "700 24px Outfit, sans-serif";
          ctx.fillText(`• ${item.title.slice(0, 34)}`, 28, y);
          ctx.fillStyle = "#cbd5e1";
          ctx.font = "400 20px Outfit, sans-serif";
          ctx.fillText(item.body.slice(0, 46), 44, y + 32);
        });
      }
    });
    this.replaceTexture(this.newsMat, newsTex);

    // 3. Pantalla de presencia y reglas del club
    const langLabel = club.language ? getClubLanguageLabel(club.language, "es") : "Cualquier idioma";
    const actTex = makeCanvasTexture(640, 400, (ctx, w, h) => {
      ctx.fillStyle = "rgba(7, 16, 36, 0.92)";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(255, 210, 87, 0.55)";
      ctx.lineWidth = 5;
      ctx.strokeRect(6, 6, w - 12, h - 12);

      ctx.fillStyle = "#ffd257";
      ctx.font = "800 28px Outfit, sans-serif";
      ctx.fillText(`DIVISIÓN ${division} · ACTIVIDAD`, 28, 52);

      ctx.fillStyle = "#ffffff";
      ctx.font = "800 68px Outfit, sans-serif";
      ctx.fillText(`${memberCount}/${maxMembers}`, 44, 155);
      ctx.fillStyle = "#93a7bf";
      ctx.font = "600 22px Outfit, sans-serif";
      ctx.fillText("JUGADORES", 44, 195);

      ctx.fillStyle = "#34d399";
      ctx.font = "800 68px Outfit, sans-serif";
      ctx.fillText(String(onlineCount), 360, 155);
      ctx.fillStyle = "#93a7bf";
      ctx.font = "600 22px Outfit, sans-serif";
      ctx.fillText("EN LÍNEA", 360, 195);

      ctx.fillStyle = "#8fd3e8";
      ctx.font = "600 22px Outfit, sans-serif";
      ctx.fillText(`Idioma: ${langLabel}`, 44, 275);
      ctx.fillText(
        `Nivel mínimo: ${club.minLevel > 0 ? club.minLevel : "Libre"}`,
        44,
        312
      );
      ctx.fillText(`Sala 3D: ${theme.label}`, 44, 349);
    });
    this.replaceTexture(this.activityMat, actTex);
  }

  private replaceTexture(mat: THREE.MeshBasicMaterial, next: THREE.Texture): void {
    const old = mat.map;
    mat.map = next;
    mat.needsUpdate = true;
    this.textures.push(next);
    if (old) old.dispose();
  }

  public setView(view: ClubCameraView): void {
    this.view = view;
    this.targetOrbitYaw = 0;
  }

  private readonly onPointerDown = (e: PointerEvent): void => {
    this.dragging = true;
    this.dragStartX = e.clientX;
    this.dragStartYaw = this.targetOrbitYaw;
    this.renderer.domElement.style.cursor = "grabbing";
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    if (!this.dragging) return;
    const dx = e.clientX - this.dragStartX;
    this.targetOrbitYaw = THREE.MathUtils.clamp(
      this.dragStartYaw - dx * 0.005,
      -0.75,
      0.75
    );
  };

  private readonly onPointerUp = (): void => {
    this.dragging = false;
    this.renderer.domElement.style.cursor = "grab";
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

    this.orbitYaw = THREE.MathUtils.lerp(this.orbitYaw, this.targetOrbitYaw, dt * 6);

    let radius = 3.75;
    let camY = 1.92;
    let lookY = 1.15;
    let lookZ = -0.65;
    if (this.view === "table") {
      radius = 2.65;
      camY = 1.68;
      lookY = 0.82;
      lookZ = 0;
    } else if (this.view === "wall") {
      radius = 2.35;
      camY = 2.02;
      lookY = 2.05;
      lookZ = -2.6;
    }

    this._camPos.set(
      Math.sin(this.orbitYaw) * radius,
      camY,
      Math.cos(this.orbitYaw) * radius
    );
    this._camLook.set(0, lookY, lookZ);

    this.camera.position.lerp(this._camPos, 1 - Math.exp(-dt * 5.5));
    this.camera.lookAt(this._camLook);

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

    for (const t of this.textures) t.dispose();
    this.textures.length = 0;

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Line).isLine) {
        const m = obj as THREE.Mesh;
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
