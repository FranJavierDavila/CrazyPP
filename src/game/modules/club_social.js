/* =====================================================================
 *  CRAZYPP · CLUB2 · SEDE SOCIAL INTERACTIVA «MI CLUB 3D»
 *  ---------------------------------------------------------------------
 *  Modulo compartido (espejo byte a byte en src/game/modules/club_social.js).
 *  Monta public/assets/club/CLUB.glb (optimizado Meshopt + KTX2, 2.71 MB)
 *  en su propia sede social en espacio MUNDO (clubRoot en game.scene) con:
 *   - Dummy_Mesa: mesa oficial de ping pong en el centro (0, 0, tableCenterZ)
 *   - Gradas 2 niveles: 8 anclas de espectador mirando a la mesa
 *   - Zona relax (2 sofas): 4 anclas para sentarse + PantallaRelax multimedia
 *   - LOGO_CLUB / LOGO: emblema dinamico del club (CanvasTexture 512x512)
 *   - Dummy_P001..Dummy_P009: estanteria de palas 3D (2 por defecto)
 *   - Dummy_t001..Dummy_t048: vitrina de logros (1 InstancedMesh, 1 DC)
 *   - Player1..Player10: muro dinamico de miembros (Avatar+Marco+Bandera+Nombre+Nivel)
 *   - Terreno: tablero circular de conquista social (ally/rival bastions API)
 *   - Pantalla_Estrategias: panel de campeonatos sociales de clubes
 *   - Teletransporte parabolico VR + snap-turn +-30° + laser AAA-7E (>= 9997)
 *  Cumple estrictamente Olas 1–3, Quest 2 y AAA-1..7E:
 *   - 0 new GLTFLoader() directos (usa createOptimizedGLTFLoader)
 *   - 0 PointLight / 0 SpotLight dinamicas
 *   - UI interactiva / haces / anillos en renderOrder >= 69 (groupOrder = 0)
 * ===================================================================== */

import * as THREE from 'three';
import { createOptimizedGLTFLoader, prepareBakedArenaScene } from './xr_native.js';

export const CLUB_MAX_MEMBERS = 10;

const CLUB_GLB_URL = 'assets/club/CLUB.glb';
const TELEPORT_STEPS = 24;
const SNAP_ANGLE_RAD = Math.PI / 6; // ±30°
const RELAX_FPS_MS = 90; // <= 11 Hz throttled canvas repaint

const DEFAULT_RACK_PADDLES = [
  {
    id: 'club_clasica',
    name: 'Pala Clásica Club',
    rubberFront: 0xc92a2a,
    rubberBack: 0x1e2228,
    blade: 0xd4a373,
    handle: 0x8d5524,
  },
  {
    id: 'club_carbono',
    name: 'Pala Pro Carbono',
    rubberFront: 0x1c7ed6,
    rubberBack: 0x11151c,
    blade: 0x2b303a,
    handle: 0xe8b45a,
  },
];

// Coordenadas verificadas en CLUB.glb (espacio local del modelo)
const BLEACHER_SEATS = [
  // Nivel 1 (altura banco ~0.44 m)
  { id: 'grada_1_1', label: 'Grada N1-1', pos: [-2.10, 0.46, -4.15], rigY: 0.02, yaw: Math.PI },
  { id: 'grada_1_2', label: 'Grada N1-2', pos: [-0.70, 0.46, -4.15], rigY: 0.02, yaw: Math.PI },
  { id: 'grada_1_3', label: 'Grada N1-3', pos: [ 0.70, 0.46, -4.15], rigY: 0.02, yaw: Math.PI },
  { id: 'grada_1_4', label: 'Grada N1-4', pos: [ 2.10, 0.46, -4.15], rigY: 0.02, yaw: Math.PI },
  // Nivel 2 (altura banco ~0.84 m)
  { id: 'grada_2_1', label: 'Grada N2-1', pos: [-2.10, 0.86, -4.65], rigY: 0.42, yaw: Math.PI },
  { id: 'grada_2_2', label: 'Grada N2-2', pos: [-0.70, 0.86, -4.65], rigY: 0.42, yaw: Math.PI },
  { id: 'grada_2_3', label: 'Grada N2-3', pos: [ 0.70, 0.86, -4.65], rigY: 0.42, yaw: Math.PI },
  { id: 'grada_2_4', label: 'Grada N2-4', pos: [ 2.10, 0.86, -4.65], rigY: 0.42, yaw: Math.PI },
];

const SOFA_SEATS = [
  { id: 'sofa_n_1', label: 'Sofá Norte 1', pos: [-5.25, 0.48, 1.65], rigY: -0.25, lookAt: [-6.94, 2.2, 2.95] },
  { id: 'sofa_n_2', label: 'Sofá Norte 2', pos: [-3.85, 0.48, 1.65], rigY: -0.25, lookAt: [-6.94, 2.2, 2.95] },
  { id: 'sofa_s_1', label: 'Sofá Sur 1',   pos: [-5.25, 0.48, 4.05], rigY: -0.25, lookAt: [-6.94, 2.2, 2.95] },
  { id: 'sofa_s_2', label: 'Sofá Sur 2',   pos: [-3.85, 0.48, 4.05], rigY: -0.25, lookAt: [-6.94, 2.2, 2.95] },
];

const MATCH_ANCHORS = [
  { id: 'mesa_a', label: 'Jugar en Mesa (Lado A)', pos: [0, 0.02, 0.12], rigY: 0, yaw: 0 },
  { id: 'mesa_b', label: 'Jugar en Mesa (Lado B)', pos: [0, 0.02, -3.12], rigY: 0, yaw: Math.PI },
];

const DEFAULT_CLUB_INFO = {
  id: 'club-local',
  slug: 'crazypp-club',
  name: 'CRAZY PP CLUB',
  tag: 'CPP',
  motto: 'Entrena · Compite · Conquista',
  crestIcon: 'trophy',
  primaryColor: '#123a6d',
  accentColor: '#ffd257',
  news: [
    'Bienvenidos a la sede oficial 3D del Club',
    'Reta a un miembro en la mesa central',
    'Campeonatos sociales de conquista · Próximamente',
  ],
};

function _drawRoundedRect(c, x, y, w, h, r) {
  c.beginPath();
  if (typeof c.roundRect === 'function') {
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

function _drawCrestGlyph(c, icon, cx, cy, r, col) {
  c.save();
  c.fillStyle = col;
  c.strokeStyle = col;
  c.lineWidth = Math.max(4, r * 0.12);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  if (icon === 'crown') {
    c.beginPath();
    c.moveTo(cx - r * 0.68, cy + r * 0.42);
    c.lineTo(cx - r * 0.78, cy - r * 0.34);
    c.lineTo(cx - r * 0.28, cy + r * 0.04);
    c.lineTo(cx, cy - r * 0.56);
    c.lineTo(cx + r * 0.28, cy + r * 0.04);
    c.lineTo(cx + r * 0.78, cy - r * 0.34);
    c.lineTo(cx + r * 0.68, cy + r * 0.42);
    c.closePath();
    c.fill();
  } else if (icon === 'star') {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 === 0 ? r * 0.78 : r * 0.34;
      const px = cx + Math.cos(a) * rr;
      const py = cy + Math.sin(a) * rr;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
    c.fill();
  } else if (icon === 'flame') {
    c.beginPath();
    c.moveTo(cx, cy - r * 0.78);
    c.bezierCurveTo(cx + r * 0.62, cy - r * 0.12, cx + r * 0.66, cy + r * 0.56, cx, cy + r * 0.74);
    c.bezierCurveTo(cx - r * 0.66, cy + r * 0.56, cx - r * 0.62, cy - r * 0.12, cx, cy - r * 0.78);
    c.fill();
  } else if (icon === 'zap') {
    c.beginPath();
    c.moveTo(cx + r * 0.14, cy - r * 0.78);
    c.lineTo(cx - r * 0.52, cy + r * 0.08);
    c.lineTo(cx + r * 0.04, cy + r * 0.08);
    c.lineTo(cx - r * 0.18, cy + r * 0.78);
    c.lineTo(cx + r * 0.52, cy - r * 0.10);
    c.lineTo(cx - r * 0.04, cy - r * 0.10);
    c.closePath();
    c.fill();
  } else if (icon === 'shield') {
    c.beginPath();
    c.moveTo(cx, cy - r * 0.74);
    c.lineTo(cx + r * 0.64, cy - r * 0.44);
    c.lineTo(cx + r * 0.54, cy + r * 0.18);
    c.quadraticCurveTo(cx, cy + r * 0.80, cx, cy + r * 0.80);
    c.quadraticCurveTo(cx, cy + r * 0.80, cx - r * 0.54, cy + r * 0.18);
    c.lineTo(cx - r * 0.64, cy - r * 0.44);
    c.closePath();
    c.fill();
  } else {
    // trophy (default)
    c.beginPath();
    c.moveTo(cx - r * 0.48, cy - r * 0.56);
    c.lineTo(cx + r * 0.48, cy - r * 0.56);
    c.quadraticCurveTo(cx + r * 0.46, cy + r * 0.16, cx, cy + r * 0.24);
    c.quadraticCurveTo(cx - r * 0.46, cy + r * 0.16, cx - r * 0.48, cy - r * 0.56);
    c.closePath();
    c.fill();
    c.fillRect(cx - r * 0.09, cy + r * 0.22, r * 0.18, r * 0.30);
    c.fillRect(cx - r * 0.38, cy + r * 0.50, r * 0.76, r * 0.16);
    c.beginPath();
    c.arc(cx - r * 0.48, cy - r * 0.24, r * 0.22, Math.PI * 0.5, Math.PI * 1.5);
    c.stroke();
    c.beginPath();
    c.arc(cx + r * 0.48, cy - r * 0.24, r * 0.22, -Math.PI * 0.5, Math.PI * 0.5);
    c.stroke();
  }
  c.restore();
}

function _yawToTarget(fromX, fromZ, toX, toZ) {
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  // En Three.js el frente de camara es -Z; para mirar a (dx, dz) rotamos Y = atan2(-dx, -dz)
  return Math.atan2(-dx, -dz);
}

export class ClubSocialScene {
  constructor(game) {
    this.game = game;
    this.root = new THREE.Group();
    this.root.name = 'ppClubSocialRoot';
    this.root.visible = false;

    const tz = (game && game.tableCenterZ != null) ? game.tableCenterZ : -1.6;
    this._tableCenterZ = tz;
    // Dummy_Mesa esta en local (0, 0, -1.5) → offset para cuadrar con (0, 0, tableCenterZ)
    this._clubZOffset = tz + 1.5;
    this.root.position.set(0, 0, this._clubZOffset);

    this.loaded = false;
    this.loading = false;
    this.active = false;
    this.clubInfo = { ...DEFAULT_CLUB_INFO };

    // Referencias a nodos del GLB
    this.logoMesh = null;
    this.pantallaRelax = null;
    this.pantallaEstrategias = null;
    this.terrenoMesh = null;
    this.dummyMesa = null;
    this.playerMeshes = new Array(CLUB_MAX_MEMBERS).fill(null);
    this.paddleDummies = new Array(9).fill(null);
    this.trophyDummies = new Array(48).fill(null);
    this._defaultPlayerMat = null;

    // Estado de miembros (1..10)
    this.members = new Array(CLUB_MAX_MEMBERS).fill(null);
    this._memberMats = new Array(CLUB_MAX_MEMBERS).fill(null);
    this._memberTexs = new Array(CLUB_MAX_MEMBERS).fill(null);

    // Anclas interactivas
    this.interactiveGroup = new THREE.Group();
    this.interactiveGroup.name = 'ppClubInteractives';
    this.root.add(this.interactiveGroup);
    this._hitTargets = [];
    this._seatRings = [];
    this._paddleMeshes = [];
    this._equippedSlot = 1;
    this._seatedId = null;

    // Logros (1 solo InstancedMesh = 1 draw call para hasta 48 trofeos)
    this._trophyInstanced = null;
    this._unlockedTrophies = new Set([1, 2, 3, 4, 5, 6]);

    // Conquista social sobre Terreno
    this.conquestBoard = { mesh: null, center: new THREE.Vector3(), surfaceY: 0.85, piecesGroup: null };

    // Pantallas dinamicas
    this._logoTex = null;
    this._stratTex = null;
    this._relaxCanvas = null;
    this._relaxCtx = null;
    this._relaxTex = null;
    this._relaxChannel = 0; // 0: Repetición, 1: Mejores Jugadas, 2: Canal del Club
    this._relaxTimer = 0;
    this._relaxLastDraw = 0;

    // Presencia remota (hasta 9 companeros)
    this._peerAvatars = [];
    this._peerGroup = new THREE.Group();
    this._peerGroup.name = 'ppClubPeers';
    this.root.add(this._peerGroup);

    // Teletransporte VR y laser (renderOrder >= 9997, groupOrder = 0 — AAA-7E)
    this._arcLine = null;
    this._arcPos = new Float32Array(TELEPORT_STEPS * 3);
    this._tpRing = null;
    this._tpValid = false;
    this._tpTarget = new THREE.Vector3();
    this._tpActive = false;
    this._snapCooldown = false;
    this._laserBeams = [];
    this._laserDots = [];
    this._hoveredTarget = null;
    this._fadeTimer = 0;

    // Temporales Zero-GC
    this._raycaster = new THREE.Raycaster();
    this._vOrigin = new THREE.Vector3();
    this._vDir = new THREE.Vector3();
    this._vTmp1 = new THREE.Vector3();
    this._vTmp2 = new THREE.Vector3();
    this._vTmp3 = new THREE.Vector3();
    this._qTmp = new THREE.Quaternion();
    this._mTmp = new THREE.Matrix4();
    this._matDummy = new THREE.Object3D();

    // Controles 2D escritorio
    this._keys = new Set();
    this._desktopBound = false;
    this._onKeyDown = (e) => { if (this.active) this._keys.add(e.code); };
    this._onKeyUp = (e) => { this._keys.delete(e.code); };
    this._onPointerDown = (e) => this._handleDesktopClick(e);

    if (game && game.scene) {
      game.scene.add(this.root);
    }
    this._buildLocomotionVisuals();
  }

  _buildLocomotionVisuals() {
    const g = this.game;
    if (!g || !g.scene) return;

    // Arco parabolico pre-asignado (0 GC por frame)
    const arcGeo = new THREE.BufferGeometry();
    arcGeo.setAttribute('position', new THREE.BufferAttribute(this._arcPos, 3));
    const arcMat = new THREE.LineBasicMaterial({
      color: 0x35c8ff, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false,
    });
    this._arcLine = new THREE.Line(arcGeo, arcMat);
    this._arcLine.renderOrder = 9997;
    this._arcLine.frustumCulled = false;
    this._arcLine.visible = false;
    g.scene.add(this._arcLine);

    // Anillo objetivo en suelo
    const ringGeo = new THREE.RingGeometry(0.24, 0.34, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x51cf66, transparent: true, opacity: 0.88, side: THREE.DoubleSide,
      depthTest: false, depthWrite: false,
    });
    this._tpRing = new THREE.Mesh(ringGeo, ringMat);
    this._tpRing.renderOrder = 9997;
    this._tpRing.visible = false;
    g.scene.add(this._tpRing);

    // Haces laser para ambos mandos (AAA-7E: renderOrder 9997 / 9999)
    const beamGeo = new THREE.CylinderGeometry(0.0022, 0.0022, 1, 8, 1, true);
    beamGeo.rotateX(Math.PI / 2);
    beamGeo.translate(0, 0, -0.5);
    const dotGeo = new THREE.CircleGeometry(0.012, 20);
    for (let h = 0; h < 2; h++) {
      const col = h === 0 ? 0xe8b45a : 0x35c8ff;
      const beam = new THREE.Mesh(
        beamGeo,
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.82, depthTest: false, depthWrite: false }),
      );
      beam.renderOrder = 9997;
      beam.frustumCulled = false;
      beam.visible = false;
      g.scene.add(beam);
      this._laserBeams.push(beam);

      const dot = new THREE.Mesh(
        dotGeo,
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.96, depthTest: false, depthWrite: false }),
      );
      dot.renderOrder = 9999;
      dot.visible = false;
      g.scene.add(dot);
      this._laserDots.push(dot);
    }
  }

  /** Carga bajo demanda CLUB.glb optimizado (Meshopt + KTX2). */
  load() {
    if (this.loaded || this.loading) return this._loadPromise || Promise.resolve(this.loaded);
    this.loading = true;
    this._loadPromise = new Promise((resolve) => {
      try {
        const loader = createOptimizedGLTFLoader(this.game && this.game.renderer ? this.game.renderer : null);
        loader.load(
          CLUB_GLB_URL,
          (gltf) => {
            try {
              const isQ2 = !!(this.game && this.game.perf && this.game.perf.isQ2);
              const prep = prepareBakedArenaScene(gltf.scene, { maxAniso: isQ2 ? 2 : 4 });
              const model = prep && prep.root;
              if (!model) { this.loading = false; resolve(false); return; }
              this._ingestModel(model);
              this.root.add(model);
              this.loaded = true;
              this.loading = false;
              this._buildInteractives();
              this._buildTrophyShelf();
              this._buildConquestBoard();
              this._applyDefaultClubState();
              this.syncFromHub();
              resolve(true);
            } catch (err) {
              console.warn('[ClubSocial] error montando CLUB.glb:', err);
              this.loading = false;
              resolve(false);
            }
          },
          undefined,
          (err) => {
            console.warn('[ClubSocial] no se pudo cargar CLUB.glb:', err);
            this.loading = false;
            resolve(false);
          },
        );
      } catch (err) {
        console.warn('[ClubSocial] init error:', err);
        this.loading = false;
        resolve(false);
      }
    });
    return this._loadPromise;
  }

  _ingestModel(model) {
    const MASKAS = { LOGO: 1, Player: 1, HallOfFame: 1 };
    model.traverse((o) => {
      const nm = o.name || '';
      if (nm === 'Dummy_Mesa') this.dummyMesa = o;
      else if (nm === 'LOGO') this.logoMesh = o;
      else if (nm === 'LOGO_CLUB' && !this.logoMesh) {
        const c = o.children && o.children.find((ch) => ch.isMesh);
        if (c) this.logoMesh = c;
      } else if (nm === 'PantallaRelax') this.pantallaRelax = o;
      else if (nm === 'PantallaEstrategia') this.pantallaEstrategias = o;
      else if (nm === 'Pantalla_Estrategias' && !this.pantallaEstrategias) {
        const c = o.children && o.children.find((ch) => ch.isMesh);
        if (c) this.pantallaEstrategias = c;
      } else if (nm === 'Terreno') this.terrenoMesh = o;
      else if (/^Player([1-9]|10)$/.test(nm)) {
        const slot = parseInt(nm.slice(6), 10);
        if (slot >= 1 && slot <= CLUB_MAX_MEMBERS) this.playerMeshes[slot - 1] = o;
      } else if (/^Dummy_P00([1-9])$/.test(nm)) {
        const idx = parseInt(nm.slice(7), 10);
        if (idx >= 1 && idx <= 9) this.paddleDummies[idx - 1] = o;
      } else if (/^Dummy_t(\d{3})$/.test(nm)) {
        const idx = parseInt(nm.slice(7), 10);
        if (idx >= 1 && idx <= 48) this.trophyDummies[idx - 1] = o;
      }

      if (!o.isMesh || !o.material) return;
      const old = o.material;
      const mName = old.name || '';

      // Guardar material por defecto de las casillas PlayerN antes de tocarlo
      if (/^Player([1-9]|10)$/.test(nm) && !this._defaultPlayerMat) {
        this._defaultPlayerMat = old.clone();
        this._defaultPlayerMat.alphaTest = 0.5;
        this._defaultPlayerMat.transparent = false;
      }

      // AAA-4: downcast materiales de arquitectura a MeshLambertMaterial (4x menos fragment shader)
      if (old.type === 'MeshStandardMaterial' && mName !== 'Pantalla' && mName !== 'Terreno') {
        const lam = new THREE.MeshLambertMaterial({
          name: mName,
          map: old.map || null,
          color: old.color ? old.color.clone() : new THREE.Color(0xffffff),
          emissive: mName === 'blanco' ? new THREE.Color(0xfff4df) : new THREE.Color(0x000000),
          emissiveIntensity: mName === 'blanco' ? 0.55 : 0.0,
          side: old.side,
        });
        if (MASKAS[mName]) {
          lam.alphaTest = 0.5;
          lam.transparent = false;
        }
        o.material = lam;
      } else if (old.type === 'MeshStandardMaterial' && mName === 'Terreno') {
        // Superficie focal de conquista: acabado semi-satinado realista
        old.roughness = 0.65;
        old.metalness = 0.08;
        old.envMapIntensity = 1.0;
      }
      o.castShadow = false;
      o.receiveShadow = false;
    });

    // Asegurar matriz de clubRoot actualizada antes de orientar planos
    this.root.updateMatrixWorld(true);

    // Calcular offset exacto desde Dummy_Mesa si existe
    if (this.dummyMesa) {
      const p = this.dummyMesa.position;
      this.root.position.set(-p.x, -p.y, this._tableCenterZ - p.z);
      this.root.updateMatrixWorld(true);
    }

    // Registrar PantallaRelax y Pantalla_Estrategias como interactivas
    if (this.pantallaRelax) {
      this.pantallaRelax.userData.clubAction = { type: 'relax_screen', label: 'Cambiar canal · Pantalla Relax' };
      this._hitTargets.push(this.pantallaRelax);
    }
    if (this.pantallaEstrategias) {
      this.pantallaEstrategias.userData.clubAction = { type: 'strat_screen', label: 'Campeonatos de Clubes' };
      this._hitTargets.push(this.pantallaEstrategias);
    }
  }

  _orientPlaneTexture(mesh, tex, targetWorldX = 0, targetWorldY = 2.0, targetWorldZ = this._tableCenterZ) {
    if (!mesh || !tex || !mesh.geometry) return;
    try {
      mesh.geometry.computeBoundingBox();
      const bb = mesh.geometry.boundingBox;
      if (!bb) return;
      const sx = Math.abs(bb.max.x - bb.min.x);
      const sy = Math.abs(bb.max.y - bb.min.y);
      const sz = Math.abs(bb.max.z - bb.min.z);
      const axis = (sx <= sy && sx <= sz) ? 0 : (sy <= sz ? 1 : 2);
      mesh.updateWorldMatrix(true, false);
      const nMat = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
      // El exportador Babylon/glTF de este modelo tiene la normal opuesta al frente visible
      this._vTmp1.set(axis === 0 ? -1 : 0, axis === 1 ? -1 : 0, axis === 2 ? -1 : 0).applyMatrix3(nMat).normalize();
      this._vTmp2.addVectors(bb.min, bb.max).multiplyScalar(0.5).applyMatrix4(mesh.matrixWorld);
      this._vTmp3.set(targetWorldX, targetWorldY, targetWorldZ).sub(this._vTmp2);
      if (this._vTmp1.dot(this._vTmp3) < 0) {
        tex.center.set(0.5, 0.5);
        tex.repeat.x = -1;
        tex.needsUpdate = true;
      }
    } catch { /* sin ajuste de flip */ }
  }

  _buildInteractives() {
    this.interactiveGroup.clear();
    this._seatRings = [];
    this._paddleMeshes = [];

    const ringGeo = new THREE.RingGeometry(0.18, 0.25, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const hitGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.22, 12);
    const invisibleMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.0, depthWrite: false });

    const addSeat = (def, kind, colorHex) => {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex, transparent: true, opacity: 0.65, side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, mat);
      ring.position.set(def.pos[0], def.pos[1], def.pos[2]);
      ring.renderOrder = 69;
      this.interactiveGroup.add(ring);

      const hit = new THREE.Mesh(hitGeo, invisibleMat);
      hit.position.set(def.pos[0], def.pos[1] + 0.08, def.pos[2]);
      hit.userData.clubAction = { type: 'seat', kind, def, ring };
      this.interactiveGroup.add(hit);
      this._hitTargets.push(hit);
      this._seatRings.push({ ring, baseColor: colorHex, def, kind });
    };

    for (const s of BLEACHER_SEATS) addSeat(s, 'grada', 0x35c8ff);
    for (const s of SOFA_SEATS) addSeat(s, 'sofa', 0xffd257);
    for (const m of MATCH_ANCHORS) addSeat(m, 'mesa', 0x51cf66);

    // Estanteria de palas Dummy_P001..Dummy_P009
    const bladeGeo = new THREE.CylinderGeometry(0.078, 0.078, 0.012, 20);
    bladeGeo.rotateX(Math.PI / 2);
    const handleGeo = new THREE.BoxGeometry(0.028, 0.11, 0.018);
    const faceGeo = new THREE.CircleGeometry(0.075, 20);
    const slotGeo = new THREE.RingGeometry(0.05, 0.064, 16);
    const slotMat = new THREE.MeshBasicMaterial({
      color: 0x6c7a89, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false,
    });

    for (let i = 0; i < 9; i++) {
      const dummy = this.paddleDummies[i];
      if (!dummy) continue;
      const pDef = this._getPaddleDefForSlot(i + 1);
      const holder = new THREE.Group();
      holder.position.copy(dummy.position);
      holder.name = 'clubPaddleSlot_' + (i + 1);
      this.interactiveGroup.add(holder);

      if (pDef) {
        const blade = new THREE.Mesh(
          bladeGeo,
          new THREE.MeshStandardMaterial({ color: pDef.blade, roughness: 0.55, metalness: 0.1 }),
        );
        blade.position.y = 0.08;
        holder.add(blade);

        const front = new THREE.Mesh(
          faceGeo,
          new THREE.MeshStandardMaterial({ color: pDef.rubberFront, roughness: 0.42, metalness: 0.05 }),
        );
        front.position.set(0, 0.08, 0.007);
        holder.add(front);

        const back = new THREE.Mesh(
          faceGeo,
          new THREE.MeshStandardMaterial({ color: pDef.rubberBack, roughness: 0.42, metalness: 0.05 }),
        );
        back.position.set(0, 0.08, -0.007);
        back.rotation.y = Math.PI;
        holder.add(back);

        const handle = new THREE.Mesh(
          handleGeo,
          new THREE.MeshStandardMaterial({ color: pDef.handle, roughness: 0.65, metalness: 0.05 }),
        );
        handle.position.y = -0.025;
        holder.add(handle);

        const hit = new THREE.Mesh(hitGeo, invisibleMat);
        hit.scale.set(0.55, 1.15, 0.38);
        hit.position.y = 0.05;
        hit.userData.clubAction = { type: 'paddle', slot: i + 1, def: pDef, holder };
        holder.add(hit);
        this._hitTargets.push(hit);
        this._paddleMeshes.push({ slot: i + 1, holder, def: pDef, blade });
      } else {
        const emptyRing = new THREE.Mesh(slotGeo, slotMat);
        emptyRing.position.y = 0.05;
        holder.add(emptyRing);
      }
    }
  }

  _getPaddleDefForSlot(slot1to9) {
    if (slot1to9 === 1) return DEFAULT_RACK_PADDLES[0];
    if (slot1to9 === 2) return DEFAULT_RACK_PADDLES[1];
    // Slots 3..9 se rellenan dinamicamente con palas compradas/desbloqueadas
    if (this._customPaddles && this._customPaddles[slot1to9]) return this._customPaddles[slot1to9];
    return null;
  }

  /** Coloca o retira una pala 3D en Dummy_P001..Dummy_P009. */
  setPaddleSlot(slot1to9, paddleDefOrNull) {
    const s = slot1to9 | 0;
    if (s < 1 || s > 9) return;
    if (!this._customPaddles) this._customPaddles = {};
    if (paddleDefOrNull) this._customPaddles[s] = paddleDefOrNull;
    else delete this._customPaddles[s];
    if (this.loaded) this._buildInteractives();
  }

  _buildTrophyShelf() {
    if (this._trophyInstanced) {
      this.interactiveGroup.remove(this._trophyInstanced);
      this._trophyInstanced.geometry.dispose();
      this._trophyInstanced.material.dispose();
      this._trophyInstanced = null;
    }
    const valid = this.trophyDummies.filter(Boolean);
    if (!valid.length) return;
    // Copa estilizada de 1 sola geometria InstancedMesh (1 draw call para hasta 48 logros)
    const cupGeo = new THREE.CylinderGeometry(0.062, 0.032, 0.14, 12);
    cupGeo.translate(0, 0.07, 0);
    const cupMat = new THREE.MeshStandardMaterial({
      color: 0xffd257, roughness: 0.25, metalness: 0.85,
    });
    const inst = new THREE.InstancedMesh(cupGeo, cupMat, 48);
    inst.name = 'clubTrophiesInstanced';
    inst.count = 0;
    inst.frustumCulled = false;
    this._trophyInstanced = inst;
    this.root.add(inst);
    this._refreshTrophies();
  }

  _refreshTrophies() {
    const inst = this._trophyInstanced;
    if (!inst) return;
    let count = 0;
    for (let i = 0; i < 48; i++) {
      if (!this._unlockedTrophies.has(i + 1)) continue;
      const d = this.trophyDummies[i];
      if (!d) continue;
      this._matDummy.position.copy(d.position);
      this._matDummy.rotation.set(0, 0, 0);
      this._matDummy.scale.setScalar(1.0);
      this._matDummy.updateMatrix();
      inst.setMatrixAt(count, this._matDummy.matrix);
      count++;
    }
    inst.count = count;
    inst.instanceMatrix.needsUpdate = true;
  }

  /** Actualiza los logros visibles del club en Dummy_t001..Dummy_t048. */
  setClubAchievements(unlockedSlots) {
    const next = new Set();
    if (Array.isArray(unlockedSlots)) {
      for (const n of unlockedSlots) {
        const idx = n | 0;
        if (idx >= 1 && idx <= 48) next.add(idx);
      }
    }
    this._unlockedTrophies = next;
    this._refreshTrophies();
  }

  _buildConquestBoard() {
    const mesh = this.terrenoMesh;
    if (!mesh) return;
    mesh.geometry.computeBoundingBox();
    const bb = mesh.geometry.boundingBox;
    const center = new THREE.Vector3(mesh.position.x, mesh.position.y + 0.06, mesh.position.z);
    if (bb) {
      const sz = new THREE.Vector3();
      bb.getSize(sz);
      center.y = mesh.position.y + Math.max(0.05, (bb.max.y - bb.min.y) * mesh.scale.y * 0.5 + 0.04);
      this.conquestBoard.bounds = sz;
    }
    const piecesGroup = new THREE.Group();
    piecesGroup.name = 'clubConquestPieces';
    piecesGroup.position.copy(center);
    this.root.add(piecesGroup);
    this.conquestBoard.mesh = mesh;
    this.conquestBoard.center = center;
    this.conquestBoard.surfaceY = center.y;
    this.conquestBoard.piecesGroup = piecesGroup;

    // Marcadores iniciales (Nuestro Club azul vs Club Rival rojo) listos para la fase de competicion
    this.setConquestPieces(
      [{ x: -0.35, z: -0.25, type: 'bastion' }, { x: -0.15, z: 0.18, type: 'tower' }],
      [{ x: 0.35, z: 0.25, type: 'bastion' }, { x: 0.15, z: -0.18, type: 'tower' }],
    );
  }

  /** Actualiza las figuras 3D de conquista (ally/rival) sobre el modelo Terreno. */
  setConquestPieces(allyPieces = [], rivalPieces = []) {
    const grp = this.conquestBoard.piecesGroup;
    if (!grp) return;
    grp.clear();
    const bastionGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.16, 8);
    bastionGeo.translate(0, 0.08, 0);
    const towerGeo = new THREE.ConeGeometry(0.05, 0.18, 6);
    towerGeo.translate(0, 0.09, 0);
    const allyMat = new THREE.MeshStandardMaterial({ color: 0x35c8ff, roughness: 0.35, metalness: 0.35 });
    const rivalMat = new THREE.MeshStandardMaterial({ color: 0xff5a5f, roughness: 0.35, metalness: 0.35 });

    for (const p of allyPieces || []) {
      const m = new THREE.Mesh(p.type === 'tower' ? towerGeo : bastionGeo, allyMat);
      m.position.set(p.x || 0, p.y || 0, p.z || 0);
      grp.add(m);
    }
    for (const p of rivalPieces || []) {
      const m = new THREE.Mesh(p.type === 'tower' ? towerGeo : bastionGeo, rivalMat);
      m.position.set(p.x || 0, p.y || 0, p.z || 0);
      grp.add(m);
    }
  }

  _applyDefaultClubState() {
    this.setClubInfo(this.clubInfo);
    // Rellenar Player1 con el jugador local por defecto
    const g = this.game;
    let localName = 'Jugador';
    try { localName = (localStorage.getItem('pp_player_name') || '').trim() || 'Jugador'; } catch { /* */ }
    const pf = (g && g._perfil) || { avatar: 'robot', marco: 'bronce', pais: '' };
    const xp = (g && g.stats && g.stats.data && g.stats.data.xp) || 0;
    const lvl = Math.max(1, 1 + Math.floor(xp / 250));
    this.syncMembers([
      {
        slot: 1,
        id: 'local',
        displayName: localName,
        handle: localName.toLowerCase().replace(/\s+/g, ''),
        avatarId: pf.avatar || 'robot',
        marcoId: pf.marco || 'bronce',
        pais: pf.pais || '',
        level: lvl,
        role: 'owner',
        online: true,
      },
    ]);
    this._paintStrategyScreen();
    this._initRelaxCanvas();
  }

  /** Actualiza emblema, nombre, etiqueta y colores del club en LOGO_CLUB y pantallas. */
  setClubInfo(info = {}) {
    this.clubInfo = { ...this.clubInfo, ...info };
    if (this.logoMesh) {
      const cv = document.createElement('canvas');
      cv.width = 512; cv.height = 512;
      const c = cv.getContext('2d');
      c.clearRect(0, 0, 512, 512);
      const cx = 256, cy = 256;
      const grad = c.createRadialGradient(cx, cy - 30, 30, cx, cy, 240);
      grad.addColorStop(0, this.clubInfo.primaryColor || '#123a6d');
      grad.addColorStop(1, '#091224');
      c.beginPath(); c.arc(cx, cy, 232, 0, Math.PI * 2); c.fillStyle = grad; c.fill();
      c.lineWidth = 18;
      c.strokeStyle = this.clubInfo.accentColor || '#ffd257';
      c.stroke();
      c.lineWidth = 5;
      c.strokeStyle = 'rgba(255,255,255,0.45)';
      c.beginPath(); c.arc(cx, cy, 206, 0, Math.PI * 2); c.stroke();
      _drawCrestGlyph(c, this.clubInfo.crestIcon || 'trophy', cx, cy - 36, 108, this.clubInfo.accentColor || '#ffd257');
      c.fillStyle = '#ffffff';
      c.font = '900 46px Outfit, system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(this.clubInfo.tag || 'CPP').slice(0, 6).toUpperCase(), cx, cy + 108);
      c.fillStyle = this.clubInfo.accentColor || '#ffd257';
      c.font = '700 26px Outfit, system-ui, sans-serif';
      c.fillText(String(this.clubInfo.name || 'CLUB').slice(0, 18), cx, cy + 158);
      if (this._logoTex) this._logoTex.dispose();
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 2;
      this._logoTex = tex;
      this.logoMesh.material = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, transparent: false });
      this._orientPlaneTexture(this.logoMesh, tex, 0, 2.2, this._tableCenterZ);
    }
    this._paintStrategyScreen();
  }

  /** Asigna un miembro a la casilla PlayerN (1..10) o restaura la textura por defecto si member es null. */
  setMemberSlot(slot1to10, memberOrNull) {
    const idx = (slot1to10 | 0) - 1;
    if (idx < 0 || idx >= CLUB_MAX_MEMBERS) return false;
    this.members[idx] = memberOrNull || null;
    const mesh = this.playerMeshes[idx];
    if (!mesh) return false;

    // Liberar textura/material anterior (Zero-leak)
    if (this._memberTexs[idx]) {
      try { this._memberTexs[idx].dispose(); } catch { /* */ }
      this._memberTexs[idx] = null;
    }
    if (this._memberMats[idx]) {
      try { this._memberMats[idx].dispose(); } catch { /* */ }
      this._memberMats[idx] = null;
    }

    if (!memberOrNull) {
      if (this._defaultPlayerMat) mesh.material = this._defaultPlayerMat;
      this._paintStrategyScreen();
      return true;
    }

    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const c = cv.getContext('2d');
    const g = this.game;

    // Fondo circular estilizado
    c.clearRect(0, 0, 256, 256);
    c.beginPath(); c.arc(128, 128, 122, 0, Math.PI * 2);
    c.fillStyle = '#0c1628';
    c.fill();
    c.lineWidth = 8;
    c.strokeStyle = memberOrNull.online ? '#51cf66' : '#ffd257';
    c.stroke();

    // Avatar + Marco (reusa pintores oficiales de game.html si existen)
    const cx = 128, cy = 104, r = 64;
    if (g && typeof g._avatarDibuja === 'function') {
      try { g._avatarDibuja(c, cx, cy, r - 6, memberOrNull.avatarId || 'robot'); } catch { /* */ }
    } else {
      c.fillStyle = '#cfe6ff';
      c.beginPath(); c.arc(cx, cy - 12, 22, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(cx, cy + 38, 36, Math.PI, 0); c.fill();
    }
    if (g && typeof g._marcoDibuja === 'function') {
      try { g._marcoDibuja(c, cx, cy, r, memberOrNull.marcoId || 'bronce'); } catch { /* */ }
    }

    // Bandera del pais
    if (g && typeof g._banderaDibuja === 'function') {
      try { g._banderaDibuja(c, 16, 174, 48, 30, memberOrNull.pais || ''); } catch { /* */ }
    }

    // Nombre
    const name = String(memberOrNull.displayName || memberOrNull.handle || 'Miembro').slice(0, 12);
    c.fillStyle = '#ffffff';
    c.font = '800 26px Outfit, system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(name, 144, 189);

    // Nivel + estado
    const lvl = Math.max(1, (memberOrNull.level | 0) || 1);
    c.fillStyle = '#ffd257';
    c.font = '700 22px Outfit, system-ui, sans-serif';
    c.fillText(`Nv. ${lvl}`, 128, 224);

    if (memberOrNull.online) {
      c.beginPath(); c.arc(208, 42, 12, 0, Math.PI * 2);
      c.fillStyle = '#51cf66'; c.fill();
      c.lineWidth = 3; c.strokeStyle = '#0c1628'; c.stroke();
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 2;
    const mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, transparent: false });
    this._memberTexs[idx] = tex;
    this._memberMats[idx] = mat;
    mesh.material = mat;
    this._orientPlaneTexture(mesh, tex, 0, 2.2, this._tableCenterZ);
    this._paintStrategyScreen();
    return true;
  }

  /** Sincroniza hasta 10 miembros sobre Player1..Player10 (los huecos libres vuelven al arte por defecto). */
  syncMembers(membersArray = []) {
    const capped = (Array.isArray(membersArray) ? membersArray : []).slice(0, CLUB_MAX_MEMBERS);
    const used = new Array(CLUB_MAX_MEMBERS).fill(null);
    for (const m of capped) {
      if (!m) continue;
      const pref = (m.slot | 0);
      if (pref >= 1 && pref <= CLUB_MAX_MEMBERS && !used[pref - 1]) {
        used[pref - 1] = m;
      }
    }
    for (const m of capped) {
      if (!m) continue;
      if (used.includes(m)) continue;
      const free = used.indexOf(null);
      if (free >= 0) used[free] = m;
    }
    for (let i = 0; i < CLUB_MAX_MEMBERS; i++) {
      this.setMemberSlot(i + 1, used[i]);
    }
  }

  joinMember(member) {
    if (!member) return -1;
    const existing = this.members.findIndex((m) => m && ((m.id && m.id === member.id) || (m.handle && m.handle === member.handle)));
    if (existing >= 0) {
      this.setMemberSlot(existing + 1, { ...this.members[existing], ...member });
      return existing + 1;
    }
    const free = this.members.indexOf(null);
    if (free < 0) return -1;
    this.setMemberSlot(free + 1, member);
    return free + 1;
  }

  leaveMember(idOrSlot) {
    if (typeof idOrSlot === 'number') {
      return this.setMemberSlot(idOrSlot, null);
    }
    const idx = this.members.findIndex((m) => m && (m.id === idOrSlot || m.handle === idOrSlot));
    if (idx < 0) return false;
    return this.setMemberSlot(idx + 1, null);
  }

  _paintStrategyScreen() {
    if (!this.pantallaEstrategias) return;
    const cv = document.createElement('canvas');
    cv.width = 640; cv.height = 360;
    const c = cv.getContext('2d');
    const bg = c.createLinearGradient(0, 0, 0, 360);
    bg.addColorStop(0, '#0a1628');
    bg.addColorStop(1, '#12294a');
    c.fillStyle = bg; c.fillRect(0, 0, 640, 360);
    c.strokeStyle = '#ffd257'; c.lineWidth = 6;
    _drawRoundedRect(c, 10, 10, 620, 340, 18); c.stroke();

    c.fillStyle = '#ffd257';
    c.font = '900 32px Outfit, system-ui, sans-serif';
    c.textAlign = 'center';
    c.fillText('CAMPEONATOS SOCIALES DE CLUBES', 320, 56);

    c.fillStyle = '#8fd3e8';
    c.font = '700 22px Outfit, system-ui, sans-serif';
    const activeCount = this.members.filter(Boolean).length;
    c.fillText(`${this.clubInfo.name} [${this.clubInfo.tag}] · ${activeCount}/${CLUB_MAX_MEMBERS} Miembros`, 320, 96);

    // Marcador de conquista
    _drawRoundedRect(c, 34, 122, 572, 92, 14);
    c.fillStyle = 'rgba(255,255,255,0.06)'; c.fill();
    c.strokeStyle = 'rgba(53,200,255,0.45)'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#35c8ff'; c.font = '800 22px Outfit, system-ui, sans-serif';
    c.textAlign = 'left'; c.fillText('NUESTRO CLUB: 2 Bastiones', 58, 160);
    c.fillStyle = '#ff6b6b'; c.textAlign = 'right';
    c.fillText('CLUB RIVAL: 2 Bastiones', 582, 160);
    c.fillStyle = '#cfe6ff'; c.textAlign = 'center'; c.font = '600 18px Outfit, system-ui, sans-serif';
    c.fillText('Terreno de Conquista preparado · Próxima temporada', 320, 194);

    // Avisos
    c.textAlign = 'left'; c.fillStyle = '#e9edf2'; c.font = '600 20px Outfit, system-ui, sans-serif';
    const news = this.clubInfo.news || [];
    for (let i = 0; i < Math.min(3, news.length); i++) {
      c.fillText('• ' + String(news[i]).slice(0, 48), 44, 250 + i * 32);
    }

    if (this._stratTex) this._stratTex.dispose();
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 2;
    this._stratTex = tex;
    this.pantallaEstrategias.material = new THREE.MeshBasicMaterial({ map: tex });
    this._orientPlaneTexture(this.pantallaEstrategias, tex, 0, 2.2, this._tableCenterZ);
  }

  _initRelaxCanvas() {
    if (!this.pantallaRelax) return;
    if (!this._relaxCanvas) {
      this._relaxCanvas = document.createElement('canvas');
      this._relaxCanvas.width = 640;
      this._relaxCanvas.height = 360;
      this._relaxCtx = this._relaxCanvas.getContext('2d');
      this._relaxTex = new THREE.CanvasTexture(this._relaxCanvas);
      this._relaxTex.colorSpace = THREE.SRGBColorSpace;
      this._relaxTex.generateMipmaps = false;
      this._relaxTex.minFilter = THREE.LinearFilter;
    }
    this.pantallaRelax.material = new THREE.MeshBasicMaterial({ map: this._relaxTex });
    this._orientPlaneTexture(this.pantallaRelax, this._relaxTex, 0, 2.2, this._tableCenterZ);
    this._paintRelaxFrame(0);
  }

  _paintRelaxFrame(t) {
    const c = this._relaxCtx;
    if (!c || !this._relaxTex) return;
    c.fillStyle = '#07111f';
    c.fillRect(0, 0, 640, 360);
    c.strokeStyle = '#35c8ff'; c.lineWidth = 4;
    _drawRoundedRect(c, 8, 8, 624, 344, 16); c.stroke();

    const titles = ['REPETICIÓN DESTACADA', 'MEJORES JUGADAS DEL CLUB', 'CANAL DEL CLUB · EN VIVO'];
    c.fillStyle = '#ffd257';
    c.font = '800 24px Outfit, system-ui, sans-serif';
    c.textAlign = 'left';
    c.fillText(`▶ ${titles[this._relaxChannel]}`, 26, 40);
    c.fillStyle = '#8fa0b0';
    c.font = '600 16px Outfit, system-ui, sans-serif';
    c.textAlign = 'right';
    c.fillText('Pulsa para cambiar canal', 614, 38);

    if (this._relaxChannel === 0) {
      // Cancha vista superior con bola animada y estela
      _drawRoundedRect(c, 90, 74, 460, 224, 10);
      c.fillStyle = '#145a9e'; c.fill();
      c.strokeStyle = '#e9edf2'; c.lineWidth = 4; c.stroke();
      c.beginPath(); c.moveTo(320, 74); c.lineTo(320, 298); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(90, 186); c.lineTo(550, 186); c.stroke();

      const bx = 320 + Math.sin(t * 2.1) * 198;
      const by = 186 + Math.sin(t * 3.3) * 82;
      // Estela
      for (let k = 1; k <= 6; k++) {
        const tk = t - k * 0.04;
        const tx = 320 + Math.sin(tk * 2.1) * 198;
        const ty = 186 + Math.sin(tk * 3.3) * 82;
        c.fillStyle = `rgba(255,210,87,${(0.55 - k * 0.08).toFixed(2)})`;
        c.beginPath(); c.arc(tx, ty, 10 - k, 0, Math.PI * 2); c.fill();
      }
      c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(bx, by, 10, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#cfe6ff'; c.textAlign = 'center'; c.font = '700 20px Outfit, system-ui, sans-serif';
      c.fillText('VELOCIDAD: 82 km/h · SPIN: +2100 RPM · 10 - 9', 320, 328);
    } else if (this._relaxChannel === 1) {
      c.textAlign = 'left';
      const rows = [
        '1. Rally más largo: 34 golpes consecutivos',
        '2. Remate récord: 112 km/h',
        '3. Racha activa del club: 7 victorias',
        '4. Logros desbloqueados: ' + this._unlockedTrophies.size + ' / 48',
      ];
      c.fillStyle = '#e9edf2'; c.font = '700 24px Outfit, system-ui, sans-serif';
      rows.forEach((r, i) => c.fillText(r, 42, 118 + i * 52));
    } else {
      c.textAlign = 'center';
      c.fillStyle = '#35c8ff'; c.font = '900 38px Outfit, system-ui, sans-serif';
      c.fillText(this.clubInfo.name || 'CRAZY PP CLUB', 320, 128);
      c.fillStyle = '#e9edf2'; c.font = '600 24px Outfit, system-ui, sans-serif';
      c.fillText(this.clubInfo.motto || 'Entrena · Compite · Conquista', 320, 180);
      c.fillStyle = '#8ce99a'; c.font = '700 22px Outfit, system-ui, sans-serif';
      c.fillText('Stick adelante: Teletransporte · L/R: Giro · Gatillo: Interactuar', 320, 260);
    }
    this._relaxTex.needsUpdate = true;
  }

  /** Sincroniza club y miembros desde Hub API (/api/clubs) con fallback local silencioso. */
  async syncFromHub() {
    if (typeof fetch !== 'function') return false;
    try {
      const base = (window.PP_HUB_URL || '').replace(/\/$/, '');
      const url = base ? `${base}/api/clubs` : '/api/clubs';
      const resp = await fetch(url, { cache: 'no-store' });
      if (!resp.ok) return false;
      const data = await resp.json();
      const first = data && (Array.isArray(data.myClubs) && data.myClubs[0] || Array.isArray(data.clubs) && data.clubs[0]);
      if (!first || !first.slug) return false;
      const detailResp = await fetch(`${url}/${encodeURIComponent(first.slug)}`, { cache: 'no-store' });
      if (!detailResp.ok) return false;
      const detailJson = await detailResp.json();
      const detail = detailJson && detailJson.detail;
      if (!detail || !detail.club) return false;
      this.setClubInfo({
        id: detail.club.id,
        slug: detail.club.slug,
        name: detail.club.name,
        tag: detail.club.tag,
        motto: detail.club.motto,
        crestIcon: detail.club.crestIcon,
        primaryColor: detail.club.primaryColor,
        accentColor: detail.club.accentColor,
      });
      if (Array.isArray(detail.members) && detail.members.length) {
        const mapped = detail.members.slice(0, CLUB_MAX_MEMBERS).map((m, i) => ({
          slot: i + 1,
          id: m.accountId || m.id,
          displayName: m.displayName || m.handle,
          handle: m.handle,
          avatarId: 'robot',
          marcoId: 'bronce',
          pais: '',
          level: 1 + (i % 5),
          role: m.role,
          online: Array.isArray(detail.presence) && detail.presence.some((p) => p.accountId === m.accountId),
        }));
        this.syncMembers(mapped);
      }
      return true;
    } catch {
      return false;
    }
  }

  enter() {
    this.active = true;
    this.root.visible = true;
    this._seatedId = null;
    this.load();
    if (!this._desktopBound && typeof window !== 'undefined') {
      window.addEventListener('keydown', this._onKeyDown);
      window.addEventListener('keyup', this._onKeyUp);
      if (this.game && this.game.renderer && this.game.renderer.domElement) {
        this.game.renderer.domElement.addEventListener('pointerdown', this._onPointerDown);
      }
      this._desktopBound = true;
    }
    // Posicion de entrada comoda frente a la mesa y gradas
    if (this.game && this.game.rig) {
      this.game.rig.position.set(0, 0, this._tableCenterZ + 3.2);
      this.game.rig.rotation.set(0, 0, 0);
    }
  }

  exit() {
    this.active = false;
    this.root.visible = false;
    this._seatedId = null;
    this._hideVisuals();
    this._keys.clear();
    if (this._desktopBound && typeof window !== 'undefined') {
      window.removeEventListener('keydown', this._onKeyDown);
      window.removeEventListener('keyup', this._onKeyUp);
      if (this.game && this.game.renderer && this.game.renderer.domElement) {
        this.game.renderer.domElement.removeEventListener('pointerdown', this._onPointerDown);
      }
      this._desktopBound = false;
    }
  }

  _hideVisuals() {
    if (this._arcLine) this._arcLine.visible = false;
    if (this._tpRing) this._tpRing.visible = false;
    for (const b of this._laserBeams) b.visible = false;
    for (const d of this._laserDots) d.visible = false;
  }

  teleportTo(worldX, worldY, worldZ, yaw) {
    const g = this.game;
    if (!g || !g.rig) return;
    g.rig.position.set(worldX, worldY, worldZ);
    if (Number.isFinite(yaw)) g.rig.rotation.set(0, yaw, 0);
    this._seatedId = null;
  }

  _isWalkable(wx, wz) {
    // Coordenadas locales relativas al club
    const lx = wx - this.root.position.x;
    const lz = wz - this.root.position.z;
    if (lx < -6.1 || lx > 6.1 || lz < -3.6 || lz > 5.8) return false;
    // Evitar interior de la mesa (Dummy_Mesa en 0,0,-1.5)
    if (Math.abs(lx) < 1.1 && Math.abs(lz + 1.5) < 1.65) return false;
    // Evitar interior de mesa circular de conquista (Terreno en 4.53, 2.70)
    if (Math.hypot(lx - 4.53, lz - 2.70) < 1.05) return false;
    return true;
  }

  _activateAction(action) {
    const g = this.game;
    if (!action || !g) return false;
    if (action.type === 'seat') {
      const def = action.def;
      const wx = this.root.position.x + def.pos[0];
      const wz = this.root.position.z + def.pos[2];
      let yaw = def.yaw != null ? def.yaw : 0;
      if (def.lookAt) {
        yaw = _yawToTarget(def.pos[0], def.pos[2], def.lookAt[0], def.lookAt[2]);
      }
      g.rig.position.set(wx, def.rigY || 0, wz);
      g.rig.rotation.set(0, yaw, 0);
      this._seatedId = def.id;
      if (action.kind === 'mesa' && typeof g.startClubMatch === 'function') {
        g.startClubMatch();
      } else {
        if (g.rules) g.rules.message = action.kind === 'sofa'
          ? 'Sentado en el sofá · Zona Relax'
          : `Sentado en ${def.label} · Vista de partido`;
        try { g.audio?.playOsc?.(520, 740, 0.08, 'sine', 0.1, 0); } catch { /* */ }
      }
      return true;
    }
    if (action.type === 'paddle') {
      this._equippedSlot = action.slot;
      const def = action.def;
      if (g.rules) g.rules.message = `Equipada: ${def.name}`;
      try { g.audio?.playOsc?.(660, 990, 0.09, 'triangle', 0.12, 0); } catch { /* */ }
      // Tintar goma/mango de la pala del jugador si existe
      try {
        for (const pm of g.paddleMounts || []) {
          if (!pm) continue;
          pm.traverse((o) => {
            if (o.isMesh && o.material && o.material.color && /rubber|goma/i.test(o.name || '')) {
              o.material.color.setHex(def.rubberFront);
            }
          });
        }
      } catch { /* */ }
      return true;
    }
    if (action.type === 'relax_screen') {
      this._relaxChannel = (this._relaxChannel + 1) % 3;
      this._paintRelaxFrame(this._relaxTimer);
      try { g.audio?.playOsc?.(700, 880, 0.06, 'sine', 0.08, 0); } catch { /* */ }
      if (g.rules) g.rules.message = 'Pantalla Relax: canal cambiado';
      return true;
    }
    if (action.type === 'strat_screen') {
      this._paintStrategyScreen();
      if (g.rules) g.rules.message = 'Estrategias y Campeonatos Sociales de Clubes';
      try { g.audio?.playOsc?.(620, 780, 0.06, 'sine', 0.08, 0); } catch { /* */ }
      return true;
    }
    return false;
  }

  onTrigger(handIndex) {
    if (!this.active || !this.game || this.game.clubMatchActive) return false;
    const ray = this.game.rays && this.game.rays[handIndex];
    if (!ray) return false;
    ray.getWorldPosition(this._vOrigin);
    ray.getWorldQuaternion(this._qTmp);
    this._vDir.set(0, 0, -1).applyQuaternion(this._qTmp).normalize();
    this._raycaster.set(this._vOrigin, this._vDir);
    const hits = this._raycaster.intersectObjects(this._hitTargets, false);
    if (hits.length > 0 && hits[0].object.userData.clubAction) {
      return this._activateAction(hits[0].object.userData.clubAction);
    }
    // Clic directo sobre el suelo caminable = teletransporte inmediato
    if (this._vDir.y < -0.08) {
      const t = (0 - this._vOrigin.y) / this._vDir.y;
      if (t > 0.3 && t < 9.0) {
        const tx = this._vOrigin.x + this._vDir.x * t;
        const tz = this._vOrigin.z + this._vDir.z * t;
        if (this._isWalkable(tx, tz)) {
          this.teleportTo(tx, 0, tz);
          try { this.game.audio?.playOsc?.(440, 620, 0.07, 'sine', 0.09, 0); } catch { /* */ }
          return true;
        }
      }
    }
    return false;
  }

  _handleDesktopClick(ev) {
    if (!this.active || !this.game || this.game.menuOpen || this.game.clubMatchActive) return;
    if (this.game.renderer && this.game.renderer.xr && this.game.renderer.xr.isPresenting) return;
    const dom = this.game.renderer && this.game.renderer.domElement;
    if (!dom) return;
    const rect = dom.getBoundingClientRect();
    const nx = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    this._raycaster.setFromCamera({ x: nx, y: ny }, this.game.camera);
    const hits = this._raycaster.intersectObjects(this._hitTargets, false);
    if (hits.length > 0 && hits[0].object.userData.clubAction) {
      this._activateAction(hits[0].object.userData.clubAction);
    }
  }

  _updateLocomotionXR(dt) {
    const g = this.game;
    const session = g.renderer && g.renderer.xr && g.renderer.xr.getSession ? g.renderer.xr.getSession() : null;
    if (!session) {
      this._arcLine.visible = false;
      this._tpRing.visible = false;
      return;
    }

    let tpRay = null;
    let snapDir = 0;
    for (const src of session.inputSources || []) {
      const gp = src && src.gamepad;
      if (!gp || !gp.axes || gp.axes.length < 4) continue;
      const ax = gp.axes[2] || 0;
      const ay = gp.axes[3] || 0;
      if (ay < -0.55) {
        const idx = src.handedness === 'left' ? 0 : 1;
        tpRay = (g.rays && g.rays[idx]) || (g.rays && g.rays[0]) || null;
      }
      if (Math.abs(ax) > 0.65) snapDir = ax > 0 ? -1 : 1;
    }

    // Snap-turn +-30°
    if (snapDir !== 0 && !this._snapCooldown) {
      g.rig.rotation.y += snapDir * SNAP_ANGLE_RAD;
      this._snapCooldown = true;
      try { g.audio?.playOsc?.(360, 420, 0.04, 'sine', 0.05, 0); } catch { /* */ }
    } else if (snapDir === 0) {
      this._snapCooldown = false;
    }

    // Teletransporte parabolico Zero-GC
    if (tpRay) {
      this._tpActive = true;
      tpRay.getWorldPosition(this._vOrigin);
      tpRay.getWorldQuaternion(this._qTmp);
      this._vDir.set(0, 0, -1).applyQuaternion(this._qTmp).normalize();
      const speed = 5.4;
      const grav = -9.8;
      let hit = false;
      let px = this._vOrigin.x, py = this._vOrigin.y, pz = this._vOrigin.z;
      for (let i = 0; i < TELEPORT_STEPS; i++) {
        const tt = i * 0.055;
        px = this._vOrigin.x + this._vDir.x * speed * tt;
        py = this._vOrigin.y + this._vDir.y * speed * tt + 0.5 * grav * tt * tt;
        pz = this._vOrigin.z + this._vDir.z * speed * tt;
        if (py < 0) { py = 0; hit = true; }
        this._arcPos[i * 3] = px;
        this._arcPos[i * 3 + 1] = py;
        this._arcPos[i * 3 + 2] = pz;
        if (hit) {
          for (let k = i + 1; k < TELEPORT_STEPS; k++) {
            this._arcPos[k * 3] = px;
            this._arcPos[k * 3 + 1] = 0;
            this._arcPos[k * 3 + 2] = pz;
          }
          break;
        }
      }
      this._arcLine.geometry.attributes.position.needsUpdate = true;
      this._arcLine.visible = true;
      this._tpValid = hit && this._isWalkable(px, pz);
      this._tpTarget.set(px, 0.015, pz);
      this._arcLine.material.color.setHex(this._tpValid ? 0x51cf66 : 0xff6b6b);
      this._tpRing.material.color.setHex(this._tpValid ? 0x51cf66 : 0xff6b6b);
      this._tpRing.position.copy(this._tpTarget);
      this._tpRing.visible = hit;
    } else if (this._tpActive) {
      this._tpActive = false;
      this._arcLine.visible = false;
      this._tpRing.visible = false;
      if (this._tpValid) {
        this.teleportTo(this._tpTarget.x, 0, this._tpTarget.z);
        try { g.audio?.playOsc?.(440, 620, 0.07, 'sine', 0.09, 0); } catch { /* */ }
      }
      this._tpValid = false;
    }
    void dt;
  }

  _updateDesktopLocomotion(dt) {
    const g = this.game;
    if (!g || !g.rig || this._keys.size === 0) return;
    const speed = 2.6 * dt;
    if (this._keys.has('KeyQ')) g.rig.rotation.y += 1.6 * dt;
    if (this._keys.has('KeyE')) g.rig.rotation.y -= 1.6 * dt;
    let mx = 0, mz = 0;
    if (this._keys.has('KeyW') || this._keys.has('ArrowUp')) mz -= 1;
    if (this._keys.has('KeyS') || this._keys.has('ArrowDown')) mz += 1;
    if (this._keys.has('KeyA') || this._keys.has('ArrowLeft')) mx -= 1;
    if (this._keys.has('KeyD') || this._keys.has('ArrowRight')) mx += 1;
    if (mx !== 0 || mz !== 0) {
      const len = Math.hypot(mx, mz);
      mx = (mx / len) * speed;
      mz = (mz / len) * speed;
      const cos = Math.cos(g.rig.rotation.y);
      const sin = Math.sin(g.rig.rotation.y);
      const nx = g.rig.position.x + mx * cos + mz * sin;
      const nz = g.rig.position.z - mx * sin + mz * cos;
      if (this._isWalkable(nx, nz)) {
        g.rig.position.x = nx;
        g.rig.position.z = nz;
        this._seatedId = null;
      }
    }
  }

  _updateLasers() {
    const g = this.game;
    const show = this.active && !g.menuOpen && !g.clubMatchActive && g.renderer?.xr?.isPresenting;
    for (let h = 0; h < 2; h++) {
      const beam = this._laserBeams[h];
      const dot = this._laserDots[h];
      if (!show || !g.rays || !g.rays[h] || !(g.connected && g.connected[h])) {
        beam.visible = false;
        dot.visible = false;
        continue;
      }
      const ray = g.rays[h];
      ray.getWorldPosition(this._vOrigin);
      ray.getWorldQuaternion(this._qTmp);
      this._vDir.set(0, 0, -1).applyQuaternion(this._qTmp).normalize();
      this._raycaster.set(this._vOrigin, this._vDir);
      const hits = this._raycaster.intersectObjects(this._hitTargets, false);
      if (hits.length > 0) {
        const d = Math.max(0.25, hits[0].distance);
        beam.position.copy(this._vOrigin);
        beam.quaternion.copy(this._qTmp);
        beam.scale.set(1.4, 1.4, d);
        beam.visible = true;
        dot.position.copy(hits[0].point);
        dot.lookAt(this._vOrigin);
        dot.visible = true;
      } else {
        beam.visible = false;
        dot.visible = false;
      }
    }
  }

  update(dt) {
    if (!this.active) return;
    this._relaxTimer += dt;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (this.pantallaRelax && this._relaxCtx && (now - this._relaxLastDraw >= RELAX_FPS_MS)) {
      this._relaxLastDraw = now;
      this._paintRelaxFrame(this._relaxTimer);
    }

    // Pulso suave de anillos de asiento (0 allocs)
    const pulse = 0.45 + 0.25 * Math.sin(this._relaxTimer * 3.0);
    for (let i = 0; i < this._seatRings.length; i++) {
      const sr = this._seatRings[i];
      if (sr.ring && sr.ring.material) {
        sr.ring.material.opacity = (this._seatedId === sr.def.id) ? 0.95 : pulse;
      }
    }

    if (this.game && !this.game.clubMatchActive && !this.game.menuOpen) {
      if (this.game.renderer?.xr?.isPresenting) {
        this._updateLocomotionXR(dt);
      } else {
        this._updateDesktopLocomotion(dt);
      }
    } else {
      if (this._arcLine) this._arcLine.visible = false;
      if (this._tpRing) this._tpRing.visible = false;
    }
    this._updateLasers();
  }

  /** Actualiza avatares ligeros de presencia remota (hasta 9 companeros simultaneos). */
  syncPeerPositions(peers = []) {
    const capped = (Array.isArray(peers) ? peers : []).slice(0, CLUB_MAX_MEMBERS - 1);
    while (this._peerAvatars.length < capped.length) {
      const grp = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.18, 0.72, 6, 12),
        new THREE.MeshLambertMaterial({ color: 0x35c8ff }),
      );
      body.position.y = 0.85;
      grp.add(body);
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 12, 10),
        new THREE.MeshLambertMaterial({ color: 0xf4d2b6 }),
      );
      head.position.y = 1.48;
      grp.add(head);
      this._peerGroup.add(grp);
      this._peerAvatars.push(grp);
    }
    for (let i = 0; i < this._peerAvatars.length; i++) {
      const av = this._peerAvatars[i];
      if (i < capped.length && capped[i]) {
        const p = capped[i];
        av.visible = true;
        av.position.set(p.x || 0, p.y || 0, p.z || 0);
        if (Number.isFinite(p.yaw)) av.rotation.y = p.yaw;
      } else {
        av.visible = false;
      }
    }
  }

  dispose() {
    this.exit();
    if (this._logoTex) this._logoTex.dispose();
    if (this._stratTex) this._stratTex.dispose();
    if (this._relaxTex) this._relaxTex.dispose();
    for (let i = 0; i < CLUB_MAX_MEMBERS; i++) {
      if (this._memberTexs[i]) this._memberTexs[i].dispose();
      if (this._memberMats[i]) this._memberMats[i].dispose();
    }
    if (this._trophyInstanced) {
      this._trophyInstanced.geometry.dispose();
      this._trophyInstanced.material.dispose();
    }
  }
}
