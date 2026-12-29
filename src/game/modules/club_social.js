/* =====================================================================
 *  CRAZYPP · CLUB2.1 · SEDE SOCIAL INTERACTIVA «MI CLUB 3D»
 *  ---------------------------------------------------------------------
 *  Modulo compartido (espejo byte a byte en src/game/modules/club_social.js).
 *  Monta public/assets/club/CLUB.glb (optimizado Meshopt + KTX2, 2.71 MB)
 *  en su propia sede social en espacio MUNDO (clubRoot en game.scene) con:
 *   - Mesa girada 90° (clubRoot.rotation.y = Math.PI/2) PARALELA a las gradas
 *   - Dummy_Mesa centrado en mundo exacto (0, 0, tableCenterZ)
 *   - Gradas 2 niveles: 8 anclas exclusivas de espectador mirando a la mesa
 *   - Zona relax (2 sofas): 7 anclas exclusivas (4 + 3 extra) + PantallaRelax
 *   - 2 anclas de juego en ambos extremos de la mesa (ocupables 1 por jugador)
 *   - Boton 3D flotante «Partida contra máquina» / «Match vs Machine» (~50 cm sobre red)
 *   - Botones de Musica y Voz en la pared lateral del LOGO_CLUB
 *   - Dummy_P001..Dummy_P009: palas REALES del juego (sin modelos inventados)
 *   - Dummy_t001..Dummy_t048: vitrina de logros (1 InstancedMesh, 1 DC)
 *   - Player1..Player10: muro dinamico (Avatar+Marco+Bandera+Nombre+Nivel)
 *   - Iluminacion tenue por zonas + oscurecimiento de entorno SOLO en partido
 *   - Terreno + Pantalla_Estrategias
 *   - Teletransporte parabolico VR (libera asiento) + snap-turn +-30° + laser AAA-7E
 * ===================================================================== */

import * as THREE from 'three';
import { createOptimizedGLTFLoader, prepareBakedArenaScene } from './xr_native.js';

export const CLUB_MAX_MEMBERS = 10;

const CLUB_GLB_URL = 'assets/club/CLUB.glb';
const TELEPORT_STEPS = 24;
const SNAP_ANGLE_RAD = Math.PI / 6; // ±30°
const RELAX_FPS_MS = 90; // <= 11 Hz throttled canvas repaint

const DEFAULT_RACK_PADDLES = [
  { id: 'club_clasica', name: 'Pala Clásica Club', rubberFront: 0xc92a2a },
  { id: 'club_carbono', name: 'Pala Pro Carbono',  rubberFront: 0x1c7ed6 },
];

// Coordenadas locales verificadas en CLUB.glb (con clubRoot.rotation.y = +Math.PI/2,
// local (x, y, z) -> mundo (z, y, -x), Dummy_Mesa -> (0, 0, tableCenterZ)).
const BLEACHER_SEATS = [
  // Nivel 1 (altura banco ~0.451 m en CLUB.glb -> anillo visible encima)
  { id: 'grada_1_1', label: 'Grada N1-1', pos: [-2.10, 0.475, -4.15], rigY: -0.30 },
  { id: 'grada_1_2', label: 'Grada N1-2', pos: [-0.70, 0.475, -4.15], rigY: -0.30 },
  { id: 'grada_1_3', label: 'Grada N1-3', pos: [ 0.70, 0.475, -4.15], rigY: -0.30 },
  { id: 'grada_1_4', label: 'Grada N1-4', pos: [ 2.10, 0.475, -4.15], rigY: -0.30 },
  // Nivel 2 (altura banco ~0.851 m en CLUB.glb -> anillo visible encima)
  { id: 'grada_2_1', label: 'Grada N2-1', pos: [-2.10, 0.875, -4.65], rigY:  0.12 },
  { id: 'grada_2_2', label: 'Grada N2-2', pos: [-0.70, 0.875, -4.65], rigY:  0.12 },
  { id: 'grada_2_3', label: 'Grada N2-3', pos: [ 0.70, 0.875, -4.65], rigY:  0.12 },
  { id: 'grada_2_4', label: 'Grada N2-4', pos: [ 2.10, 0.875, -4.65], rigY:  0.12 },
];

// Zona Relax: 6 plazas sobre cojines (maxY=0.588 m -> y=0.615 m, despejadas de reposabrazos)
const SOFA_SEATS = [
  { id: 'sofa_n_1', label: 'Sofá Norte 1', pos: [-5.45, 0.615, 1.72], rigY: -0.25, lookLocal: [-6.94, 2.2, 2.95] },
  { id: 'sofa_n_2', label: 'Sofá Norte 2', pos: [-4.68, 0.615, 1.72], rigY: -0.25, lookLocal: [-6.94, 2.2, 2.95] },
  { id: 'sofa_n_3', label: 'Sofá Norte 3', pos: [-3.91, 0.615, 1.72], rigY: -0.25, lookLocal: [-6.94, 2.2, 2.95] },
  { id: 'sofa_s_1', label: 'Sofá Sur 1',   pos: [-5.45, 0.615, 4.13], rigY: -0.25, lookLocal: [-6.94, 2.2, 2.95] },
  { id: 'sofa_s_2', label: 'Sofá Sur 2',   pos: [-4.68, 0.615, 4.13], rigY: -0.25, lookLocal: [-6.94, 2.2, 2.95] },
  { id: 'sofa_s_3', label: 'Sofá Sur 3',   pos: [-3.91, 0.615, 4.13], rigY: -0.25, lookLocal: [-6.94, 2.2, 2.95] },
];

// Extremos de la mesa girada 90° (Dummy_Mesa en local (0, 0, -1.5))
const MATCH_ANCHORS = [
  { id: 'mesa_a', label: 'Lado A', side: 'a', pos: [-1.60, 0.025, -1.50], rigY: 0 },
  { id: 'mesa_b', label: 'Lado B', side: 'b', pos: [ 1.60, 0.025, -1.50], rigY: 0 },
];

// Espejo de Avatar 3D en la pared +X libre (local z in [-4.5, -2.1], 0 vertices de muebles)
const MIRROR_SEATS = [
  { id: 'espejo', label: 'Espejo Avatar', pos: [5.05, 0.025, -3.35], rigY: 0, lookLocal: [6.88, 1.55, -3.35] },
];

// Ancla de posicion frente a la Mesa de Estrategia / Terreno de Conquista (local 4.532, 0.808, 2.703)
const STRATEGY_SEATS = [
  { id: 'estrategia', label: 'Mesa de Estrategia', pos: [4.53, 0.025, 1.05], rigY: 0, lookLocal: [4.53, 0.85, 2.70] },
];

const CONQUEST_STORAGE_KEY = 'pp_club_conquest_layout_v1';
const CONQUEST_ALLY_LIMITS = { minX: -0.56, maxX: 0.56, minZ: -0.84, maxZ: -0.10 };
const CONQUEST_RING_RADIUS = 2.35;
const CONQUEST_ZONE_ENTER = 2.40;
const CONQUEST_ZONE_EXIT = 2.55;

const VOLUMETRIC_FOG_VERT = /* glsl */ `
  uniform vec3 uBoxSize;
  uniform mat4 uInvModel;
  varying vec3 vLocalPos;
  varying vec3 vLocalCam;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vLocalPos = position / uBoxSize;
    vLocalCam = (uInvModel * vec4(cameraPosition, 1.0)).xyz / uBoxSize;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const VOLUMETRIC_FOG_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uDensity;
  varying vec3 vLocalPos;
  varying vec3 vLocalCam;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
    return mix(
      mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
      mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
      f.z
    );
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.52;
    v += a * noise3(p); p = p * 2.04 + vec3(1.7, 9.2, 3.4); a *= 0.5;
    v += a * noise3(p); p = p * 2.03 + vec3(8.3, 2.8, 5.1); a *= 0.5;
    v += a * noise3(p);
    return v;
  }

  float sampleCloud(vec3 p) {
    // p en [-0.5, 0.5]^3
    vec3 drift = vec3(uTime * 0.08, -uTime * 0.025, uTime * 0.05);
    vec3 q = p * vec3(4.2, 3.4, 3.8) + drift;
    float n = fbm3(q);
    float nBillow = noise3(p * vec3(2.8, 1.6, 2.6) - drift * 0.65);

    // Bordes laterales organicos (sin paredes rectas de caja)
    float edgePadX = 0.14 + 0.11 * (nBillow - 0.5);
    float edgePadZ = 0.14 + 0.11 * (n - 0.5);
    float fx = 1.0 - smoothstep(0.5 - edgePadX, 0.495, abs(p.x));
    float fz = 1.0 - smoothstep(0.5 - edgePadZ, 0.495, abs(p.z));

    // Cresta superior de nubes ondulada + base densa pegada al tablero
    float topH = 0.10 + 0.34 * nBillow + 0.10 * (n - 0.5);
    float fyTop = 1.0 - smoothstep(topH - 0.24, topH + 0.08, p.y);
    float fyBot = smoothstep(-0.50, -0.40, p.y);
    float baseDense = 1.0 - smoothstep(-0.42, -0.02, p.y);

    float hull = fx * fz * fyTop * fyBot;
    float billow = smoothstep(0.28, 0.78, n + 0.36 * nBillow - max(0.0, p.y + 0.15) * 0.75);
    float d = hull * mix(billow, 1.0, baseDense * 0.85);
    return clamp(d * uDensity, 0.0, 1.0);
  }

  void main() {
    vec3 ro = vLocalCam;
    vec3 rd = normalize(vLocalPos - vLocalCam);
    vec3 invRd = 1.0 / (rd + vec3(1e-6));
    vec3 t0 = (vec3(-0.5) - ro) * invRd;
    vec3 t1 = (vec3(0.5) - ro) * invRd;
    vec3 tmin = min(t0, t1);
    vec3 tmax = max(t0, t1);
    float tNear = max(max(tmin.x, tmin.y), tmin.z);
    float tFar = min(min(tmax.x, tmax.y), tmax.z);
    tNear = max(tNear, 0.0);
    if (tFar <= tNear) discard;

    // Interleaved Gradient Noise para eliminar bandas de corte entre pasos
    float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    const int STEPS = 14;
    float segLen = tFar - tNear;
    float dt = segLen / float(STEPS);
    float t = tNear + dt * ign;

    vec3 colTop = vec3(0.86, 0.90, 0.97);
    vec3 colMid = vec3(0.50, 0.57, 0.70);
    vec3 colBot = vec3(0.22, 0.27, 0.38);
    vec3 colArcane = vec3(0.38, 0.68, 0.92);

    vec3 accCol = vec3(0.0);
    float accA = 0.0;

    for (int i = 0; i < STEPS; i++) {
      vec3 p = ro + rd * t;
      float d = sampleCloud(p);
      if (d > 0.008) {
        // Sombreado propio direccional economico (1 muestra hacia arriba-atras)
        float dLit = sampleCloud(p + vec3(0.0, 0.16, -0.05));
        float lit = clamp(exp(-dLit * 2.2) * (0.58 + 0.55 * (p.y + 0.5)), 0.0, 1.0);
        float hMix = smoothstep(-0.45, 0.35, p.y);
        vec3 baseCol = mix(colBot, mix(colMid, colTop, lit), hMix);
        // Sutil halo arcano en el borde frontal hacia territorio aliado
        float frontGlow = (1.0 - smoothstep(-0.48, -0.22, p.z)) * smoothstep(-0.35, 0.25, p.y);
        baseCol = mix(baseCol, colArcane, frontGlow * 0.22);

        float stepA = 1.0 - exp(-d * dt * 7.8);
        accCol += (1.0 - accA) * baseCol * stepA;
        accA += (1.0 - accA) * stepA;
        if (accA > 0.975) break;
      }
      t += dt;
    }

    if (accA < 0.01) discard;
    gl_FragColor = vec4(accCol, clamp(accA, 0.0, 0.985));
  }
`;

const DEFAULT_ALLY_LAYOUT = [
  { id: 'ally_bastion', type: 'bastion', x: -0.22, z: -0.64, assetSlot: 'club_fort_bastion_ally' },
  { id: 'ally_tower_1', type: 'tower',   x: -0.46, z: -0.38, assetSlot: 'club_fort_tower_ally_1' },
  { id: 'ally_tower_2', type: 'tower',   x:  0.46, z: -0.38, assetSlot: 'club_fort_tower_ally_2' },
  { id: 'ally_tower_3', type: 'tower',   x:  0.24, z: -0.64, assetSlot: 'club_fort_tower_ally_3' },
  { id: 'ally_wall_1',  type: 'wall',    x: -0.18, z: -0.22, assetSlot: 'club_fort_wall_ally_1' },
  { id: 'ally_wall_2',  type: 'wall',    x:  0.22, z: -0.22, assetSlot: 'club_fort_wall_ally_2' },
];

const DEFAULT_RIVAL_LAYOUT = [
  { id: 'rival_bastion', type: 'bastion', x:  0.22, z: 0.64, assetSlot: 'club_fort_bastion_rival' },
  { id: 'rival_tower_1', type: 'tower',   x:  0.46, z: 0.38, assetSlot: 'club_fort_tower_rival_1' },
  { id: 'rival_tower_2', type: 'tower',   x: -0.46, z: 0.38, assetSlot: 'club_fort_tower_rival_2' },
  { id: 'rival_tower_3', type: 'tower',   x: -0.24, z: 0.64, assetSlot: 'club_fort_tower_rival_3' },
  { id: 'rival_wall_1',  type: 'wall',    x:  0.18, z: 0.22, assetSlot: 'club_fort_wall_rival_1' },
  { id: 'rival_wall_2',  type: 'wall',    x: -0.22, z: 0.22, assetSlot: 'club_fort_wall_rival_2' },
];

const CLUB_LEGACY_CREST_MAP = {
  shield: 'club1',
  flame: 'club3',
  crown: 'club1',
  zap: 'club5',
  trophy: 'club4',
  star: 'club2',
};

function _resolveClubInsigniaId(icon) {
  const s = String(icon || '').trim().toLowerCase();
  if (/^club([1-9]|1[0-6])$/.test(s)) return s;
  return CLUB_LEGACY_CREST_MAP[s] || 'club1';
}

function _resolveClubDivision(div) {
  const n = Math.round(Number(div));
  return (n >= 1 && n <= 5) ? n : 5;
}

const DEFAULT_CLUB_INFO = {
  id: 'club-local',
  slug: 'crazypp-club',
  name: 'CRAZY PP CLUB',
  tag: 'CPP',
  motto: 'Entrena · Compite · Conquista',
  crestIcon: 'club1',
  division: 5,
  language: '',
  minLevel: 0,
  primaryColor: '#123a6d',
  accentColor: '#ffd257',
  news: [
    'Bienvenidos a la sede oficial 3D del Club',
    'Pulsa el botón sobre la mesa para jugar',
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
  return Math.atan2(-(toX - fromX), -(toZ - fromZ));
}

function _getLang() {
  try {
    return (typeof window !== 'undefined' && (window.__ppLang === 'en' || localStorage.getItem('pp_lang') === 'en')) ? 'en' : 'es';
  } catch {
    return 'es';
  }
}

export class ClubSocialScene {
  constructor(game) {
    this.game = game;
    this.root = new THREE.Group();
    this.root.name = 'ppClubSocialRoot';
    this.root.visible = false;

    const tz = (game && game.tableCenterZ != null) ? game.tableCenterZ : -1.6;
    this._tableCenterZ = tz;
    this._tableTopY = (game && game.tableTopY != null) ? game.tableTopY : 0.76;
    // Mesa girada 90° respecto al Club para quedar PARALELA a las gradas
    this.root.rotation.y = Math.PI / 2;
    // Dummy_Mesa local (0, 0, -1.5) bajo rotation.y=+90° -> (-1.5, 0, 0)
    // Posicion (1.5, 0, tableCenterZ) -> Dummy_Mesa cae exacto en (0, 0, tableCenterZ)
    this.root.position.set(1.5, 0, tz);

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

    // Iluminacion por zonas (0 PointLight/SpotLight dinamicas)
    this._archMats = [];
    this._whiteEmissiveMats = [];
    this._zoneGlowTex = null;
    this._zoneLights = {};
    this._matchFocus = false;

    // Estado de miembros (1..10)
    this.members = new Array(CLUB_MAX_MEMBERS).fill(null);
    this._memberMats = new Array(CLUB_MAX_MEMBERS).fill(null);
    this._memberTexs = new Array(CLUB_MAX_MEMBERS).fill(null);

    // Anclas interactivas y ocupacion exclusiva
    this.interactiveGroup = new THREE.Group();
    this.interactiveGroup.name = 'ppClubInteractives';
    this.root.add(this.interactiveGroup);
    this._hitTargets = [];
    this._visTargetsScratch = [];
    this._hoveredHit = null;
    this._seatRings = [];
    this._seatOccupancy = new Map(); // seatId -> playerId ('local' u otro)
    this._seatedId = null;
    this._paddleMeshes = [];
    this._customPaddles = {};
    this._equippedSlot = 1;

    // Boton flotante 3D «Partida contra máquina» (sobre la red, en game.scene)
    this._vsAiBtn = null;
    this._vsAiTex = null;
    this._vsAiCv = null;

    // Botones laterales Musica y Voz (en la pared de LOGO_CLUB)
    this._wallMusBtn = null;
    this._wallVozBtn = null;
    this._wallMusTexOn = null;
    this._wallMusTexOff = null;
    this._wallVozTexOn = null;
    this._wallVozTexOff = null;
    this._lastWallMusMute = null;
    this._lastWallVoice = null;

    // Logros (1 solo InstancedMesh = 1 draw call para hasta 48 trofeos)
    this._trophyInstanced = null;
    this._unlockedTrophies = new Set([1, 2, 3, 4, 5, 6]);

    // Estandartes de guerra 3D en el tablero (Poste + Estandarte dinamico con insignia)
    this._bannerMixers = [];
    this._allyBannerMixer = null;
    this._rivalBannerMixer = null;
    this._allyBannerMesh = null;
    this._rivalBannerMesh = null;
    this._allyBannerTex = null;
    this._rivalBannerTex = null;
    this._allyBannerGen = 0;
    this._rivalBannerGen = 0;
    this._rivalCrestIcon = 'club2';

    // Conquista social sobre Terreno (grabbable + niebla volumetrica + horario Madrid + proximidad)
    this.conquestBoard = {
      mesh: null,
      center: new THREE.Vector3(4.532, 0.8076, 2.703),
      surfaceY: 0.8076,
      sizeX: 1.338,
      sizeZ: 1.903,
      piecesGroup: null,
      allyGroup: null,
      rivalGroup: null,
      allyMeshes: [],
      allyLayout: this._loadConquestLayout(),
      frontierMesh: null,
      fogGroup: null,
      fogBaseMesh: null,
      fogBaseTex: null,
      fogVolumeMesh: null,
      fogVolumeMat: null,
      zoneRingMesh: null,
      zoneRingTex: null,
      placeRing: null,
      hitPlane: null,
    };
    this._fogInvMat = new THREE.Matrix4();
    this._conquestPhaseOverride = null;
    this._conquestLastPhase = 'prep';
    this._conquestNear = false;
    this._conquestZoneFade = 0;
    this._conquestFogT = 0;
    this._conquestDrag = null; // { mesh, def, mode: 'vr'|'gesture'|'desktop', hand: 0|1, valid: true }
    this._conquestMatAlly = null;
    this._conquestMatRival = null;
    this._conquestMatWarn = null;
    this._conquestGeoBastion = null;
    this._conquestGeoTower = null;
    this._conquestGeoWall = null;
    this._conquestGeoBase = null;
    this._conquestPlaneTmp = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._conquestHitTmp = new THREE.Vector3();
    this._conquestGrabPrev = [false, false];

    // Pantallas dinamicas
    this._logoTex = null;
    this._logoLoadGen = 0;
    this._clubNameMesh = null;
    this._clubNameTex = null;
    this._stratTex = null;
    this._relaxCanvas = null;
    this._relaxCtx = null;
    this._relaxTex = null;
    this._relaxChannel = 0;
    this._relaxTimer = 0;
    this._relaxLastDraw = 0;

    // Espejo interactivo de Avatar 3D (pared +X libre, 0 render targets, 5 planos de recorte + IK 2 huesos)
    this._mirrorGroup = null;
    this._mirrorAvatarRoot = null;
    this._mirrorModel = null;
    this._mirrorSkinId = null;
    this._mirrorLoading = false;
    this._mirrorBones = null;
    this._mirrorTargetH = 1.68;
    this._mirrorActivated = false;
    this._mirrorClipPlanes = null;
    this._prevLocalClip = false;
    this._mirrorHeaderCv = null;
    this._mirrorHeaderTex = null;
    this._mirrorBgTex = null;
    this._mirrorGlassTex = null;
    this._mirrorFrameMats = [];
    this._mirrorCheckT = 0;
    this._mirrorCatWait = false;
    this._mirrorCatDone = false;
    this._mirrorSmooth = {
      init: false,
      pitch: 0, yaw: 0, roll: 0,
      rWrist: new THREE.Vector3(),
      lWrist: new THREE.Vector3(),
      rQuat: new THREE.Quaternion(),
      lQuat: new THREE.Quaternion(),
      hasR: false,
      hasL: false,
    };
    this._handGestures = {
      left:  { trigger: 0, grip: 0, thumbTouch: 0, thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0, pose: 'open', grabbing: false, pinching: false, pointing: false },
      right: { trigger: 0, grip: 0, thumbTouch: 0, thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0, pose: 'open', grabbing: false, pinching: false, pointing: false },
    };
    this._handGestureOverrides = { left: null, right: null };

    // Presencia remota adaptativa (Bloque 3: hasta 9 companeros, LOD0/LOD1)
    this._peerSlots = [];
    this._peerLod1BodyGeo = null;
    this._peerLod1HeadGeo = null;
    this._peerLod1BodyMat = null;
    this._peerLod1HeadMat = null;
    this._peerGroup = new THREE.Group();
    this._peerGroup.name = 'ppClubPeers';
    this.root.add(this._peerGroup);
    this._localPoseOut = {
      x: 0, y: 0, z: 0, yaw: 0, headY: 1.6, seatId: null, inMatch: false, avatar3dId: 'maquina', displayName: 'Jugador',
    };

    // Stream SSE opcional del Hub (presencia, muro y chat en vivo)
    this._clubStream = null;
    this._clubStreamSlug = '';

    // Chat sincronizado Hub <-> VR (0 DC cerrado, 1 DC abierto)
    this._chatOpen = false;
    this._chatChannel = 'general';
    this._chatMessages = [];
    this._chatScroll = 0;
    this._chatDraft = '';
    this._chatUnread = 0;
    this._chatSseConnected = false;
    this._chatPollTimer = null;
    this._chatStatus = '';
    this._chatBtnMesh = null;
    this._chatBtnCv = null;
    this._chatBtnTex = null;
    this._chatMsgIcon = null;
    this._chatPanelMesh = null;
    this._chatPanelCv = null;
    this._chatPanelTex = null;
    this._chatRects = [];
    this._chatHoverRect = -1;
    this._chatVoiceRec = null;
    this._chatListening = false;
    this._chatLastReadKey = 'pp_club_last_read_v1';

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

    // Temporales Zero-GC
    this._raycaster = new THREE.Raycaster();
    this._vOrigin = new THREE.Vector3();
    this._vDir = new THREE.Vector3();
    this._vTmp1 = new THREE.Vector3();
    this._vTmp2 = new THREE.Vector3();
    this._vTmp3 = new THREE.Vector3();
    this._qTmp = new THREE.Quaternion();
    this._qTmp2 = new THREE.Quaternion();
    this._qDeltaTmp = new THREE.Quaternion();
    this._eTmp = new THREE.Euler(0, 0, 0, 'YXZ');
    this._matDummy = new THREE.Object3D();
    // Temporales Zero-GC para IK de 2 huesos y reflexión óptica 1:1 en el espejo
    this._vIkA = new THREE.Vector3();
    this._vIkB = new THREE.Vector3();
    this._vIkC = new THREE.Vector3();
    this._vIkElbow = new THREE.Vector3();
    this._vIkWrist = new THREE.Vector3();
    this._vIkShoulder = new THREE.Vector3();
    this._vIkPole = new THREE.Vector3();
    this._vIkDir = new THREE.Vector3();
    this._vIkRestDir = new THREE.Vector3();
    this._qIk1 = new THREE.Quaternion();
    this._qIk2 = new THREE.Quaternion();
    this._qIk3 = new THREE.Quaternion();
    this._qFaceMirrorInv = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
    this._mIk1 = new THREE.Matrix4();
    this._mIk2 = new THREE.Matrix4();
    this._mIk3 = new THREE.Matrix4();
    this._mIk4 = new THREE.Matrix4();
    this._vIkLocal1 = new THREE.Vector3();
    this._vIkLocal2 = new THREE.Vector3();
    this._vIkLocal3 = new THREE.Vector3();
    this._vHandFwd = new THREE.Vector3();
    this._vHandUp = new THREE.Vector3();
    this._vHandRight = new THREE.Vector3();
    this._qHand1 = new THREE.Quaternion();
    this._qHand2 = new THREE.Quaternion();
    this._mHand1 = new THREE.Matrix4();
    this._mHand2 = new THREE.Matrix4();

    // Controles 2D escritorio
    this._keys = new Set();
    this._desktopBound = false;
    this._onKeyDown = (e) => {
      if (!this.active) return;
      if (this._chatOpen) {
        if (e.key === 'Escape') { this.closeChat(); e.preventDefault(); return; }
        if (e.key === 'Enter') { void this._sendChatMessage(this._chatDraft); e.preventDefault(); return; }
        if (e.key === 'Backspace') { this._chatDraft = this._chatDraft.slice(0, -1); this._paintChatPanel(); e.preventDefault(); return; }
        if (e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          if (this._chatDraft.length < 240) {
            this._chatDraft += e.key;
            this._paintChatPanel();
          }
          e.preventDefault();
          return;
        }
        return;
      }
      this._keys.add(e.code);
    };
    this._onKeyUp = (e) => { this._keys.delete(e.code); };
    this._onPointerDown = (e) => this._handleDesktopClick(e);
    this._onPointerMove = (e) => this._handleDesktopHover(e);

    if (game && game.scene) {
      game.scene.add(this.root);
    }
    this._buildLocomotionVisuals();
    this._buildVsAiButton();
  }

  _buildLocomotionVisuals() {
    const g = this.game;
    if (!g || !g.scene) return;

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

  /** Boton 3D flotante ~50 cm sobre la red: «Partida contra máquina» / «Match vs Machine». */
  _buildVsAiButton() {
    const g = this.game;
    if (!g || !g.scene) return;
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 128;
    this._vsAiCv = cv;
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.anisotropy = 4;
    this._vsAiTex = tex;

    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, side: THREE.FrontSide, depthTest: false, depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.19), mat);
    mesh.name = 'clubVsAiBtn';
    mesh.position.set(0, this._tableTopY + 0.50, this._tableCenterZ);
    mesh.renderOrder = 9991;
    mesh.visible = false;
    mesh.userData.clubAction = { type: 'vs_ai', label: 'Partida contra máquina' };
    g.scene.add(mesh);
    this._vsAiBtn = mesh;
    this._hitTargets.push(mesh);
    this._paintVsAiButton();
  }

  _syncVsAiButton() {
    if (!this._vsAiBtn) return;
    const inTableSeat = (this._seatedId === 'mesa_a' || this._seatedId === 'mesa_b');
    const show = !!(this.active && inTableSeat && this.game && !this.game.clubMatchActive);
    this._vsAiBtn.visible = show;
    if (show) {
      this._vsAiBtn.rotation.set(0, this._seatedId === 'mesa_b' ? Math.PI : 0, 0);
    }
  }

  _paintVsAiButton() {
    const cv = this._vsAiCv;
    if (!cv || !this._vsAiTex) return;
    const c = cv.getContext('2d');
    const en = _getLang() === 'en';
    const label = en ? 'Match vs Machine' : 'Partida contra máquina';
    c.clearRect(0, 0, 512, 128);
    _drawRoundedRect(c, 8, 10, 496, 108, 28);
    const gr = c.createLinearGradient(0, 10, 0, 118);
    gr.addColorStop(0, '#166b8f');
    gr.addColorStop(1, '#0b3a54');
    c.fillStyle = gr;
    c.fill();
    c.lineWidth = 6;
    c.strokeStyle = '#ffd257';
    c.stroke();
    c.fillStyle = '#ffffff';
    c.font = '800 34px Outfit, system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(label, 256, 66);
    this._vsAiTex.needsUpdate = true;
  }

  /** Actualiza textos dinamicos del Club cuando cambia el idioma del juego. */
  refreshLanguage() {
    this._paintVsAiButton();
    this._paintMirrorHeader();
    this._updateClubNamePlaque();
    this._paintStrategyScreen();
    if (this._relaxCtx) this._paintRelaxFrame(this._relaxTimer);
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
              this._buildZoneGlows();
              this._buildInteractives();
              this._buildWallAudioButtons();
              this._buildAvatarMirror();
              this._buildTrophyShelf();
              this._buildConquestBoard();
              this._applyDefaultClubState();
              this.setMatchFocus(this._matchFocus);
              this._syncMirrorAvatar();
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
    this._archMats = [];
    this._whiteEmissiveMats = [];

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

      if (/^Player([1-9]|10)$/.test(nm) && !this._defaultPlayerMat) {
        this._defaultPlayerMat = old.clone();
        this._defaultPlayerMat.alphaTest = 0.5;
        this._defaultPlayerMat.transparent = false;
      }

      // AAA-4 + iluminacion arquitectonica natural (sin saturar ni contrastar en exceso)
      if (old.type === 'MeshStandardMaterial' && mName !== 'Pantalla' && mName !== 'Terreno') {
        const isWhite = mName === 'blanco';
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
        o.material = lam;
        if (!MASKAS[mName]) this._archMats.push(lam);
        if (isWhite) this._whiteEmissiveMats.push(lam);
      } else if (old.type === 'MeshStandardMaterial' && mName === 'Terreno') {
        old.roughness = 0.84;
        old.metalness = 0.04;
        old.color.setHex(0xd2cfc8);
        old.envMapIntensity = 0.45;
        this._archMats.push(old);
      }
      o.castShadow = false;
      o.receiveShadow = false;
    });

    // Colocar Dummy_Mesa exactamente en (0, 0, tableCenterZ) con clubRoot girado +90°
    if (this.dummyMesa) {
      const mx = this.dummyMesa.position.x;
      const my = this.dummyMesa.position.y;
      const mz = this.dummyMesa.position.z;
      this.root.position.set(-mz, -my, this._tableCenterZ + mx);
    }
    this.root.updateMatrixWorld(true);

    if (this.pantallaRelax) {
      this.pantallaRelax.userData.clubAction = { type: 'relax_screen', label: 'Cambiar canal · Pantalla Relax' };
      this._hitTargets.push(this.pantallaRelax);
    }
    if (this.pantallaEstrategias) {
      this.pantallaEstrategias.userData.clubAction = { type: 'strat_screen', label: 'Campeonatos de Clubes' };
      this._hitTargets.push(this.pantallaEstrategias);
    }
  }

  /** Pools de luz ambiental por zonas (1 sola textura radial 64x64, 0 PointLights). */
  _buildZoneGlows() {
    if (!this._zoneGlowTex) {
      const cv = document.createElement('canvas');
      cv.width = 64; cv.height = 64;
      const c = cv.getContext('2d');
      const gr = c.createRadialGradient(32, 32, 2, 32, 32, 31);
      gr.addColorStop(0.0, 'rgba(255,255,255,0.95)');
      gr.addColorStop(0.45, 'rgba(255,255,255,0.38)');
      gr.addColorStop(1.0, 'rgba(255,255,255,0.0)');
      c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      this._zoneGlowTex = tex;
    }

    const mkPool = (name, x, y, z, rx, rz, color, op, rotX = -Math.PI / 2, rotY = 0) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(rx, rz),
        new THREE.MeshBasicMaterial({
          map: this._zoneGlowTex, color, transparent: true, opacity: op,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        }),
      );
      m.name = 'clubZoneGlow_' + name;
      m.position.set(x, y, z);
      m.rotation.set(rotX, rotY, 0);
      m.renderOrder = 1;
      this.root.add(m);
      this._zoneLights[name] = { mesh: m, baseOpacity: op };
    };

    // 5 zonas iluminadas de forma muy sutil y natural (evita aspecto artificial saturado)
    mkPool('game',     0.00, 0.015, -1.50, 4.6, 3.8, 0xeef3f8, 0.09);
    mkPool('relax',   -4.70, 0.015,  2.85, 4.2, 4.2, 0xf2ece2, 0.08);
    mkPool('strategy', 4.53, 0.015,  2.70, 3.4, 3.4, 0xe8eef5, 0.07);
    mkPool('trophies', 0.00, 2.70,   6.62, 5.2, 3.0, 0xf2ece2, 0.06, 0, Math.PI);
    mkPool('paddles', -4.95, 1.62,  -4.62, 2.8, 2.2, 0xf2ece2, 0.06, 0, 0);
  }

  /** Oscurece el entorno del club para los jugadores en partido (los espectadores no lo llaman). */
  setMatchFocus(on) {
    this._matchFocus = !!on;
    const archHex = on ? 0x40444d : 0xd4d0ca;
    for (const m of this._archMats) {
      if (m && m.color) m.color.setHex(archHex);
    }
    for (const m of this._whiteEmissiveMats) {
      if (m) m.emissiveIntensity = on ? 0.05 : 0.22;
    }
    for (const [k, z] of Object.entries(this._zoneLights)) {
      if (!z || !z.mesh || !z.mesh.material) continue;
      if (k === 'game') {
        z.mesh.material.opacity = on ? 0.22 : z.baseOpacity;
      } else {
        z.mesh.material.opacity = on ? z.baseOpacity * 0.25 : z.baseOpacity;
      }
    }
  }

  /** Sistema de ocupacion exclusiva de circulos/asientos. */
  occupySeat(seatId, playerId = 'local') {
    if (!seatId) return false;
    const holder = this._seatOccupancy.get(seatId);
    if (holder && holder !== playerId) return false;
    this.releaseSeat(playerId);
    this._seatOccupancy.set(seatId, playerId);
    if (playerId === 'local') {
      this._seatedId = seatId;
      this._syncVsAiButton();
    }
    return true;
  }

  releaseSeat(playerId = 'local') {
    for (const [sid, pid] of this._seatOccupancy.entries()) {
      if (pid === playerId) this._seatOccupancy.delete(sid);
    }
    if (playerId === 'local') {
      this._seatedId = null;
      this._syncVsAiButton();
      if (this.game && typeof this.game.updateClubScoreboardLayout === 'function') {
        this.game.updateClubScoreboardLayout();
      }
    }
  }

  /** Hook para sala social multijugador: si un rival abandona, termina la partida PvP. */
  onRemotePlayerLeft(playerId) {
    this.releaseSeat(playerId);
    if (this.game && this.game.inClub && this.game.clubMatchActive && this.game.clubMatchKind === 'pvp') {
      if (typeof this.game.stopClubMatch === 'function') this.game.stopClubMatch();
    }
  }

  isSeatOccupied(seatId, ignorePlayerId = 'local') {
    const holder = this._seatOccupancy.get(seatId);
    return !!(holder && holder !== ignorePlayerId);
  }

  _buildInteractives() {
    this.interactiveGroup.clear();
    this._seatRings = [];
    this._paddleMeshes = [];
    // Preservar hit targets de pantallas + boton vs AI
    this._hitTargets = [];
    if (this._vsAiBtn) this._hitTargets.push(this._vsAiBtn);
    if (this.pantallaRelax) this._hitTargets.push(this.pantallaRelax);
    if (this.pantallaEstrategias) this._hitTargets.push(this.pantallaEstrategias);

    const ringGeo = new THREE.RingGeometry(0.16, 0.25, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const discGeo = new THREE.CircleGeometry(0.16, 24);
    discGeo.rotateX(-Math.PI / 2);
    const hitGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.26, 12);
    const invisibleMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.0, depthWrite: false });

    const addSeat = (def, kind, colorHex) => {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, mat);
      ring.position.set(def.pos[0], def.pos[1], def.pos[2]);
      ring.renderOrder = 69;
      this.interactiveGroup.add(ring);

      const discMat = new THREE.MeshBasicMaterial({
        color: colorHex, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false,
      });
      const disc = new THREE.Mesh(discGeo, discMat);
      disc.position.set(def.pos[0], def.pos[1] + 0.002, def.pos[2]);
      disc.renderOrder = 69;
      this.interactiveGroup.add(disc);

      const hit = new THREE.Mesh(hitGeo, invisibleMat);
      hit.position.set(def.pos[0], def.pos[1] + 0.10, def.pos[2]);
      hit.userData.clubAction = { type: 'seat', kind, def, ring };
      this.interactiveGroup.add(hit);
      this._hitTargets.push(hit);
      this._seatRings.push({ ring, disc, hit, baseColor: colorHex, def, kind });
    };

    for (const s of BLEACHER_SEATS) addSeat(s, 'grada', 0x35c8ff);
    for (const s of SOFA_SEATS) addSeat(s, 'sofa', 0xffd257);
    for (const m of MATCH_ANCHORS) addSeat(m, 'mesa', 0x51cf66);
    for (const e of MIRROR_SEATS) addSeat(e, 'espejo', 0xb197fc);
    for (const st of STRATEGY_SEATS) addSeat(st, 'estrategia', 0x7fd4e8);

    // Estanteria Dummy_P001..Dummy_P009 con las PALAS REALES del juego (sin modelos inventados)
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
        let realVis = null;
        if (this.game && typeof this.game.createClubPaddleVisual === 'function') {
          try { realVis = this.game.createClubPaddleVisual(pDef); } catch { realVis = null; }
        }
        if (realVis) {
          realVis.position.set(0, 0.02, 0);
          realVis.rotation.set(0, 0, 0);
          holder.add(realVis);
        }
        const hit = new THREE.Mesh(hitGeo, invisibleMat);
        hit.scale.set(0.55, 1.15, 0.42);
        hit.position.y = 0.08;
        hit.userData.clubAction = { type: 'paddle', slot: i + 1, def: pDef, holder };
        holder.add(hit);
        this._hitTargets.push(hit);
        this._paddleMeshes.push({ slot: i + 1, holder, def: pDef, vis: realVis });
      } else {
        const emptyRing = new THREE.Mesh(slotGeo, slotMat);
        emptyRing.position.y = 0.05;
        holder.add(emptyRing);
      }
    }
  }

  _buildWallAudioButtons() {
    const makeTex = (kind, mute) => {
      const cv = document.createElement('canvas');
      cv.width = 256; cv.height = 256;
      const c = cv.getContext('2d');
      c.scale(2, 2);
      c.beginPath(); c.arc(64, 64, 58, 0, Math.PI * 2);
      c.fillStyle = mute ? 'rgba(20,26,36,0.88)' : (kind === 'mus' ? 'rgba(23,78,130,0.88)' : 'rgba(20,110,74,0.88)');
      c.fill();
      c.lineWidth = 7;
      c.strokeStyle = mute ? 'rgba(150,160,175,0.95)' : (kind === 'mus' ? 'rgba(73,144,232,0.95)' : 'rgba(88,205,148,0.95)');
      c.stroke();
      c.fillStyle = '#ffffff';
      if (kind === 'mus') {
        c.beginPath();
        c.moveTo(38, 54); c.lineTo(52, 54); c.lineTo(66, 40);
        c.lineTo(66, 88); c.lineTo(52, 74); c.lineTo(38, 74);
        c.closePath(); c.fill();
        if (!mute) {
          c.strokeStyle = '#ffffff'; c.lineWidth = 6;
          c.beginPath(); c.arc(70, 64, 14, -0.9, 0.9); c.stroke();
          c.beginPath(); c.arc(70, 64, 24, -0.8, 0.8); c.stroke();
        }
      } else {
        c.beginPath(); c.arc(50, 42, 14, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.moveTo(26, 92);
        c.bezierCurveTo(28, 68, 38, 60, 50, 60);
        c.bezierCurveTo(62, 60, 72, 68, 74, 92);
        c.closePath(); c.fill();
        if (!mute) {
          c.strokeStyle = '#ffffff'; c.lineWidth = 5;
          c.beginPath(); c.arc(71, 44, 9, -0.85, 0.85); c.stroke();
          c.beginPath(); c.arc(71, 44, 17, -0.8, 0.8); c.stroke();
        }
      }
      if (mute) {
        c.strokeStyle = '#ff5a4a'; c.lineWidth = 9;
        c.beginPath(); c.moveTo(30, 30); c.lineTo(98, 98); c.stroke();
      }
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.anisotropy = 4;
      const im = new Image();
      im.onload = () => {
        try {
          const c2 = cv.getContext('2d');
          c2.setTransform(1, 0, 0, 1, 0, 0);
          c2.clearRect(0, 0, 256, 256);
          c2.drawImage(im, 0, 0, 256, 256);
          tex.needsUpdate = true;
        } catch { /* fallback vectorial */ }
      };
      im.src = kind === 'mus'
        ? (mute ? 'assets/externos/ico_musica_mute.png' : 'assets/externos/ico_musica.png')
        : (mute ? 'assets/externos/ico_voz_mute.png' : 'assets/externos/ico_voz.png');
      return tex;
    };

    this._wallMusTexOn = makeTex('mus', false);
    this._wallMusTexOff = makeTex('mus', true);
    this._wallVozTexOn = makeTex('voz', false);
    this._wallVozTexOff = makeTex('voz', true);

    const g = this.game;
    const musMute = !!(g && g.audio && g.audio.hallMute);
    const vozOn = !(g && g.audio && g.audio.voice === false);

    const mkBtn = (name, x, tex, type) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(0.42, 0.42),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true }),
      );
      m.name = name;
      // Pared del LOGO_CLUB (local z = -4.74, mirando hacia +Z local = interior del club)
      m.position.set(x, 2.70, -4.72);
      m.rotation.set(0, 0, 0);
      m.renderOrder = 9991;
      m.userData.clubAction = { type };
      this.interactiveGroup.add(m);
      this._hitTargets.push(m);
      return m;
    };

    this._wallMusBtn = mkBtn('clubMusBtn', -1.85, musMute ? this._wallMusTexOff : this._wallMusTexOn, 'toggle_music');
    this._wallVozBtn = mkBtn('clubVozBtn',  1.85, vozOn ? this._wallVozTexOn : this._wallVozTexOff, 'toggle_voice');
    this._lastWallMusMute = musMute;
    this._lastWallVoice = vozOn;
    this._buildWallChatButton();
  }

  _buildWallChatButton() {
    if (!this._chatBtnCv) {
      this._chatBtnCv = document.createElement('canvas');
      this._chatBtnCv.width = 256;
      this._chatBtnCv.height = 256;
      this._chatBtnTex = new THREE.CanvasTexture(this._chatBtnCv);
      this._chatBtnTex.colorSpace = THREE.SRGBColorSpace;
      this._chatBtnTex.minFilter = THREE.LinearMipmapLinearFilter;
      this._chatBtnTex.anisotropy = 4;
    }
    if (!this._chatMsgIcon && typeof Image === 'function') {
      const im = new Image();
      im.onload = () => { this._paintWallChatButton(); };
      im.src = 'assets/club/mensaje.png';
      this._chatMsgIcon = im;
    }
    this._paintWallChatButton();
    const btn = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.46),
      new THREE.MeshBasicMaterial({ map: this._chatBtnTex, transparent: true }),
    );
    btn.name = 'clubChatBtn';
    btn.position.set(0.0, 1.55, -4.72);
    btn.rotation.set(0, 0, 0);
    btn.renderOrder = 9991;
    btn.userData.clubAction = { type: 'toggle_chat' };
    this.interactiveGroup.add(btn);
    this._hitTargets.push(btn);
    this._chatBtnMesh = btn;
  }

  _paintWallChatButton() {
    if (!this._chatBtnCv || !this._chatBtnTex) return;
    const c = this._chatBtnCv.getContext('2d');
    c.clearRect(0, 0, 256, 256);
    const im = this._chatMsgIcon;
    if (im && im.complete && im.naturalWidth) {
      c.drawImage(im, 14, 14, 228, 228);
    } else {
      c.beginPath(); c.arc(128, 128, 106, 0, Math.PI * 2);
      c.fillStyle = '#0e3b70'; c.fill();
      c.lineWidth = 10; c.strokeStyle = '#ffd257'; c.stroke();
      c.fillStyle = '#ffffff';
      c.font = '800 48px Outfit, system-ui, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('CHAT', 128, 130);
    }
    if (this._chatUnread > 0) {
      c.beginPath(); c.arc(204, 54, 40, 0, Math.PI * 2);
      c.fillStyle = '#e11d48'; c.fill();
      c.lineWidth = 6; c.strokeStyle = '#ffffff'; c.stroke();
      c.fillStyle = '#ffffff';
      c.font = '900 38px Outfit, system-ui, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(this._chatUnread > 9 ? '9+' : String(this._chatUnread), 204, 56);
    }
    this._chatBtnTex.needsUpdate = true;
  }

  _syncWallAudioButtons() {
    const g = this.game;
    if (!g || !g.audio) return;
    if (this._wallMusBtn) {
      const m = !!g.audio.hallMute;
      if (m !== this._lastWallMusMute) {
        this._lastWallMusMute = m;
        this._wallMusBtn.material.map = m ? this._wallMusTexOff : this._wallMusTexOn;
        this._wallMusBtn.material.needsUpdate = true;
      }
    }
    if (this._wallVozBtn) {
      const v = g.audio.voice !== false;
      if (v !== this._lastWallVoice) {
        this._lastWallVoice = v;
        this._wallVozBtn.material.map = v ? this._wallVozTexOn : this._wallVozTexOff;
        this._wallVozBtn.material.needsUpdate = true;
      }
    }
  }

  _getPaddleDefForSlot(slot1to9) {
    if (slot1to9 === 1) return DEFAULT_RACK_PADDLES[0];
    if (slot1to9 === 2) return DEFAULT_RACK_PADDLES[1];
    if (this._customPaddles && this._customPaddles[slot1to9]) return this._customPaddles[slot1to9];
    return null;
  }

  setPaddleSlot(slot1to9, paddleDefOrNull) {
    const s = slot1to9 | 0;
    if (s < 1 || s > 9) return;
    if (paddleDefOrNull) this._customPaddles[s] = paddleDefOrNull;
    else delete this._customPaddles[s];
    if (this.loaded) {
      this._buildInteractives();
      if (this._wallMusBtn) {
        this.interactiveGroup.add(this._wallMusBtn);
        this._hitTargets.push(this._wallMusBtn);
      }
      if (this._wallVozBtn) {
        this.interactiveGroup.add(this._wallVozBtn);
        this._hitTargets.push(this._wallVozBtn);
      }
      if (this._chatBtnMesh) {
        this.interactiveGroup.add(this._chatBtnMesh);
        this._hitTargets.push(this._chatBtnMesh);
      }
      if (this._chatPanelMesh && this._chatOpen) {
        this._hitTargets.push(this._chatPanelMesh);
      }
    }
  }

  _buildTrophyShelf() {
    if (this._trophyInstanced) {
      this.root.remove(this._trophyInstanced);
      this._trophyInstanced.geometry.dispose();
      this._trophyInstanced.material.dispose();
      this._trophyInstanced = null;
    }
    const valid = this.trophyDummies.filter(Boolean);
    if (!valid.length) return;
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

  _loadConquestLayout() {
    const fallback = DEFAULT_ALLY_LAYOUT.map((p) => ({ ...p }));
    try {
      const raw = (typeof localStorage !== 'undefined') ? localStorage.getItem(CONQUEST_STORAGE_KEY) : null;
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || !parsed.length) return fallback;
      return fallback.map((def) => {
        const hit = parsed.find((x) => x && x.id === def.id);
        if (!hit || !Number.isFinite(hit.x) || !Number.isFinite(hit.z)) return def;
        return {
          ...def,
          x: THREE.MathUtils.clamp(hit.x, CONQUEST_ALLY_LIMITS.minX, CONQUEST_ALLY_LIMITS.maxX),
          z: THREE.MathUtils.clamp(hit.z, CONQUEST_ALLY_LIMITS.minZ, CONQUEST_ALLY_LIMITS.maxZ),
        };
      });
    } catch {
      return fallback;
    }
  }

  _saveConquestLayout() {
    try {
      if (typeof localStorage !== 'undefined') {
        const data = this.conquestBoard.allyLayout.map((p) => ({
          id: p.id, type: p.type, x: +p.x.toFixed(4), z: +p.z.toFixed(4),
        }));
        localStorage.setItem(CONQUEST_STORAGE_KEY, JSON.stringify(data));
      }
    } catch { /* sin storage */ }
  }

  /** Horario semanal oficial de campeonatos de Club (hora de Madrid: Europe/Madrid). */
  getConquestSchedule(nowDate = new Date()) {
    let weekday = 'Mon';
    let hour = 12;
    let minute = 0;
    try {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Madrid', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false,
      }).formatToParts(nowDate);
      for (const p of parts) {
        if (p.type === 'weekday') weekday = p.value;
        else if (p.type === 'hour') hour = parseInt(p.value, 10) % 24;
        else if (p.type === 'minute') minute = parseInt(p.value, 10) % 60;
      }
    } catch { /* fallback prep */ }
    let phase = 'prep';
    if (weekday === 'Sat') phase = 'live';
    else if (weekday === 'Sun') phase = (hour < 15) ? 'live' : 'results';
    return { phase, weekday, hour, minute, locked: phase !== 'prep' };
  }

  getConquestPhase() {
    if (this._conquestPhaseOverride) return this._conquestPhaseOverride;
    return this.getConquestSchedule().phase;
  }

  setConquestPhaseOverride(phaseOrNull) {
    if (phaseOrNull === 'prep' || phaseOrNull === 'live' || phaseOrNull === 'results') {
      this._conquestPhaseOverride = phaseOrNull;
    } else {
      this._conquestPhaseOverride = null;
    }
    this._syncConquestPhaseVisuals();
    this._paintStrategyScreen();
  }

  _buildConquestFog() {
    const cb = this.conquestBoard;
    const grp = cb.piecesGroup;
    if (!grp) return;

    const fogGroup = new THREE.Group();
    fogGroup.name = 'clubConquestRivalFog';
    fogGroup.visible = false;

    // 1) Velo base difuminado (borde transparente en los 4 lados, sella el tablero visto desde arriba)
    const bCv = document.createElement('canvas');
    bCv.width = 256; bCv.height = 192;
    const bc = bCv.getContext('2d');
    bc.clearRect(0, 0, 256, 192);
    bc.save();
    bc.translate(128, 96);
    bc.scale(1.0, 0.72);
    const vGr = bc.createRadialGradient(0, 0, 24, 0, 0, 128);
    vGr.addColorStop(0.0, 'rgba(90,104,132,0.92)');
    vGr.addColorStop(0.62, 'rgba(72,84,112,0.82)');
    vGr.addColorStop(0.86, 'rgba(64,76,104,0.34)');
    vGr.addColorStop(1.0, 'rgba(56,68,94,0.0)');
    bc.fillStyle = vGr;
    bc.beginPath(); bc.arc(0, 0, 128, 0, Math.PI * 2); bc.fill();
    bc.restore();
    const baseTex = new THREE.CanvasTexture(bCv);
    baseTex.colorSpace = THREE.SRGBColorSpace;
    cb.fogBaseTex = baseTex;

    const fogW = Math.max(1.36, cb.sizeX + 0.08);
    const fogD = Math.max(0.96, cb.sizeZ * 0.54);
    const fogH = 0.44;
    const coreMat = new THREE.MeshBasicMaterial({
      map: baseTex, color: 0xbac6da, transparent: true, opacity: 0.90, depthWrite: false, side: THREE.DoubleSide,
    });
    const baseGeo = new THREE.PlaneGeometry(fogW * 0.98, fogD * 0.98).rotateX(-Math.PI / 2);
    const baseMesh = new THREE.Mesh(baseGeo, coreMat);
    baseMesh.position.set(0, 0.014, fogD * 0.5 + 0.01);
    baseMesh.renderOrder = 4;
    fogGroup.add(baseMesh);
    cb.fogBaseMesh = baseMesh;

    // 2) Volumen 3D real por Raymarching (1 solo draw call, estereoscopico en WebXR, sin planos verticales)
    const volGeo = new THREE.BoxGeometry(fogW, fogH, fogD);
    const volMat = new THREE.ShaderMaterial({
      vertexShader: VOLUMETRIC_FOG_VERT,
      fragmentShader: VOLUMETRIC_FOG_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uDensity: { value: 1.0 },
        uBoxSize: { value: new THREE.Vector3(fogW, fogH, fogD) },
        uInvModel: { value: new THREE.Matrix4() },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.BackSide,
    });
    const volMesh = new THREE.Mesh(volGeo, volMat);
    volMesh.name = 'clubConquestFogVolume';
    volMesh.position.set(0, fogH * 0.5, fogD * 0.5 + 0.01);
    volMesh.renderOrder = 5;
    fogGroup.add(volMesh);
    cb.fogVolumeMesh = volMesh;
    cb.fogVolumeMat = volMat;
    grp.add(fogGroup);
    cb.fogGroup = fogGroup;
  }

  _buildConquestZoneRing() {
    const cb = this.conquestBoard;
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const c = cv.getContext('2d');
    c.clearRect(0, 0, 512, 512);
    c.strokeStyle = 'rgba(224,232,240,0.68)';
    c.lineWidth = 10;
    c.setLineDash([22, 18]);
    c.beginPath();
    c.arc(256, 256, 236, 0, Math.PI * 2);
    c.stroke();
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.anisotropy = 4;
    cb.zoneRingTex = tex;

    const ring = new THREE.Mesh(
      new THREE.PlaneGeometry(CONQUEST_RING_RADIUS * 2, CONQUEST_RING_RADIUS * 2),
      new THREE.MeshBasicMaterial({
        map: tex, transparent: true, opacity: 0.65, depthWrite: false, side: THREE.DoubleSide,
      }),
    );
    ring.name = 'clubConquestPerimeterRing';
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(cb.center.x, 0.012, cb.center.z);
    ring.renderOrder = 2;
    this.root.add(ring);
    cb.zoneRingMesh = ring;
  }

  _buildConquestBoard() {
    const mesh = this.terrenoMesh;
    if (!mesh) return;
    const cb = this.conquestBoard;
    const center = new THREE.Vector3(mesh.position.x, 0.8076, mesh.position.z);
    let sizeX = 1.338;
    let sizeZ = 1.903;
    try {
      this.root.updateMatrixWorld(true);
      const bbWorld = new THREE.Box3().setFromObject(mesh);
      if (!bbWorld.isEmpty()) {
        // Transformar los 8 vertices a espacio local de this.root para exactitud absoluta
        const inv = this._mIk1.copy(this.root.matrixWorld).invert();
        const bbLocal = new THREE.Box3();
        const corners = [
          [bbWorld.min.x, bbWorld.min.y, bbWorld.min.z], [bbWorld.max.x, bbWorld.min.y, bbWorld.min.z],
          [bbWorld.min.x, bbWorld.max.y, bbWorld.min.z], [bbWorld.max.x, bbWorld.max.y, bbWorld.min.z],
          [bbWorld.min.x, bbWorld.min.y, bbWorld.max.z], [bbWorld.max.x, bbWorld.min.y, bbWorld.max.z],
          [bbWorld.min.x, bbWorld.max.y, bbWorld.max.z], [bbWorld.max.x, bbWorld.max.y, bbWorld.max.z],
        ];
        for (const [cx, cy, cz] of corners) {
          bbLocal.expandByPoint(this._vTmp1.set(cx, cy, cz).applyMatrix4(inv));
        }
        if (!bbLocal.isEmpty()) {
          center.set(
            (bbLocal.min.x + bbLocal.max.x) * 0.5,
            bbLocal.max.y, // Exactamente a ras del tablero (0.000 m de flotacion)
            (bbLocal.min.z + bbLocal.max.z) * 0.5,
          );
          sizeX = Math.max(0.8, bbLocal.max.x - bbLocal.min.x);
          sizeZ = Math.max(1.0, bbLocal.max.z - bbLocal.min.z);
        }
      }
    } catch { /* fallback seguro medido en CLUB.glb */ }

    const piecesGroup = new THREE.Group();
    piecesGroup.name = 'clubConquestPieces';
    piecesGroup.position.copy(center);
    this.root.add(piecesGroup);

    const allyGroup = new THREE.Group();
    allyGroup.name = 'clubConquestAlly';
    piecesGroup.add(allyGroup);

    const rivalGroup = new THREE.Group();
    rivalGroup.name = 'clubConquestRival';
    piecesGroup.add(rivalGroup);

    // Linea tactica divisoria entre mitad aliada (z<0) y rival (z>0)
    const frontier = new THREE.Mesh(
      new THREE.PlaneGeometry(sizeX - 0.04, 0.018),
      new THREE.MeshBasicMaterial({ color: 0xe6edf5, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }),
    );
    frontier.rotation.x = -Math.PI / 2;
    frontier.position.set(0, 0.002, 0);
    frontier.renderOrder = 3;
    frontier.visible = false;
    piecesGroup.add(frontier);

    // Anillo indicador de colocacion (cyan en zona valida, ambar en frontera)
    const placeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.082, 0.105, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x35c8ff, transparent: true, opacity: 0.90, depthWrite: false, side: THREE.DoubleSide }),
    );
    placeRing.position.set(0, 0.004, 0);
    placeRing.renderOrder = 6;
    placeRing.visible = false;
    piecesGroup.add(placeRing);

    // Plano receptor de raycast para arrastrar piezas (a ras del tablero)
    const hitPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(sizeX + 0.12, sizeZ + 0.12).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    );
    hitPlane.position.set(0, 0.001, 0);
    piecesGroup.add(hitPlane);

    cb.mesh = mesh;
    cb.center = center;
    cb.surfaceY = center.y;
    cb.sizeX = sizeX;
    cb.sizeZ = sizeZ;
    cb.piecesGroup = piecesGroup;
    cb.allyGroup = allyGroup;
    cb.rivalGroup = rivalGroup;
    cb.frontierMesh = frontier;
    cb.placeRing = placeRing;
    cb.hitPlane = hitPlane;

    this._ensureConquestAssets();
    this._buildConquestFog();
    this._buildConquestZoneRing();
    this.setConquestPieces(cb.allyLayout, DEFAULT_RIVAL_LAYOUT);
    this._loadConquestBanners();
    this._syncConquestPhaseVisuals();
  }

  _loadConquestBanners() {
    const cb = this.conquestBoard;
    if (!cb.allyGroup || !cb.rivalGroup) return;
    const loader = createOptimizedGLTFLoader(this.game && this.game.renderer ? this.game.renderer : null);

    const mountBanner = (team, parentGroup, posZ) => {
      loader.load(
        'assets/club/Estandarte.glb',
        (gltf) => {
          if (this.disposed || !gltf || !gltf.scene) return;
          const scene = gltf.scene;
          scene.name = team === 'ally' ? 'clubBannerAlly' : 'clubBannerRival';
          scene.scale.setScalar(0.145);
          scene.position.set(0.0, 0.0, posZ);
          scene.rotation.set(0, Math.PI / 2, 0);

          let bannerMesh = null;
          scene.traverse((o) => {
            if (o.isMesh || o.isSkinnedMesh) {
              o.castShadow = false;
              o.receiveShadow = false;
              if (o.isSkinnedMesh) o.frustumCulled = false;
              if (/estandarte/i.test(o.name || '')) bannerMesh = o;
            }
          });
          parentGroup.add(scene);

          if (team === 'ally') this._allyBannerMesh = bannerMesh;
          else this._rivalBannerMesh = bannerMesh;
          this._applyBannerTexture(team);

          if (Array.isArray(gltf.animations) && gltf.animations.length > 0) {
            const mixer = new THREE.AnimationMixer(scene);
            const action = mixer.clipAction(gltf.animations[0]);
            action.timeScale = 0.65;
            action.play();
            this._bannerMixers.push(mixer);
            if (team === 'ally') this._allyBannerMixer = mixer;
            else this._rivalBannerMixer = mixer;
          }
        },
        undefined,
        (err) => {
          console.warn(`[ClubSocial] No se pudo cargar Estandarte.glb (${team}):`, err);
        },
      );
    };

    // Cargar por separado para esqueletos y animaciones independientes
    mountBanner('ally', cb.allyGroup, -0.78);
    mountBanner('rival', cb.rivalGroup, 0.78);
  }

  _buildTeamBannerTexture(team, crestIcon, onReady) {
    const isAlly = team === 'ally';
    const baseSrc = isAlly ? 'assets/club/estandarte_azul.png' : 'assets/club/estandarte_rojo.png';
    const fallbackCol = isAlly ? '#0070ff' : '#e60000';
    const crestId = _resolveClubInsigniaId(crestIcon);
    const insSrc = `assets/club/insignias/${crestId}.png`;

    const paintCanvas = (baseImg, insImg) => {
      const cv = document.createElement('canvas');
      cv.width = 512;
      cv.height = 512;
      const c = cv.getContext('2d');
      if (baseImg && baseImg.complete && baseImg.naturalWidth) {
        c.drawImage(baseImg, 0, 0, 512, 512);
      } else {
        c.fillStyle = fallbackCol;
        c.fillRect(0, 0, 512, 512);
      }
      if (insImg && insImg.complete && insImg.naturalWidth) {
        const size = 366;
        c.drawImage(insImg, (512 - size) / 2, (512 - size) / 2, size, size);
      }
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.flipY = false;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.anisotropy = 4;
      onReady(tex);
    };

    if (typeof Image !== 'function') {
      paintCanvas(null, null);
      return;
    }

    const loadImg = (src) => new Promise((resolve) => {
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      im.src = src;
    });

    Promise.all([loadImg(baseSrc), loadImg(insSrc)]).then(([baseImg, insImg]) => {
      paintCanvas(baseImg, insImg);
    });
  }

  _applyBannerTexture(team) {
    const isAlly = team === 'ally';
    const mesh = isAlly ? this._allyBannerMesh : this._rivalBannerMesh;
    if (!mesh) return;
    const allyId = _resolveClubInsigniaId(this.clubInfo.crestIcon);
    let rivalId = _resolveClubInsigniaId(this._rivalCrestIcon);
    if (!isAlly && rivalId === allyId) {
      rivalId = allyId === 'club2' ? 'club7' : 'club2';
    }
    const gen = isAlly ? ++this._allyBannerGen : ++this._rivalBannerGen;
    this._buildTeamBannerTexture(team, isAlly ? allyId : rivalId, (tex) => {
      const curGen = isAlly ? this._allyBannerGen : this._rivalBannerGen;
      if (this.disposed || gen !== curGen) {
        tex.dispose();
        return;
      }
      if (isAlly) {
        if (this._allyBannerTex) this._allyBannerTex.dispose();
        this._allyBannerTex = tex;
      } else {
        if (this._rivalBannerTex) this._rivalBannerTex.dispose();
        this._rivalBannerTex = tex;
      }
      const mat = mesh.material;
      if (mat && mat.isMeshLambertMaterial && mat.userData && mat.userData.isClubBannerMat) {
        mat.map = tex;
        mat.needsUpdate = true;
      } else {
        const nextMat = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide });
        nextMat.userData.isClubBannerMat = true;
        mesh.material = nextMat;
      }
    });
  }

  setRivalClubInfo(info = {}) {
    if (info && info.crestIcon) {
      this._rivalCrestIcon = _resolveClubInsigniaId(info.crestIcon);
      this._applyBannerTexture('rival');
    }
  }

  _ensureConquestAssets() {
    if (this._conquestGeoBastion) return;
    this._conquestGeoBase = new THREE.CylinderGeometry(0.082, 0.088, 0.014, 12).translate(0, 0.007, 0);
    this._conquestGeoBastion = new THREE.BoxGeometry(0.11, 0.095, 0.11).translate(0, 0.061, 0);
    this._conquestGeoTower = new THREE.CylinderGeometry(0.036, 0.052, 0.145, 8).translate(0, 0.086, 0);
    this._conquestGeoWall = new THREE.BoxGeometry(0.18, 0.065, 0.044).translate(0, 0.046, 0);
    this._conquestMatAlly = new THREE.MeshLambertMaterial({ color: 0x3b8ea5 });
    this._conquestMatRival = new THREE.MeshLambertMaterial({ color: 0xb85252 });
    this._conquestMatWarn = new THREE.MeshLambertMaterial({ color: 0xd9a036 });
  }

  _createProvisionalPiece(def, isAlly) {
    this._ensureConquestAssets();
    const grp = new THREE.Group();
    grp.name = def.id || (isAlly ? 'ally_piece' : 'rival_piece');
    grp.userData.assetSlot = def.assetSlot || def.type;
    const mat = isAlly ? this._conquestMatAlly : this._conquestMatRival;
    const base = new THREE.Mesh(this._conquestGeoBase, mat);
    grp.add(base);
    const bodyGeo = def.type === 'tower'
      ? this._conquestGeoTower
      : def.type === 'wall'
        ? this._conquestGeoWall
        : this._conquestGeoBastion;
    const body = new THREE.Mesh(bodyGeo, mat);
    grp.add(body);
    if (isAlly) {
      // Malla hit dedicada (invisible) para coger con puntero o mano VR
      const hit = new THREE.Mesh(
        new THREE.CylinderGeometry(0.105, 0.105, 0.19, 10).translate(0, 0.095, 0),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.0, depthWrite: false }),
      );
      hit.userData.clubAction = { type: 'conquest_piece', id: def.id, def, pieceGroup: grp };
      grp.add(hit);
      grp.userData.hitMesh = hit;
    }
    // Posicion y=0 exacto -> base apoyada a ras del tablero (0.000 m de flotacion)
    grp.position.set(def.x || 0, 0, def.z || 0);
    return grp;
  }

  setConquestPieces(allyPieces = [], rivalPieces = []) {
    const cb = this.conquestBoard;
    if (!cb.allyGroup || !cb.rivalGroup) return;
    // Quitar hit targets antiguos de piezas aliadas
    if (cb.allyMeshes && cb.allyMeshes.length) {
      this._hitTargets = this._hitTargets.filter((o) => !(o && o.userData && o.userData.clubAction && o.userData.clubAction.type === 'conquest_piece'));
    }
    cb.allyGroup.clear();
    cb.rivalGroup.clear();
    cb.allyMeshes = [];
    for (let i = 0; i < (allyPieces || []).length; i++) {
      const p = allyPieces[i];
      const def = { ...p, id: p.id || ('ally_' + i) };
      const m = this._createProvisionalPiece(def, true);
      cb.allyGroup.add(m);
      cb.allyMeshes.push(m);
      if (m.userData.hitMesh) this._hitTargets.push(m.userData.hitMesh);
    }
    for (let i = 0; i < (rivalPieces || []).length; i++) {
      const p = rivalPieces[i];
      const def = { ...p, id: p.id || ('rival_' + i) };
      cb.rivalGroup.add(this._createProvisionalPiece(def, false));
    }
    this._syncConquestPhaseVisuals();
  }

  _syncConquestPhaseVisuals() {
    const cb = this.conquestBoard;
    const phase = this.getConquestPhase();
    this._conquestLastPhase = phase;
    // Solo vemos nuestras 6 piezas azules en 'prep'; las 6 rojas rivales se revelan al empezar ('live'/'results')
    if (cb.allyGroup) cb.allyGroup.visible = true;
    if (cb.rivalGroup) cb.rivalGroup.visible = (phase !== 'prep');
    if (phase !== 'prep' && this._conquestDrag) this._releaseConquestPiece(true);
    const hideInMatch = !!(this.game && this.game.clubMatchActive);
    // Niebla SIEMPRE visible entre semana ('prep') sobre la mitad rival (mas densa al acercarse)
    if (cb.fogGroup) cb.fogGroup.visible = (phase === 'prep' && !hideInMatch);
    if (cb.frontierMesh) cb.frontierMesh.visible = !hideInMatch;
  }

  _grabConquestPiece(action, mode, handIndex = 0) {
    if (!action || !action.pieceGroup) return false;
    if (!this._conquestNear) {
      if (this.game?.rules) this.game.rules.message = _getLang() === 'en' ? 'Step inside the dashed circle' : 'Entra en el círculo discontinuo';
      return false;
    }
    const phase = this.getConquestPhase();
    if (phase !== 'prep') {
      if (this.game?.rules) {
        this.game.rules.message = _getLang() === 'en'
          ? 'Board locked during the championship (Sat–Sun)'
          : 'Tablero bloqueado durante el campeonato (Sáb–Dom)';
      }
      try { this.game?.audio?.playOsc?.(260, 190, 0.12, 'sine', 0.1, 0); } catch { /* */ }
      return false;
    }
    const grp = action.pieceGroup;
    grp.position.y = 0.055;
    this._conquestDrag = { mesh: grp, def: action.def, mode, hand: handIndex, valid: true };
    if (this.conquestBoard.placeRing) {
      this.conquestBoard.placeRing.position.set(grp.position.x, 0.004, grp.position.z);
      this.conquestBoard.placeRing.material.color.setHex(0x35c8ff);
      this.conquestBoard.placeRing.visible = true;
    }
    try { this.game?.audio?.playOsc?.(520, 740, 0.06, 'sine', 0.09, 0); } catch { /* */ }
    try { if (this.game?.renderer?.xr?.isPresenting) this.game.haptic?.(handIndex, 0.3, 45); } catch { /* */ }
    return true;
  }

  _releaseConquestPiece(cancel = false) {
    const drag = this._conquestDrag;
    if (!drag) return;
    const grp = drag.mesh;
    if (cancel) {
      grp.position.set(drag.def.x, 0, drag.def.z);
    } else {
      grp.position.x = THREE.MathUtils.clamp(grp.position.x, CONQUEST_ALLY_LIMITS.minX, CONQUEST_ALLY_LIMITS.maxX);
      grp.position.z = THREE.MathUtils.clamp(grp.position.z, CONQUEST_ALLY_LIMITS.minZ, CONQUEST_ALLY_LIMITS.maxZ);
      grp.position.y = 0; // A ras del tablero
      drag.def.x = grp.position.x;
      drag.def.z = grp.position.z;
      const item = this.conquestBoard.allyLayout.find((p) => p.id === drag.def.id);
      if (item) { item.x = grp.position.x; item.z = grp.position.z; }
      this._saveConquestLayout();
      try { this.game?.audio?.playOsc?.(660, 480, 0.07, 'triangle', 0.1, 0); } catch { /* */ }
      try { if (this.game?.renderer?.xr?.isPresenting) this.game.haptic?.(drag.hand, 0.45, 55); } catch { /* */ }
    }
    if (this.conquestBoard.placeRing) this.conquestBoard.placeRing.visible = false;
    this._conquestDrag = null;
  }

  _moveConquestDragAlongRay(rayOriginW, rayDirW) {
    const drag = this._conquestDrag;
    const cb = this.conquestBoard;
    if (!drag || !cb.piecesGroup) return false;
    this.root.updateMatrixWorld(true);
    cb.piecesGroup.getWorldPosition(this._vTmp1);
    this._conquestPlaneTmp.setFromNormalAndCoplanarPoint(this._vTmp2.set(0, 1, 0), this._vTmp1);
    this._raycaster.set(rayOriginW, rayDirW);
    if (!this._raycaster.ray.intersectPlane(this._conquestPlaneTmp, this._conquestHitTmp)) return false;
    cb.piecesGroup.worldToLocal(this._conquestHitTmp);
    const rx = this._conquestHitTmp.x;
    const rz = this._conquestHitTmp.z;
    const inRival = rz > CONQUEST_ALLY_LIMITS.maxZ;
    const cx = THREE.MathUtils.clamp(rx, CONQUEST_ALLY_LIMITS.minX, CONQUEST_ALLY_LIMITS.maxX);
    const cz = THREE.MathUtils.clamp(rz, CONQUEST_ALLY_LIMITS.minZ, CONQUEST_ALLY_LIMITS.maxZ);
    drag.mesh.position.set(cx, 0.055, cz);
    drag.valid = !inRival;
    if (cb.placeRing) {
      cb.placeRing.position.set(cx, 0.004, cz);
      cb.placeRing.material.color.setHex(inRival ? 0xffa94d : 0x35c8ff);
      cb.placeRing.visible = true;
    }
    return true;
  }

  _updateConquestBoard(dt) {
    const cb = this.conquestBoard;
    const g = this.game;
    if (!cb.piecesGroup || !g) return;
    // Vigilar cambio de fase semanal
    const phase = this.getConquestPhase();
    if (phase !== this._conquestLastPhase) {
      this._syncConquestPhaseVisuals();
      this._paintStrategyScreen();
    }
    // Comprobar proximidad del usuario al centro de la mesa de estrategia (histeresis 2.40 / 2.55 m)
    const cam = (g.renderer?.xr?.isPresenting && g.renderer.xr.getCamera) ? g.renderer.xr.getCamera() : g.camera;
    let dist = 99;
    if (cam && typeof cam.getWorldPosition === 'function') {
      cam.getWorldPosition(this._vTmp1);
      this.root.worldToLocal(this._vTmp1);
      dist = Math.hypot(this._vTmp1.x - cb.center.x, this._vTmp1.z - cb.center.z);
    }
    const nearNow = this._conquestNear ? (dist <= CONQUEST_ZONE_EXIT) : (dist <= CONQUEST_ZONE_ENTER);
    this._conquestNear = nearNow;
    const targetFade = (nearNow && !g.clubMatchActive) ? 1 : 0;
    this._conquestZoneFade += (targetFade - this._conquestZoneFade) * (1 - Math.exp(-8 * (Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.05) : 0.016)));
    if (Math.abs(targetFade - this._conquestZoneFade) < 0.01) this._conquestZoneFade = targetFade;

    // Anillo discontinuo del suelo siempre visible (sutil desde lejos, mas nitido al entrar)
    if (cb.zoneRingMesh && cb.zoneRingMesh.material) {
      cb.zoneRingMesh.visible = !g.clubMatchActive;
      cb.zoneRingMesh.material.opacity = nearNow ? 0.85 : 0.42;
    }

    const fogFade = nearNow ? Math.max(0.88, this._conquestZoneFade) : 0.88;
    const showFrontier = !g.clubMatchActive;
    if (cb.frontierMesh) {
      cb.frontierMesh.visible = showFrontier;
      if (showFrontier && cb.frontierMesh.material) {
        cb.frontierMesh.material.opacity = nearNow ? 0.55 : 0.35;
      }
    }

    // Niebla volumetrica 3D raymarched SIEMPRE visible entre semana ('prep') sobre la mitad rival
    if (cb.fogGroup) {
      const fogOn = !g.clubMatchActive && phase === 'prep';
      cb.fogGroup.visible = fogOn;
      if (fogOn) {
        this._conquestFogT += dt || 0.016;
        if (cb.fogBaseMesh && cb.fogBaseMesh.material) {
          cb.fogBaseMesh.material.opacity = (nearNow ? 0.92 : 0.85) * Math.min(1, fogFade + 0.08);
        }
        if (cb.fogVolumeMesh && cb.fogVolumeMat) {
          cb.fogVolumeMesh.updateMatrixWorld(false);
          this._fogInvMat.copy(cb.fogVolumeMesh.matrixWorld).invert();
          cb.fogVolumeMat.uniforms.uInvModel.value.copy(this._fogInvMat);
          cb.fogVolumeMat.uniforms.uTime.value = this._conquestFogT;
          cb.fogVolumeMat.uniforms.uDensity.value = nearNow ? 1.18 : 1.0;
        }
      }
    }

    // Animar estandartes 3D suavemente cuando no estamos en medio de un partido
    if (!g.clubMatchActive) {
      const bDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.05) : 0.016;
      if (this._allyBannerMixer) this._allyBannerMixer.update(bDt);
      if (this._rivalBannerMixer && phase !== 'prep') this._rivalBannerMixer.update(bDt);
    }

    // Si el jugador sale del area mientras arrastra, soltar limpiamente
    if (!nearNow && this._conquestDrag) this._releaseConquestPiece(true);

    // Drag activo en VR (gatillo o gesto grab/pinch)
    if (this._conquestDrag && g.renderer?.xr?.isPresenting && (this._conquestDrag.mode === 'vr' || this._conquestDrag.mode === 'gesture')) {
      const h = this._conquestDrag.hand;
      const ray = g.rays && g.rays[h];
      if (ray) {
        ray.getWorldPosition(this._vOrigin);
        ray.getWorldQuaternion(this._qTmp);
        this._vDir.set(0, 0, -1).applyQuaternion(this._qTmp).normalize();
        this._moveConquestDragAlongRay(this._vOrigin, this._vDir);
      }
      if (this._conquestDrag.mode === 'gesture') {
        const hk = (g.handOf && g.handOf[h] === 'left') ? 'left' : 'right';
        const gs = this.getHandGesture(hk);
        if (!gs.grabbing && !gs.pinching) this._releaseConquestPiece(false);
      }
    }

    // Agarre/suelta por gesto real de mano (grab/pinch) apuntando a una pieza aliada en 'prep'
    if (nearNow && phase === 'prep' && !g.clubMatchActive && !g.menuOpen && g.renderer?.xr?.isPresenting) {
      for (let h = 0; h < 2; h++) {
        if (!g.connected?.[h] || !g.rays?.[h]) continue;
        const hk = (g.handOf && g.handOf[h] === 'left') ? 'left' : 'right';
        const gs = this.getHandGesture(hk);
        const down = !!(gs.grabbing || gs.pinching);
        if (down && !this._conquestGrabPrev[h] && !this._conquestDrag) {
          g.rays[h].getWorldPosition(this._vOrigin);
          g.rays[h].getWorldQuaternion(this._qTmp);
          this._vDir.set(0, 0, -1).applyQuaternion(this._qTmp).normalize();
          this._raycaster.set(this._vOrigin, this._vDir);
          const hits = this._raycaster.intersectObjects(this._getVisibleHitTargets(), false);
          if (hits.length > 0 && hits[0].object.userData.clubAction?.type === 'conquest_piece') {
            this._grabConquestPiece(hits[0].object.userData.clubAction, 'gesture', h);
          }
        }
        this._conquestGrabPrev[h] = down;
      }
    }
  }

  _buildLocalMemberData() {
    const g = this.game;
    let localName = 'Jugador';
    try { localName = (localStorage.getItem('pp_player_name') || '').trim() || 'Jugador'; } catch { /* */ }
    const pf = (g && g._perfil) || { avatar: 'robot', marco: 'bronce', pais: '' };
    const xp = (g && g.stats && g.stats.data && g.stats.data.xp) || 0;
    const lvl = Math.max(1, 1 + Math.floor(xp / 250));
    return {
      id: 'local',
      displayName: localName,
      handle: localName.toLowerCase().replace(/\s+/g, '') || 'jugador',
      avatarId: pf.avatar || 'robot',
      marcoId: pf.marco || 'bronce',
      pais: pf.pais || '',
      level: lvl,
      role: 'owner',
      online: true,
    };
  }

  /** Garantiza que nuestro perfil ocupe siempre una casilla libre Player1..Player10 al entrar. */
  ensureLocalPlayerOnWall() {
    if (!this.loaded) return -1;
    const me = this._buildLocalMemberData();
    const slot = this.joinMember(me);
    return slot;
  }

  _applyDefaultClubState() {
    this.setClubInfo(this.clubInfo);
    this.ensureLocalPlayerOnWall();
    this._paintStrategyScreen();
    this._initRelaxCanvas();
  }

  _applyLogoTextureFromCanvas(cv) {
    if (!this.logoMesh) return;
    if (this._logoTex) this._logoTex.dispose();
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.anisotropy = 4;
    this._logoTex = tex;
    const mat = this.logoMesh.material;
    if (mat && mat.isMeshBasicMaterial && mat.userData && mat.userData.isClubLogoMat) {
      mat.map = tex;
      mat.needsUpdate = true;
    } else {
      const nextMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
      nextMat.userData.isClubLogoMat = true;
      this.logoMesh.material = nextMat;
    }
  }

  _paintClubLogo(insImg = null, divImg = null) {
    if (!this.logoMesh) return;
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const c = cv.getContext('2d');
    c.clearRect(0, 0, 512, 512);
    const cx = 256;

    if (insImg || divImg) {
      // Fondo oscuro redondeado ajustado al borde interior del marco de division
      const grad = c.createRadialGradient(cx, 214, 32, cx, 240, 260);
      grad.addColorStop(0, '#1a3057');
      grad.addColorStop(0.55, '#0e1c36');
      grad.addColorStop(1, '#08101e');
      _drawRoundedRect(c, 28, 12, 456, 452, 68);
      c.fillStyle = grad;
      c.fill();

      // 1. Insignia del club centrada y ligeramente elevada para dejar aire al lazo inferior
      if (insImg) {
        const size = 348;
        c.drawImage(insImg, (512 - size) / 2, 214 - size / 2, size, size);
      } else {
        _drawCrestGlyph(c, 'trophy', cx, 214, 108, this.clubInfo.accentColor || '#ffd257');
      }

      // 2. Marco de division superpuesto ENCIMA
      if (divImg) {
        c.drawImage(divImg, 0, 0, 512, 512);
      }
    } else {
      // Respaldo inmediato mientras cargan los PNG oficiales
      const cy = 256;
      const grad = c.createRadialGradient(cx, cy - 30, 30, cx, cy, 240);
      grad.addColorStop(0, this.clubInfo.primaryColor || '#123a6d');
      grad.addColorStop(1, '#091224');
      c.beginPath(); c.arc(cx, cy, 232, 0, Math.PI * 2); c.fillStyle = grad; c.fill();
      c.lineWidth = 18; c.strokeStyle = this.clubInfo.accentColor || '#ffd257'; c.stroke();
      c.lineWidth = 5; c.strokeStyle = 'rgba(255,255,255,0.45)';
      c.beginPath(); c.arc(cx, cy, 206, 0, Math.PI * 2); c.stroke();
      _drawCrestGlyph(c, 'trophy', cx, cy - 36, 108, this.clubInfo.accentColor || '#ffd257');
      c.fillStyle = '#ffffff';
      c.font = '900 46px Outfit, system-ui, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(this.clubInfo.tag || 'CPP').slice(0, 6).toUpperCase(), cx, cy + 108);
      c.fillStyle = this.clubInfo.accentColor || '#ffd257';
      c.font = '700 26px Outfit, system-ui, sans-serif';
      c.fillText(String(this.clubInfo.name || 'CLUB').slice(0, 18), cx, cy + 158);
    }
    this._applyLogoTextureFromCanvas(cv);
  }

  setClubInfo(info = {}) {
    this.clubInfo = {
      ...this.clubInfo,
      ...info,
    };
    this.clubInfo.crestIcon = _resolveClubInsigniaId(this.clubInfo.crestIcon);
    this.clubInfo.division = _resolveClubDivision(this.clubInfo.division);

    if (this.logoMesh) {
      this._paintClubLogo(null, null);
      const gen = ++this._logoLoadGen;
      const crestId = this.clubInfo.crestIcon;
      const divNum = this.clubInfo.division;
      if (typeof Image === 'function') {
        const loadImg = (src) => new Promise((resolve) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = src;
        });
        Promise.all([
          loadImg(`assets/club/insignias/${crestId}.png`),
          loadImg(`assets/club/divisions/Division${divNum}.png`),
        ]).then(([insImg, divImg]) => {
          if (!this.active || this.disposed || gen !== this._logoLoadGen || !this.logoMesh) return;
          if (insImg || divImg) this._paintClubLogo(insImg, divImg);
        });
      }
    }
    if (info && info.rivalCrestIcon) {
      this._rivalCrestIcon = _resolveClubInsigniaId(info.rivalCrestIcon);
      this._applyBannerTexture('rival');
    }
    this._applyBannerTexture('ally');
    this._updateClubNamePlaque();
    this._paintStrategyScreen();
  }

  /** Cartela luminosa con el nombre del club situada justo encima de LOGO_CLUB (1 draw call). */
  _updateClubNamePlaque() {
    if (!this.loaded) return;
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 168;
    const c = cv.getContext('2d');
    c.clearRect(0, 0, 1024, 168);

    _drawRoundedRect(c, 12, 12, 1000, 144, 24);
    const bg = c.createLinearGradient(0, 12, 0, 156);
    bg.addColorStop(0, 'rgba(10, 22, 46, 0.94)');
    bg.addColorStop(1, 'rgba(6, 13, 28, 0.96)');
    c.fillStyle = bg;
    c.fill();
    c.lineWidth = 5;
    c.strokeStyle = '#ffd257';
    c.stroke();

    const nameStr = String(this.clubInfo.name || 'CRAZY PP CLUB').toUpperCase();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#ffffff';
    let fontPx = 56;
    c.font = `900 ${fontPx}px Outfit, system-ui, sans-serif`;
    while (fontPx > 30 && c.measureText(nameStr).width > 930) {
      fontPx -= 3;
      c.font = `900 ${fontPx}px Outfit, system-ui, sans-serif`;
    }
    c.fillText(nameStr, 512, 68);

    const divNum = _resolveClubDivision(this.clubInfo.division);
    const tagStr = String(this.clubInfo.tag || 'CPP').toUpperCase();
    const en = _getLang() === 'en';
    c.fillStyle = '#ffd257';
    c.font = '800 26px Outfit, system-ui, sans-serif';
    c.fillText(`[${tagStr}] · ${en ? 'DIVISION' : 'DIVISIÓN'} ${divNum}`, 512, 124);

    if (this._clubNameTex) this._clubNameTex.dispose();
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.anisotropy = 4;
    this._clubNameTex = tex;

    if (!this._clubNameMesh) {
      this._clubNameMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(2.75, 0.44),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
      );
      this._clubNameMesh.name = 'clubNamePlaque';
      this._clubNameMesh.renderOrder = 10;
      this.root.add(this._clubNameMesh);
    } else {
      this._clubNameMesh.material.map = tex;
      this._clubNameMesh.material.needsUpdate = true;
    }

    let cx = 0.01, topY = 3.42, maxZ = -4.79;
    if (this.logoMesh) {
      try {
        this.root.updateMatrixWorld(true);
        const bbWorld = new THREE.Box3().setFromObject(this.logoMesh);
        if (!bbWorld.isEmpty()) {
          const inv = this._mIk1.copy(this.root.matrixWorld).invert();
          const bbLocal = new THREE.Box3();
          const cs = [
            [bbWorld.min.x, bbWorld.min.y, bbWorld.min.z], [bbWorld.max.x, bbWorld.min.y, bbWorld.min.z],
            [bbWorld.min.x, bbWorld.max.y, bbWorld.min.z], [bbWorld.max.x, bbWorld.max.y, bbWorld.min.z],
            [bbWorld.min.x, bbWorld.min.y, bbWorld.max.z], [bbWorld.max.x, bbWorld.min.y, bbWorld.max.z],
            [bbWorld.min.x, bbWorld.max.y, bbWorld.max.z], [bbWorld.max.x, bbWorld.max.y, bbWorld.max.z],
          ];
          for (const [x, y, z] of cs) bbLocal.expandByPoint(this._vTmp1.set(x, y, z).applyMatrix4(inv));
          if (!bbLocal.isEmpty()) {
            cx = (bbLocal.min.x + bbLocal.max.x) * 0.5;
            topY = bbLocal.max.y;
            maxZ = bbLocal.max.z;
          }
        }
      } catch { /* fallback */ }
    }
    this._clubNameMesh.position.set(cx, Math.min(topY + 0.28, 4.15), maxZ + 0.05);
    this._clubNameMesh.rotation.set(0, 0, 0);
  }

  setMemberSlot(slot1to10, memberOrNull) {
    const idx = (slot1to10 | 0) - 1;
    if (idx < 0 || idx >= CLUB_MAX_MEMBERS) return false;
    this.members[idx] = memberOrNull || null;
    const mesh = this.playerMeshes[idx];
    if (!mesh) return false;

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
    cv.width = 512; cv.height = 512;
    const c = cv.getContext('2d');
    c.scale(2, 2);
    const g = this.game;
    c.clearRect(0, 0, 256, 256);
    c.beginPath(); c.arc(128, 128, 122, 0, Math.PI * 2);
    c.fillStyle = '#0c1628'; c.fill();
    c.lineWidth = 8;
    c.strokeStyle = memberOrNull.online ? '#51cf66' : '#ffd257';
    c.stroke();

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
    if (g && typeof g._banderaDibuja === 'function') {
      try { g._banderaDibuja(c, 16, 174, 48, 30, memberOrNull.pais || ''); } catch { /* */ }
    }

    const name = String(memberOrNull.displayName || memberOrNull.handle || 'Miembro').slice(0, 12);
    c.fillStyle = '#ffffff';
    c.font = '800 26px Outfit, system-ui, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(name, 144, 189);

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
    tex.flipY = false;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.anisotropy = 4;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
    this._memberTexs[idx] = tex;
    this._memberMats[idx] = mat;
    mesh.material = mat;
    this._paintStrategyScreen();
    return true;
  }

  syncMembers(membersArray = []) {
    const capped = (Array.isArray(membersArray) ? membersArray : []).slice(0, CLUB_MAX_MEMBERS);
    const used = new Array(CLUB_MAX_MEMBERS).fill(null);
    for (const m of capped) {
      if (!m) continue;
      const pref = m.slot | 0;
      if (pref >= 1 && pref <= CLUB_MAX_MEMBERS && !used[pref - 1]) used[pref - 1] = m;
    }
    for (const m of capped) {
      if (!m || used.includes(m)) continue;
      const free = used.indexOf(null);
      if (free >= 0) used[free] = m;
    }
    for (let i = 0; i < CLUB_MAX_MEMBERS; i++) this.setMemberSlot(i + 1, used[i]);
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
    if (typeof idOrSlot === 'number') return this.setMemberSlot(idOrSlot, null);
    const idx = this.members.findIndex((m) => m && (m.id === idOrSlot || m.handle === idOrSlot));
    if (idx < 0) return false;
    return this.setMemberSlot(idx + 1, null);
  }

  _paintStrategyScreen() {
    if (!this.pantallaEstrategias) return;
    const en = _getLang() === 'en';
    const cv = document.createElement('canvas');
    cv.width = 1024; cv.height = 576;
    const c = cv.getContext('2d');
    c.scale(1024 / 640, 576 / 360);
    const bg = c.createLinearGradient(0, 0, 0, 360);
    bg.addColorStop(0, '#0a1628'); bg.addColorStop(1, '#12294a');
    c.fillStyle = bg; c.fillRect(0, 0, 640, 360);
    c.strokeStyle = '#ffd257'; c.lineWidth = 6;
    _drawRoundedRect(c, 10, 10, 620, 340, 18); c.stroke();

    c.fillStyle = '#ffd257'; c.font = '900 30px Outfit, system-ui, sans-serif';
    c.textAlign = 'center';
    c.fillText(en ? 'CLUB SOCIAL CHAMPIONSHIPS' : 'CAMPEONATOS SOCIALES DE CLUBES', 320, 56);

    c.fillStyle = '#8fd3e8'; c.font = '700 22px Outfit, system-ui, sans-serif';
    const activeCount = this.members.filter(Boolean).length;
    c.fillText(`${this.clubInfo.name} [${this.clubInfo.tag}] · ${en ? 'Div.' : 'División'} ${_resolveClubDivision(this.clubInfo.division)} · ${activeCount}/${CLUB_MAX_MEMBERS} ${en ? 'Members' : 'Miembros'}`, 320, 96);

    _drawRoundedRect(c, 34, 122, 572, 92, 14);
    c.fillStyle = 'rgba(255,255,255,0.06)'; c.fill();
    const phase = this.getConquestPhase();
    const phaseCol = phase === 'live' ? '#ff8787' : (phase === 'results' ? '#ffd257' : '#51cf66');
    c.strokeStyle = phaseCol; c.lineWidth = 2; c.stroke();
    const allyCount = (this.conquestBoard.allyLayout || []).length;
    c.fillStyle = '#35c8ff'; c.font = '800 22px Outfit, system-ui, sans-serif';
    c.textAlign = 'left'; c.fillText(en ? `OUR CLUB: ${allyCount} Fortifications` : `NUESTRO CLUB: ${allyCount} Estructuras`, 58, 158);
    c.fillStyle = phase === 'prep' ? '#b0bac7' : '#ff6b6b'; c.textAlign = 'right';
    c.fillText(
      phase === 'prep'
        ? (en ? 'RIVAL: Hidden (fog)' : 'RIVAL: Oculto (niebla)')
        : (en ? 'RIVAL CLUB: Revealed' : 'CLUB RIVAL: Visible'),
      582, 158,
    );
    c.fillStyle = phaseCol; c.textAlign = 'center'; c.font = '700 16px Outfit, system-ui, sans-serif';
    const statusLine = phase === 'live'
      ? (en ? 'LIVE CHAMPIONSHIP · Board locked (Sat–Sun until 15:00 CET)' : 'CAMPEONATO EN CURSO · Tablero bloqueado (Sáb–Dom hasta 15:00)')
      : phase === 'results'
        ? (en ? 'WEEKEND RESULTS · Next prep starts Monday' : 'RESULTADOS DEL FIN DE SEMANA · Preparación el lunes')
        : (en ? 'PREP PHASE · Arrange fortifications (locks Sat 00:00 Madrid)' : 'PREPARACIÓN · Distribuye tus estructuras (bloquea Sáb 00:00 Madrid)');
    c.fillText(statusLine, 320, 194);

    c.textAlign = 'left'; c.fillStyle = '#e9edf2'; c.font = '600 20px Outfit, system-ui, sans-serif';
    const news = this.clubInfo.news || [];
    for (let i = 0; i < Math.min(3, news.length); i++) {
      c.fillText('• ' + String(news[i]).slice(0, 48), 44, 250 + i * 32);
    }

    if (this._stratTex) this._stratTex.dispose();
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.anisotropy = 4;
    this._stratTex = tex;
    this.pantallaEstrategias.material = new THREE.MeshBasicMaterial({ map: tex });
  }

  _initRelaxCanvas() {
    if (!this.pantallaRelax) return;
    if (!this._relaxCanvas) {
      this._relaxCanvas = document.createElement('canvas');
      this._relaxCanvas.width = 640; this._relaxCanvas.height = 360;
      this._relaxCtx = this._relaxCanvas.getContext('2d');
      this._relaxTex = new THREE.CanvasTexture(this._relaxCanvas);
      this._relaxTex.colorSpace = THREE.SRGBColorSpace;
      this._relaxTex.flipY = false;
      this._relaxTex.generateMipmaps = false;
      this._relaxTex.minFilter = THREE.LinearFilter;
      this._relaxTex.anisotropy = 4;
    }
    this.pantallaRelax.material = new THREE.MeshBasicMaterial({ map: this._relaxTex });
    this._paintRelaxFrame(0);
  }

  _paintRelaxFrame(t) {
    const c = this._relaxCtx;
    if (!c || !this._relaxTex) return;
    const en = _getLang() === 'en';
    c.fillStyle = '#07111f'; c.fillRect(0, 0, 640, 360);
    c.strokeStyle = '#35c8ff'; c.lineWidth = 4;
    _drawRoundedRect(c, 8, 8, 624, 344, 16); c.stroke();

    const titles = en
      ? ['FEATURED REPLAY', 'CLUB HIGHLIGHTS', 'CLUB CHANNEL · LIVE']
      : ['REPETICIÓN DESTACADA', 'MEJORES JUGADAS DEL CLUB', 'CANAL DEL CLUB · EN VIVO'];
    c.fillStyle = '#ffd257'; c.font = '800 24px Outfit, system-ui, sans-serif';
    c.textAlign = 'left'; c.fillText(`▶ ${titles[this._relaxChannel]}`, 26, 40);
    c.fillStyle = '#8fa0b0'; c.font = '600 16px Outfit, system-ui, sans-serif';
    c.textAlign = 'right'; c.fillText(en ? 'Click to switch channel' : 'Pulsa para cambiar canal', 614, 38);

    if (this._relaxChannel === 0) {
      _drawRoundedRect(c, 90, 74, 460, 224, 10);
      c.fillStyle = '#145a9e'; c.fill();
      c.strokeStyle = '#e9edf2'; c.lineWidth = 4; c.stroke();
      c.beginPath(); c.moveTo(320, 74); c.lineTo(320, 298); c.stroke();
      const bx = 320 + Math.sin(t * 2.1) * 198;
      const by = 186 + Math.sin(t * 3.3) * 82;
      for (let k = 1; k <= 6; k++) {
        const tk = t - k * 0.04;
        c.fillStyle = `rgba(255,210,87,${(0.55 - k * 0.08).toFixed(2)})`;
        c.beginPath(); c.arc(320 + Math.sin(tk * 2.1) * 198, 186 + Math.sin(tk * 3.3) * 82, 10 - k, 0, Math.PI * 2); c.fill();
      }
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(bx, by, 10, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#cfe6ff'; c.textAlign = 'center'; c.font = '700 20px Outfit, system-ui, sans-serif';
      c.fillText('VEL: 82 km/h · SPIN: +2100 RPM · 10 - 9', 320, 328);
    } else if (this._relaxChannel === 1) {
      c.textAlign = 'left';
      const rows = en
        ? ['1. Longest rally: 34 hits', '2. Top smash: 112 km/h', '3. Club streak: 7 wins', '4. Trophies: ' + this._unlockedTrophies.size + ' / 48']
        : ['1. Rally más largo: 34 golpes', '2. Remate récord: 112 km/h', '3. Racha del club: 7 victorias', '4. Logros: ' + this._unlockedTrophies.size + ' / 48'];
      c.fillStyle = '#e9edf2'; c.font = '700 24px Outfit, system-ui, sans-serif';
      rows.forEach((r, i) => c.fillText(r, 42, 118 + i * 52));
    } else {
      c.textAlign = 'center';
      c.fillStyle = '#35c8ff'; c.font = '900 38px Outfit, system-ui, sans-serif';
      c.fillText(this.clubInfo.name || 'CRAZY PP CLUB', 320, 128);
      c.fillStyle = '#e9edf2'; c.font = '600 24px Outfit, system-ui, sans-serif';
      c.fillText(this.clubInfo.motto || 'Entrena · Compite · Conquista', 320, 180);
      c.fillStyle = '#8ce99a'; c.font = '700 20px Outfit, system-ui, sans-serif';
      c.fillText(en ? 'Stick fwd: Teleport · L/R: Turn · Trigger: Interact' : 'Stick adelante: Teletransporte · L/R: Giro · Gatillo: Usar', 320, 260);
    }
    this._relaxTex.needsUpdate = true;
  }

  _getHubBaseUrl() {
    try {
      if (typeof window !== 'undefined' && window.PP_HUB_URL) {
        return String(window.PP_HUB_URL).replace(/\/+$/, '');
      }
    } catch { /* */ }
    return '';
  }

  _getHubSyncToken() {
    try {
      const ls = (typeof window !== 'undefined' && (window.__PP_LS_NATIVO || window.localStorage)) || null;
      if (!ls) return '';
      const rawLink = ls.getItem('pp_hub_link_v1');
      if (rawLink) {
        try {
          const parsed = JSON.parse(rawLink);
          if (parsed && parsed.deviceSyncToken) return String(parsed.deviceSyncToken);
        } catch { /* */ }
      }
      const slotId = ls.getItem('pp_perfil_activo') || 'pp1';
      return ls.getItem(`${slotId}:pp_hub_sync_tok_v1`) || '';
    } catch {
      return '';
    }
  }

  _markChatReadNow() {
    this._chatUnread = 0;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(this._chatLastReadKey, new Date().toISOString());
      }
    } catch { /* */ }
    this._paintWallChatButton();
    try {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('pp-club-changed'));
      }
    } catch { /* */ }
  }

  async syncFromHub() {
    if (typeof fetch !== 'function') return false;
    try {
      const base = this._getHubBaseUrl();
      const url = base ? `${base}/api/clubs` : '/api/clubs';
      const syncToken = this._getHubSyncToken();
      const reqHeaders = syncToken ? { 'x-device-sync-token': syncToken } : undefined;
      const resp = await fetch(url, { cache: 'no-store', credentials: 'include', headers: reqHeaders });
      if (!resp.ok) return false;
      const data = await resp.json();
      const first = data && ((Array.isArray(data.myClubs) && data.myClubs[0]) || (Array.isArray(data.clubs) && data.clubs[0]));
      if (!first || !first.slug) return false;
      const detailResp = await fetch(`${url}/${encodeURIComponent(first.slug)}`, { cache: 'no-store', credentials: 'include', headers: reqHeaders });
      if (!detailResp.ok) return false;
      const detailJson = await detailResp.json();
      const detail = detailJson && detailJson.detail;
      if (!detail || !detail.club) return false;
      this.setClubInfo({
        id: detail.club.id, slug: detail.club.slug, name: detail.club.name,
        tag: detail.club.tag, motto: detail.club.motto,
        crestIcon: detail.club.crestIcon,
        division: detail.club.division,
        language: detail.club.language,
        minLevel: detail.club.minLevel,
        primaryColor: detail.club.primaryColor, accentColor: detail.club.accentColor,
      });
      if (Array.isArray(detail.members) && detail.members.length) {
        const mapped = detail.members.slice(0, CLUB_MAX_MEMBERS).map((m, i) => ({
          slot: i + 1, id: m.accountId || m.id, displayName: m.displayName || m.handle,
          handle: m.handle, avatarId: 'robot', marcoId: 'bronce', pais: '',
          level: 1 + (i % 5), role: m.role,
          online: Array.isArray(detail.presence) && detail.presence.some((p) => p.accountId === m.accountId),
        }));
        this.syncMembers(mapped);
      }
      this.ensureLocalPlayerOnWall();
      this._connectClubStream();
      return true;
    } catch {
      this.ensureLocalPlayerOnWall();
      return false;
    }
  }

  /* ================== ESPEJO 3D DE AVATAR (pared +X libre, 0 render targets) ================== */

  _buildAvatarMirror() {
    if (this._mirrorGroup) return;
    const grp = new THREE.Group();
    grp.name = 'clubAvatarMirror';

    // Panel trasero reflectante oscuro (1.56 x 2.26 m) en pared +X
    const bgCv = document.createElement('canvas');
    bgCv.width = 256; bgCv.height = 384;
    const bc = bgCv.getContext('2d');
    const gr = bc.createLinearGradient(0, 0, 0, 384);
    gr.addColorStop(0, '#1a355c');
    gr.addColorStop(0.55, '#264d7d');
    gr.addColorStop(1, '#132642');
    bc.fillStyle = gr;
    bc.fillRect(0, 0, 256, 384);
    bc.fillStyle = 'rgba(130, 195, 255, 0.08)';
    bc.beginPath(); bc.moveTo(0, 70); bc.lineTo(140, 0); bc.lineTo(220, 0); bc.lineTo(0, 160); bc.closePath(); bc.fill();
    bc.beginPath(); bc.moveTo(60, 384); bc.lineTo(256, 210); bc.lineTo(256, 275); bc.lineTo(130, 384); bc.closePath(); bc.fill();
    const bgTex = new THREE.CanvasTexture(bgCv);
    bgTex.colorSpace = THREE.SRGBColorSpace;
    bgTex.minFilter = THREE.LinearMipmapLinearFilter;
    bgTex.anisotropy = 4;
    this._mirrorBgTex = bgTex;

    const back = new THREE.Mesh(
      new THREE.PlaneGeometry(1.56, 2.26),
      new THREE.MeshBasicMaterial({ map: bgTex }),
    );
    back.position.set(6.88, 1.18, -3.35);
    back.rotation.y = -Math.PI / 2;
    grp.add(back);

    // Nicho lateral oscuro (sin luces dinamicas)
    const wallMat = new THREE.MeshLambertMaterial({ color: 0x18202c });
    const sideGeo = new THREE.BoxGeometry(0.66, 2.30, 0.06);
    const sideL = new THREE.Mesh(sideGeo, wallMat);
    sideL.position.set(6.55, 1.18, -3.35 - 0.80);
    grp.add(sideL);
    const sideR = new THREE.Mesh(sideGeo, wallMat);
    sideR.position.set(6.55, 1.18, -3.35 + 0.80);
    grp.add(sideR);
    const topBox = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 1.66), wallMat);
    topBox.position.set(6.55, 2.34, -3.35);
    grp.add(topBox);
    const baseBox = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 1.66), wallMat);
    baseBox.position.set(6.55, 0.04, -3.35);
    grp.add(baseBox);

    // Marco dorado elegante
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.28, metalness: 0.82 });
    const trimV = new THREE.BoxGeometry(0.05, 2.34, 0.06);
    const trimH = new THREE.BoxGeometry(0.05, 0.06, 1.68);
    const tL = new THREE.Mesh(trimV, goldMat); tL.position.set(6.22, 1.18, -3.35 - 0.80); grp.add(tL);
    const tR = new THREE.Mesh(trimV, goldMat); tR.position.set(6.22, 1.18, -3.35 + 0.80); grp.add(tR);
    const tT = new THREE.Mesh(trimH, goldMat); tT.position.set(6.22, 2.34, -3.35); grp.add(tT);
    const tB = new THREE.Mesh(trimH, goldMat); tB.position.set(6.22, 0.04, -3.35); grp.add(tB);
    this._mirrorFrameMats = [wallMat, goldMat];

    // Contenedor del clon reflejado del propio avatar 3D (mira a -X hacia el usuario)
    const avRoot = new THREE.Group();
    avRoot.name = 'clubMirrorAvatarRoot';
    avRoot.position.set(6.62, 0.05, -3.35);
    avRoot.rotation.set(0, -Math.PI / 2, 0);
    avRoot.visible = false;
    grp.add(avRoot);
    this._mirrorAvatarRoot = avRoot;
    this._ensureMirrorClipPlanes();

    // Luz radial suave en el suelo del nicho (reutiliza _zoneGlowTex, 0 PointLights)
    if (this._zoneGlowTex) {
      const mGlow = new THREE.Mesh(
        new THREE.PlaneGeometry(1.70, 1.70),
        new THREE.MeshBasicMaterial({
          map: this._zoneGlowTex, color: 0xe6e0ff, transparent: true, opacity: 0.30,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        }),
      );
      mGlow.position.set(6.20, 0.02, -3.35);
      mGlow.rotation.x = -Math.PI / 2;
      mGlow.renderOrder = 1;
      grp.add(mGlow);
    }

    // Cristal translucido frontal con sutil brillo diagonal (sin tapar el avatar)
    const gCv = document.createElement('canvas');
    gCv.width = 256; gCv.height = 384;
    const gc = gCv.getContext('2d');
    gc.clearRect(0, 0, 256, 384);
    const sheen = gc.createLinearGradient(0, 0, 256, 384);
    sheen.addColorStop(0.0, 'rgba(200,232,255,0.22)');
    sheen.addColorStop(0.28, 'rgba(200,232,255,0.03)');
    sheen.addColorStop(0.50, 'rgba(255,255,255,0.16)');
    sheen.addColorStop(0.62, 'rgba(200,232,255,0.02)');
    sheen.addColorStop(1.0, 'rgba(130,190,255,0.10)');
    gc.fillStyle = sheen;
    gc.fillRect(0, 0, 256, 384);
    const gTex = new THREE.CanvasTexture(gCv);
    gTex.colorSpace = THREE.SRGBColorSpace;
    this._mirrorGlassTex = gTex;
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(1.50, 2.20),
      new THREE.MeshBasicMaterial({ map: gTex, transparent: true, opacity: 0.18, depthWrite: false }),
    );
    glass.position.set(6.22, 1.18, -3.35);
    glass.rotation.y = -Math.PI / 2;
    glass.renderOrder = 3;
    grp.add(glass);

    // Cabecera superior bilingue
    const hCv = document.createElement('canvas');
    hCv.width = 512; hCv.height = 88;
    this._mirrorHeaderCv = hCv;
    const hTex = new THREE.CanvasTexture(hCv);
    hTex.colorSpace = THREE.SRGBColorSpace;
    hTex.minFilter = THREE.LinearMipmapLinearFilter;
    hTex.anisotropy = 4;
    this._mirrorHeaderTex = hTex;
    const hdr = new THREE.Mesh(
      new THREE.PlaneGeometry(1.24, 0.21),
      new THREE.MeshBasicMaterial({ map: hTex, transparent: true, depthWrite: false }),
    );
    hdr.position.set(6.20, 2.48, -3.35);
    hdr.rotation.y = -Math.PI / 2;
    hdr.renderOrder = 69;
    grp.add(hdr);

    this.root.add(grp);
    this._mirrorGroup = grp;
    this._paintMirrorHeader();
  }

  _paintMirrorHeader() {
    const cv = this._mirrorHeaderCv;
    if (!cv || !this._mirrorHeaderTex) return;
    const c = cv.getContext('2d');
    const en = _getLang() === 'en';
    c.clearRect(0, 0, 512, 88);
    _drawRoundedRect(c, 6, 8, 500, 72, 18);
    c.fillStyle = 'rgba(10,20,38,0.88)';
    c.fill();
    c.lineWidth = 4;
    c.strokeStyle = '#b197fc';
    c.stroke();
    c.fillStyle = '#f3efff';
    c.font = '800 28px Outfit, system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    let avLabel = '';
    try {
      const g = this.game;
      const avId = this._mirrorSkinId || (g && typeof g.miAvatar3DId === 'function' ? g.miAvatar3DId() : '');
      const def = (g && typeof g._av3Def === 'function' && avId) ? g._av3Def(avId) : null;
      if (def && def.nombre) avLabel = String(def.nombre);
    } catch { /* */ }
    const headerTxt = avLabel
      ? (en ? `3D MIRROR · ${avLabel}` : `ESPEJO 3D · ${avLabel}`)
      : (en ? 'MIRROR · YOUR 3D AVATAR' : 'ESPEJO · TU AVATAR 3D');
    c.fillText(headerTxt, 256, 45);
    this._mirrorHeaderTex.needsUpdate = true;
  }

  _resolveAvatarUrl(avId) {
    const g = this.game;
    const def = (g && typeof g._av3Def === 'function') ? g._av3Def(avId) : null;
    return (def && def.url) ? def.url : 'assets/avatares/maquina.glb';
  }

  _disposeObject3D(obj) {
    if (!obj) return;
    obj.traverse((o) => {
      if (!o.isMesh) return;
      try { if (o.geometry) o.geometry.dispose(); } catch { /* */ }
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m) continue;
        for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) {
          try { if (m[k]) m[k].dispose(); } catch { /* */ }
        }
        try { m.dispose(); } catch { /* */ }
      }
    });
  }

  _measureAvatarWorldBox(root) {
    root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    const tmpBox = new THREE.Box3();
    const tmpV = new THREE.Vector3();
    root.traverse((o) => {
      if (o.isMesh && o.geometry) {
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        if (o.geometry.boundingBox && !o.geometry.boundingBox.isEmpty()) {
          tmpBox.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
          box.union(tmpBox);
        }
      }
    });
    const sz = new THREE.Vector3();
    if (!box.isEmpty()) box.getSize(sz);
    // Fallback por huesos si el mesh aún no reporta tamaño válido
    if (box.isEmpty() || !Number.isFinite(sz.y) || sz.y < 0.05) {
      box.makeEmpty();
      root.traverse((o) => {
        if (o.isBone || /mixamorig:/i.test(o.name || '')) {
          o.getWorldPosition(tmpV);
          box.expandByPoint(tmpV);
        }
      });
    }
    return box;
  }

  _ensureMirrorClipPlanes() {
    if (this._mirrorClipPlanes) return this._mirrorClipPlanes;
    this.root.updateMatrixWorld(true);
    const m = this.root.matrixWorld;
    // 5 planos en espacio mundo (normal apuntando hacia el interior del nicho del espejo)
    this._mirrorClipPlanes = [
      new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(1, 0, 0), new THREE.Vector3(6.24, 0, 0)).applyMatrix4(m),
      new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -4.08)).applyMatrix4(m),
      new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, -2.62)).applyMatrix4(m),
      new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0.08, 0)).applyMatrix4(m),
      new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 2.28, 0)).applyMatrix4(m),
    ];
    return this._mirrorClipPlanes;
  }

  _loadNormalizedAvatarGLB(avId, onReady, clipPlanes = null) {
    const g = this.game;
    const def = (g && typeof g._av3Def === 'function') ? g._av3Def(avId) : null;
    const targetH = (def && Number.isFinite(def.alturaM) && def.alturaM > 0.8) ? def.alturaM : 1.72;
    const url = (def && def.url) ? def.url : 'assets/avatares/maquina.glb';
    const loader = createOptimizedGLTFLoader(g && g.renderer ? g.renderer : null);
    const isQ2 = !!(g && g.perf && g.perf.isQ2);
    const maxAniso = isQ2 ? 2 : 4;
    loader.load(
      url,
      (gltf) => {
        try {
          const model = gltf && gltf.scene;
          if (!model) { onReady(null, null); return; }
          const wrap = new THREE.Group();
          wrap.add(model);
          wrap.updateMatrixWorld(true);
          const bones = { _targetH: targetH };
          const byCleanName = {};
          model.traverse((o) => {
            if (o.isBone || /mixamorig/i.test(o.name || '')) {
              const nm = String(o.name || '');
              const clean = nm.replace(/^mixamorig\d*[:_]?/i, '');
              if (clean && !byCleanName[clean]) byCleanName[clean] = o;
              const match = nm.match(/(?:mixamorig\d*[:_])?(Hips|Spine2|Neck|Head|LeftShoulder|LeftArm|LeftForeArm|LeftHand|RightShoulder|RightArm|RightForeArm|RightHand)$/i);
              if (match) {
                const key = match[1].toLowerCase();
                if (!bones[key]) bones[key] = { bone: o, rest: o.quaternion.clone() };
              }
            }
            if (!o.isMesh) return;
            // b_female.glb / basico.glb traen scale [100,100,100] con vértices de 1 cm ->
            // frustumCulled=false evita que Three.js los descarte en el espejo.
            o.frustumCulled = false;
            o.castShadow = false;
            o.receiveShadow = false;
            if (o.isSkinnedMesh && o.skeleton && typeof o.skeleton.update === 'function') {
              try { o.skeleton.update(); } catch { /* */ }
            }
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            for (const m of mats) {
              if (!m) continue;
              if (m.map) m.map.anisotropy = Math.min(maxAniso, m.map.anisotropy || maxAniso);
              if (m.envMapIntensity !== undefined) m.envMapIntensity = 1.9;
              if (m.emissive && m.emissive.isColor) {
                if ((m.emissiveIntensity || 0) < 0.36) {
                  m.emissive.setHex(0x2b364d);
                  m.emissiveIntensity = 0.36;
                }
              }
              if (clipPlanes) {
                m.clippingPlanes = clipPlanes;
                m.clipShadows = false;
                m.needsUpdate = true;
              }
            }
          });
          // Medir bounds reales tras updateMatrixWorld(true) (incluye scale 100 de Mixamo/Tripo)
          const box = this._measureAvatarWorldBox(wrap);
          const sz = new THREE.Vector3();
          box.getSize(sz);
          if (!box.isEmpty() && sz.y > 0.05 && Number.isFinite(sz.y)) {
            const sc = targetH / sz.y;
            model.scale.multiplyScalar(sc);
            wrap.updateMatrixWorld(true);
            const box2 = this._measureAvatarWorldBox(wrap);
            if (!box2.isEmpty()) {
              model.position.y -= box2.min.y;
              const cx = (box2.min.x + box2.max.x) * 0.5;
              const cz = (box2.min.z + box2.max.z) * 0.5;
              model.position.x -= cx;
              model.position.z -= cz;
            }
          }
          // Guardar pose bind de IK y longitudes reales tras normalizar a targetH (wrap en identidad)
          wrap.updateMatrixWorld(true);
          const chainPairs = [
            ['leftarm', 'leftforearm', '_lenL1'],
            ['leftforearm', 'lefthand', '_lenL2'],
            ['rightarm', 'rightforearm', '_lenR1'],
            ['rightforearm', 'righthand', '_lenR2'],
          ];
          const pA = new THREE.Vector3();
          const pB = new THREE.Vector3();
          for (const [kA, kB, lenKey] of chainPairs) {
            const eA = bones[kA];
            const eB = bones[kB];
            if (eA && eA.bone && eA.bone.parent && eB && eB.bone) {
              eA.mBindBone = eA.bone.matrixWorld.clone();
              eA.mBindParentInv = eA.bone.parent.matrixWorld.clone().invert();
              eA.dChildLocal = eB.bone.position.clone();
              eA.bone.getWorldPosition(pA);
              eB.bone.getWorldPosition(pB);
              bones[lenKey] = pA.distanceTo(pB);
            }
          }
          // Calibrar altura exacta de ojos y elipsoide asimetrico real por vertices (torso + cabeza)
          if (bones.head && bones.head.bone) {
            const pHead = new THREE.Vector3();
            bones.head.bone.getWorldPosition(pHead);
            bones._eyeRatio = THREE.MathUtils.clamp((pHead.y + 0.08) / targetH, 0.78, 0.93);
          } else {
            bones._eyeRatio = 0.85;
          }
          if (bones.leftarm && bones.rightarm) {
            const pLA = new THREE.Vector3();
            const pRA = new THREE.Vector3();
            const pHips = new THREE.Vector3();
            const pNeck = new THREE.Vector3();
            bones.leftarm.bone.getWorldPosition(pLA);
            bones.rightarm.bone.getWorldPosition(pRA);
            const hasHips = !!(bones.hips && bones.hips.bone);
            if (hasHips) bones.hips.bone.getWorldPosition(pHips);
            const hasNeck = !!(bones.neck && bones.neck.bone);
            if (hasNeck) bones.neck.bone.getWorldPosition(pNeck);
            const shW = Math.max(0.16, Math.abs(pLA.x - pRA.x) * 0.5);
            const cx = (pLA.x + pRA.x) * 0.5;
            const yMin = hasHips ? (pHips.y - 0.16) : (pLA.y - 0.72);
            const yMax = pLA.y + 0.04;
            // Escanear vertices reales del torso (excluyendo brazos extendidos)
            let minZ = 9, maxZ = -9, maxWaistAbsX = 0, found = 0;
            const tv = new THREE.Vector3();
            wrap.updateMatrixWorld(true);
            model.traverse((o) => {
              if (!o.isMesh || !o.geometry?.attributes?.position) return;
              const pos = o.geometry.attributes.position;
              const step = pos.count > 4000 ? 2 : 1;
              for (let vi = 0; vi < pos.count; vi += step) {
                tv.fromBufferAttribute(pos, vi).applyMatrix4(o.matrixWorld);
                if (tv.y < yMin || tv.y > yMax) continue;
                if (Math.abs(tv.x - cx) > shW * 1.02) continue;
                if (tv.z < minZ) minZ = tv.z;
                if (tv.z > maxZ) maxZ = tv.z;
                if (tv.y < pLA.y - 0.10) {
                  const ax = Math.abs(tv.x - cx);
                  if (ax > maxWaistAbsX && ax < shW * 0.94) maxWaistAbsX = ax;
                }
                found++;
              }
            });
            const frontZ = (found > 20) ? maxZ : ((pLA.z + pRA.z) * 0.5 + 0.15);
            const backZ = (found > 20) ? minZ : ((pLA.z + pRA.z) * 0.5 - 0.14);
            const waistHalfX = Math.min(shW * 0.84, maxWaistAbsX > 0.10 ? maxWaistAbsX : shW * 0.76);
            bones._body = {
              torso: {
                cx,
                cz: (frontZ + backZ) * 0.5,
                frontZ,
                backZ,
                waistHalfX,
                shoulderY: pLA.y,
                shoulderHalfW: shW,
                yMin,
                yMax,
              },
              head: {
                cx,
                cz: hasNeck ? pNeck.z : (frontZ + backZ) * 0.5,
                rx: 0.135,
                rz: 0.16,
                yMin: hasNeck ? pNeck.y : (pLA.y + 0.08),
                yMax: targetH + 0.06,
              },
            };
            bones._torso = bones._body.torso;
          }
          // Calibrar base anatomica de muñecas y 20 huesos de dedos por mano (Thumb..Pinky 1..3)
          const FINGER_NAMES = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];
          const fingerRig = { left: {}, right: {} };
          for (const side of ['Left', 'Right']) {
            const sideKey = side.toLowerCase();
            const hBone = byCleanName[side + 'Hand'];
            const mid1 = byCleanName[side + 'HandMiddle1'];
            const idx1 = byCleanName[side + 'HandIndex1'];
            const pnk1 = byCleanName[side + 'HandPinky1'];
            const thb2 = byCleanName[side + 'HandThumb2'];
            if (!hBone || !mid1 || !idx1 || !pnk1) continue;
            const pHand = new THREE.Vector3();
            const pMid1 = new THREE.Vector3();
            const pIdx1 = new THREE.Vector3();
            const pPnk1 = new THREE.Vector3();
            const pThb2 = new THREE.Vector3();
            hBone.getWorldPosition(pHand);
            mid1.getWorldPosition(pMid1);
            idx1.getWorldPosition(pIdx1);
            pnk1.getWorldPosition(pPnk1);
            if (thb2) thb2.getWorldPosition(pThb2);
            const eFinger = new THREE.Vector3().subVectors(pMid1, pHand).normalize();
            const eRadialRaw = new THREE.Vector3().subVectors(pIdx1, pPnk1).normalize();
            const ePalm = new THREE.Vector3().crossVectors(eFinger, eRadialRaw).normalize();
            if (thb2 && ePalm.dot(new THREE.Vector3().subVectors(pThb2, pMid1)) < 0) ePalm.negate();
            // Base ortogonal dextrogira: LeftHand r=cross(ePalm,eFinger), RightHand r=cross(eFinger,ePalm)
            const eR = (side === 'Left')
              ? new THREE.Vector3().crossVectors(ePalm, eFinger).normalize()
              : new THREE.Vector3().crossVectors(eFinger, ePalm).normalize();
            const ePOrtho = (side === 'Left')
              ? new THREE.Vector3().crossVectors(eFinger, eR).normalize()
              : new THREE.Vector3().crossVectors(eR, eFinger).normalize();
            const hEntry = bones[sideKey + 'hand'];
            if (hEntry && hEntry.bone) {
              const mBindBasis = new THREE.Matrix4().makeBasis(eR, ePOrtho, eFinger);
              hEntry.mHandBindBasisT = mBindBasis.clone().transpose();
              hEntry.qHandBindW = new THREE.Quaternion();
              hEntry.bone.getWorldQuaternion(hEntry.qHandBindW);
            }
            const handCurlAxisW = new THREE.Vector3().crossVectors(eFinger, ePalm).normalize();
            const pPalmCenter = pHand.clone().addScaledVector(eFinger, 0.055).addScaledVector(ePalm, 0.045);
            for (const f of FINGER_NAMES) {
              const b1 = byCleanName[side + 'Hand' + f + '1'];
              const b2 = byCleanName[side + 'Hand' + f + '2'];
              const b3 = byCleanName[side + 'Hand' + f + '3'];
              const b4 = byCleanName[side + 'Hand' + f + '4'];
              const rawChain = [b1, b2, b3].filter(Boolean);
              const tip = b4 || b3 || b2;
              if (!rawChain.length || !tip) continue;
              const pTip0 = new THREE.Vector3();
              tip.getWorldPosition(pTip0);
              const d0 = pTip0.distanceTo(pPalmCenter);
              const bindCurl0 = (f === 'Thumb')
                ? THREE.MathUtils.clamp((0.18 - d0) / 0.10, 0, 0.5)
                : THREE.MathUtils.clamp((0.235 - d0) / 0.165, 0, 0.88);
              const chain = [];
              for (let k = 0; k < rawChain.length; k++) {
                const bone = rawChain[k];
                let axisW = handCurlAxisW;
                if (f === 'Thumb') {
                  const next = [b2, b3, b4][k] || tip;
                  const pBn = new THREE.Vector3();
                  const pNx = new THREE.Vector3();
                  bone.getWorldPosition(pBn);
                  next.getWorldPosition(pNx);
                  const segW = new THREE.Vector3().subVectors(pNx, pBn);
                  if (segW.lengthSq() < 1e-8) segW.copy(eFinger);
                  segW.normalize();
                  const toward = new THREE.Vector3().subVectors(pPalmCenter, pTip0);
                  if (toward.lengthSq() < 1e-8) toward.copy(ePalm);
                  toward.normalize();
                  axisW = new THREE.Vector3().crossVectors(segW, toward);
                  if (axisW.lengthSq() < 1e-6) axisW.copy(handCurlAxisW);
                  axisW.normalize();
                }
                const qBW = new THREE.Quaternion();
                bone.getWorldQuaternion(qBW);
                const axisLocal = axisW.clone().applyQuaternion(qBW.invert()).normalize();
                chain.push({ bone, rest: bone.quaternion.clone(), axisLocal });
              }
              fingerRig[sideKey][f.toLowerCase()] = { chain, bindCurl0 };
            }
          }
          bones._fingers = fingerRig;
          onReady(wrap, bones);
        } catch (err) {
          console.warn('[ClubSocial] error normalizando avatar espejo:', err);
          onReady(null, null);
        }
      },
      undefined,
      () => onReady(null, null),
    );
  }

  _syncMirrorAvatar() {
    if (!this._mirrorAvatarRoot || this._mirrorLoading) return;
    const g = this.game;
    if (g && typeof g._av3AsegurarCatalogo === 'function' && !this._mirrorCatDone && !this._mirrorCatWait) {
      const catP = g._av3AsegurarCatalogo();
      if (catP && typeof catP.then === 'function') {
        this._mirrorCatWait = true;
        catP.then(() => {
          this._mirrorCatWait = false;
          this._mirrorCatDone = true;
          if (this.active && !this._mirrorLoading) {
            const nextId = (typeof g.miAvatar3DId === 'function') ? g.miAvatar3DId() : 'maquina';
            if (!this._mirrorModel || this._mirrorSkinId !== nextId) this._syncMirrorAvatar();
          }
        }).catch(() => {
          this._mirrorCatWait = false;
          this._mirrorCatDone = true;
        });
      } else {
        this._mirrorCatDone = true;
      }
    }
    const avId = (g && typeof g.miAvatar3DId === 'function') ? g.miAvatar3DId() : 'maquina';
    if (this._mirrorModel && this._mirrorSkinId === avId) return;
    this._mirrorLoading = true;
    const clipPlanes = this._ensureMirrorClipPlanes();
    this._loadNormalizedAvatarGLB(avId, (model, bones) => {
      this._mirrorLoading = false;
      if (!this._mirrorAvatarRoot) {
        this._disposeObject3D(model);
        return;
      }
      if (this._mirrorModel) {
        this._mirrorAvatarRoot.remove(this._mirrorModel);
        this._disposeObject3D(this._mirrorModel);
        this._mirrorModel = null;
        this._mirrorBones = null;
      }
      if (!model) return;
      this._mirrorModel = model;
      this._mirrorSkinId = avId;
      this._mirrorBones = bones;
      this._mirrorTargetH = (bones && Number.isFinite(bones._targetH)) ? bones._targetH : 1.68;
      this._mirrorSmooth.init = false;
      this._mirrorSmooth.hasR = false;
      this._mirrorSmooth.hasL = false;
      this._mirrorAvatarRoot.add(model);
      this._mirrorAvatarRoot.visible = false;
      this._paintMirrorHeader();
    }, clipPlanes);
  }

  _applyMirrorBoneWorldDelta(entry, qDeltaWorld) {
    if (!entry || !entry.bone || !entry.bone.parent) return;
    const p = entry.bone.parent;
    p.getWorldQuaternion(this._qTmp);
    this._qTmp2.copy(this._qTmp).invert().multiply(qDeltaWorld).multiply(this._qTmp).multiply(entry.rest);
    entry.bone.quaternion.copy(this._qTmp2);
  }

  _solveMirrorTwoBone(shoulderW, targetW, poleW, lenA, lenB, outElbowW, outWristW) {
    const d = this._vIkDir.subVectors(targetW, shoulderW);
    let dist = d.length();
    if (dist < 1e-5) {
      d.set(0, -1, 0);
      dist = 1e-5;
    } else {
      d.divideScalar(dist);
    }
    const minReach = Math.abs(lenA - lenB) + 0.008;
    const maxReach = (lenA + lenB) * 0.996;
    const clampedDist = THREE.MathUtils.clamp(dist, minReach, maxReach);
    if (Math.abs(clampedDist - dist) > 1e-5) {
      outWristW.copy(shoulderW).addScaledVector(d, clampedDist);
      dist = clampedDist;
    } else {
      outWristW.copy(targetW);
    }
    const dotPole = poleW.dot(d);
    const po = this._vIkC.copy(poleW).addScaledVector(d, -dotPole);
    if (po.lengthSq() < 1e-6) {
      po.set(0, -1, 0).addScaledVector(d, -d.y);
      if (po.lengthSq() < 1e-6) po.set(1, 0, 0);
    }
    po.normalize();
    const cosA = THREE.MathUtils.clamp((lenA * lenA + dist * dist - lenB * lenB) / (2 * lenA * dist), -1, 1);
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    outElbowW.copy(shoulderW).addScaledVector(d, lenA * cosA).addScaledVector(po, lenA * sinA);
  }

  _aimMirrorBoneFromRest(entry, childBone, desiredChildPosW) {
    if (!entry || !entry.bone || !entry.bone.parent || !childBone || !entry.mBindParentInv || !entry.mBindBone) return;
    const bone = entry.bone;
    bone.parent.updateWorldMatrix(true, false);
    this._mIk1.copy(bone.parent.matrixWorld).multiply(entry.mBindParentInv);
    this._mIk2.copy(this._mIk1).multiply(entry.mBindBone);
    this._vIkRestDir.copy(entry.dChildLocal).applyMatrix4(this._mIk2);
    const me = this._mIk2.elements;
    this._vIkRestDir.x -= me[12];
    this._vIkRestDir.y -= me[13];
    this._vIkRestDir.z -= me[14];
    bone.getWorldPosition(this._vIkShoulder);
    this._vIkDir.subVectors(desiredChildPosW, this._vIkShoulder);
    if (this._vIkDir.lengthSq() < 1e-8 || this._vIkRestDir.lengthSq() < 1e-8) return;
    this._vIkRestDir.normalize();
    this._vIkDir.normalize();
    this._qIk1.setFromUnitVectors(this._vIkRestDir, this._vIkDir);
    this._mIk3.makeRotationFromQuaternion(this._qIk1).multiply(this._mIk2);
    this._mIk4.copy(bone.parent.matrixWorld).invert().multiply(this._mIk3);
    this._mIk4.decompose(this._vIkA, this._qIk2, this._vIkB);
    bone.quaternion.copy(this._qIk2);
    bone.updateMatrixWorld(true);
  }

  _pushOutOfTorsoLocal(ptLocal, body, marginX, marginFrontZ, marginBackZ, sideSign) {
    if (!body) return false;
    const torso = body.torso || body;
    let pushed = false;
    // 1) Exclusion asimetrica de torso (frente generoso contra pecho/abdomen, lateral ajustado bajo hombro)
    if (torso && ptLocal.y >= torso.yMin && ptLocal.y <= torso.yMax) {
      const rx = (torso.waistHalfX || torso.rx || 0.16) + marginX;
      const cz = torso.cz || 0;
      const fZ = (torso.frontZ != null ? torso.frontZ : (cz + (torso.rz || 0.14))) + marginFrontZ;
      const bZ = (torso.backZ != null ? torso.backZ : (cz - (torso.rz || 0.14))) - marginBackZ;
      const dx = ptLocal.x - (torso.cx || 0);
      const dz = ptLocal.z - cz;
      const isFront = dz >= 0;
      const rz = Math.max(0.08, isFront ? (fZ - cz) : (cz - bZ));
      const nx = dx / rx;
      const nz = dz / rz;
      const r2 = nx * nx + nz * nz;
      if (r2 < 1.0) {
        let ux = nx;
        let uz = nz;
        const r = Math.sqrt(r2);
        if (r < 0.14) {
          ux = sideSign * 0.25;
          uz = 0.968;
        } else {
          ux /= r;
          uz /= r;
          // Si la mano se acerca desde delante o el centro, sacarla siempre hacia delante (+Z)
          if (dz >= -0.025 && uz < 0.55) {
            uz = Math.max(uz, 0.72);
            const n2 = Math.hypot(ux, uz);
            ux /= n2;
            uz /= n2;
          }
        }
        ptLocal.x = (torso.cx || 0) + ux * rx;
        ptLocal.z = cz + uz * (uz >= 0 ? Math.max(0.08, fZ - cz) : Math.max(0.08, cz - bZ));
        pushed = true;
      }
    }
    // 2) Exclusion de cabeza/cuello si la mano sube hacia la cara
    const hd = body.head;
    if (hd && ptLocal.y >= hd.yMin && ptLocal.y <= hd.yMax) {
      const hrx = hd.rx + Math.max(0.025, marginX);
      const hrz = hd.rz + Math.max(0.045, marginFrontZ * 0.8);
      const hdx = ptLocal.x - hd.cx;
      const hdz = ptLocal.z - hd.cz;
      const hnx = hdx / hrx;
      const hnz = hdz / hrz;
      const hr2 = hnx * hnx + hnz * hnz;
      if (hr2 < 1.0) {
        const hr = Math.sqrt(hr2);
        const hux = hr < 0.12 ? sideSign * 0.45 : hnx / hr;
        const huz = hr < 0.12 ? 0.893 : hnz / hr;
        ptLocal.x = hd.cx + hux * hrx;
        ptLocal.z = hd.cz + huz * hrz;
        pushed = true;
      }
    }
    return pushed;
  }

  _classifyHandPose(st) {
    const { trigger, grip, thumbTouch } = st;
    let pose = 'open';
    let t = 0.06, idx = 0.06, mid = 0.06, rng = 0.06, pnk = 0.06;
    let grabbing = false;
    let pinching = false;
    let pointing = false;

    if (grip > 0.55 && trigger > 0.55) {
      pose = 'grab';
      grabbing = true;
      t = 0.82; idx = 0.96; mid = 0.98; rng = 0.98; pnk = 0.96;
    } else if (grip > 0.45 && trigger < 0.30 && thumbTouch < 0.25) {
      pose = 'thumbs_up';
      grabbing = true;
      t = 0.02;
      idx = 0.92; mid = 0.95; rng = 0.96; pnk = 0.94;
    } else if (grip > 0.55 && trigger < 0.30) {
      pose = 'point';
      pointing = true;
      t = thumbTouch > 0.5 ? 0.58 : 0.25;
      idx = 0.04;
      mid = 0.95; rng = 0.96; pnk = 0.95;
    } else if (trigger > 0.55 && grip < 0.35) {
      pose = 'pinch';
      pinching = true;
      t = 0.62;
      idx = 0.72;
      mid = 0.22; rng = 0.18; pnk = 0.12;
    } else {
      const baseCurl = Math.max(0, grip * 0.85);
      idx = Math.max(0.06, trigger * 0.95, baseCurl * 0.6);
      mid = Math.max(0.06, baseCurl);
      rng = Math.max(0.06, baseCurl * 1.02);
      pnk = Math.max(0.06, baseCurl * 0.98);
      t = Math.max(0.06, thumbTouch * 0.55 + baseCurl * 0.35);
      grabbing = grip > 0.65;
      pinching = trigger > 0.65 && grip < 0.35;
      pointing = grip > 0.5 && trigger < 0.25;
    }
    st.thumb = t; st.index = idx; st.middle = mid; st.ring = rng; st.pinky = pnk;
    st.pose = pose;
    st.grabbing = grabbing;
    st.pinching = pinching;
    st.pointing = pointing;
  }

  /** Muestrea trigger/grip/thumbTouch de los mandos XR (Zero-GC, reusable para tablero de conquista). */
  _sampleHandGestures(dt) {
    const g = this.game;
    const raw = {
      left:  { trigger: 0, grip: 0, thumbTouch: 0, seen: false },
      right: { trigger: 0, grip: 0, thumbTouch: 0, seen: false },
    };
    const readGamepad = (handKey, gp) => {
      if (!gp || !gp.buttons || !raw[handKey]) return;
      const b = gp.buttons;
      const trig = b[0] ? (typeof b[0].value === 'number' ? b[0].value : (b[0].pressed ? 1 : 0)) : 0;
      const grp = b[1] ? (typeof b[1].value === 'number' ? b[1].value : (b[1].pressed ? 1 : 0)) : 0;
      const thb = (b[3]?.touched || b[3]?.pressed || b[4]?.touched || b[4]?.pressed || b[5]?.touched || b[5]?.pressed) ? 1 : 0;
      raw[handKey].trigger = THREE.MathUtils.clamp(trig, 0, 1);
      raw[handKey].grip = THREE.MathUtils.clamp(grp, 0, 1);
      raw[handKey].thumbTouch = thb;
      raw[handKey].seen = true;
    };
    if (g && g.renderer?.xr?.isPresenting) {
      if (g.sources && g.handOf) {
        for (let i = 0; i < g.sources.length; i++) {
          const src = g.sources[i];
          if (!src || !src.gamepad) continue;
          const hk = g.handOf[i] === 'left' ? 'left' : 'right';
          readGamepad(hk, src.gamepad);
        }
      }
      const session = g.renderer.xr.getSession ? g.renderer.xr.getSession() : null;
      if (session && session.inputSources) {
        for (const src of session.inputSources) {
          if (!src || !src.gamepad) continue;
          const hk = src.handedness === 'left' ? 'left' : (src.handedness === 'right' ? 'right' : null);
          if (hk && !raw[hk].seen) readGamepad(hk, src.gamepad);
        }
      }
    }
    const alpha = 1 - Math.exp(-18 * (Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.05) : 0.016));
    for (const hk of ['left', 'right']) {
      const ov = this._handGestureOverrides[hk];
      const st = this._handGestures[hk];
      if (ov) {
        st.trigger = THREE.MathUtils.clamp(ov.trigger ?? 0, 0, 1);
        st.grip = THREE.MathUtils.clamp(ov.grip ?? 0, 0, 1);
        st.thumbTouch = ov.thumbTouch ? 1 : 0;
      } else {
        st.trigger += (raw[hk].trigger - st.trigger) * alpha;
        st.grip += (raw[hk].grip - st.grip) * alpha;
        st.thumbTouch += (raw[hk].thumbTouch - st.thumbTouch) * alpha;
      }
      this._classifyHandPose(st);
    }
  }

  /** API publica reusable (p.ej. agarrar/soltar piezas en Terreno de Conquista). */
  getHandGesture(hand = 'right') {
    const hk = hand === 'left' ? 'left' : 'right';
    return this._handGestures[hk];
  }

  setHandGestureOverride(hand, stateOrNull) {
    const hk = hand === 'left' ? 'left' : 'right';
    if (!stateOrNull) {
      this._handGestureOverrides[hk] = null;
      return;
    }
    if (typeof stateOrNull === 'string') {
      const map = {
        open:      { trigger: 0, grip: 0, thumbTouch: 0 },
        point:     { trigger: 0, grip: 1, thumbTouch: 1 },
        pinch:     { trigger: 1, grip: 0, thumbTouch: 1 },
        grab:      { trigger: 1, grip: 1, thumbTouch: 1 },
        thumbs_up: { trigger: 0, grip: 0.85, thumbTouch: 0 },
      };
      this._handGestureOverrides[hk] = map[stateOrNull] || map.open;
    } else {
      this._handGestureOverrides[hk] = {
        trigger: stateOrNull.trigger ?? 0,
        grip: stateOrNull.grip ?? 0,
        thumbTouch: stateOrNull.thumbTouch ? 1 : 0,
      };
    }
    const st = this._handGestures[hk];
    const ov = this._handGestureOverrides[hk];
    st.trigger = ov.trigger; st.grip = ov.grip; st.thumbTouch = ov.thumbTouch;
    this._classifyHandPose(st);
  }

  _applyMirrorHandOrientation(handEntry, ctrlGrip, qRootW, qRootInv, isRealRight, sideKey, alpha) {
    if (!handEntry || !handEntry.bone || !handEntry.bone.parent) return;
    if (!ctrlGrip || !handEntry.mHandBindBasisT || !handEntry.qHandBindW) {
      handEntry.bone.quaternion.slerp(handEntry.rest, alpha);
      return;
    }
    ctrlGrip.getWorldQuaternion(this._qHand1);
    // Pasar rotacion del mando al espacio local de clubRoot
    this._qHand2.copy(qRootInv).multiply(this._qHand1);
    // Forward del mando y normal interior de palma real en espacio clubRoot
    this._vHandFwd.set(0, 0, -1).applyQuaternion(this._qHand2);
    this._vHandUp.set(isRealRight ? -1 : 1, 0, 0).applyQuaternion(this._qHand2);
    // Reflejo en plano espejo X_club (negar componente X)
    this._vHandFwd.x = -this._vHandFwd.x;
    this._vHandUp.x = -this._vHandUp.x;
    if (this._vHandFwd.lengthSq() < 1e-6 || this._vHandUp.lengthSq() < 1e-6) return;
    this._vHandFwd.normalize();
    // Ortogonalizar palma contra eje de dedos
    this._vHandUp.addScaledVector(this._vHandFwd, -this._vHandUp.dot(this._vHandFwd));
    if (this._vHandUp.lengthSq() < 1e-6) return;
    this._vHandUp.normalize();
    // Reconstruir eje radial dextrogiro para el lado reflejado
    if (sideKey === 'left') {
      this._vHandRight.crossVectors(this._vHandUp, this._vHandFwd).normalize();
    } else {
      this._vHandRight.crossVectors(this._vHandFwd, this._vHandUp).normalize();
    }
    this._mHand1.makeBasis(this._vHandRight, this._vHandUp, this._vHandFwd);
    // Llevar base destino de clubRoot -> mundo -> compensar bind basis de la mano
    this._mHand2.makeRotationFromQuaternion(qRootW).multiply(this._mHand1).multiply(handEntry.mHandBindBasisT);
    this._qHand1.setFromRotationMatrix(this._mHand2).multiply(handEntry.qHandBindW);
    // Pasar a local del antebrazo y acotar giro excesivo de muñeca (<= 73 deg)
    handEntry.bone.parent.updateWorldMatrix(true, false);
    handEntry.bone.parent.getWorldQuaternion(this._qHand2);
    this._qHand2.invert().multiply(this._qHand1);
    const maxTwist = 1.28;
    const ang = this._qHand2.angleTo(handEntry.rest);
    if (ang > maxTwist && ang > 1e-4) {
      this._qHand2.copy(handEntry.rest).slerp(this._qHand2, maxTwist / ang);
    }
    handEntry.bone.quaternion.slerp(this._qHand2, alpha);
  }

  _applyMirrorFingers(sideKey, gState) {
    const bones = this._mirrorBones;
    const rig = bones && bones._fingers && bones._fingers[sideKey];
    if (!rig || !gState) return;
    const names = ['thumb', 'index', 'middle', 'ring', 'pinky'];
    for (let i = 0; i < names.length; i++) {
      const fn = names[i];
      const fData = rig[fn];
      if (!fData || !fData.chain) continue;
      const curl = gState[fn] || 0;
      const eff = curl - fData.bindCurl0;
      const maxA = fn === 'thumb' ? [0.58, 0.52, 0.36] : [0.92, 1.12, 0.78];
      for (let k = 0; k < fData.chain.length; k++) {
        const ph = fData.chain[k];
        this._qHand1.setFromAxisAngle(ph.axisLocal, eff * (maxA[k] || 0.5));
        ph.bone.quaternion.copy(ph.rest).multiply(this._qHand1);
      }
    }
  }

  _constrainElbowOutsideTorso(elbowLocal, shoulderLocal, len1, body, sideSign) {
    const torso = body && (body.torso || body);
    for (let it = 0; it < 4; it++) {
      if (!this._pushOutOfTorsoLocal(elbowLocal, body, 0.016, 0.048, 0.040, sideSign)) break;
      elbowLocal.sub(shoulderLocal);
      const elLen = elbowLocal.length();
      if (elLen > 1e-4) elbowLocal.multiplyScalar(len1 / elLen);
      else elbowLocal.set(sideSign * len1 * 0.25, -len1 * 0.94, len1 * 0.22);
      elbowLocal.add(shoulderLocal);
    }
    // Comprobar punto medio del brazo superior (hombro -> codo) para evitar que se meta en costillas
    if (torso) {
      const umx = (shoulderLocal.x + elbowLocal.x) * 0.5;
      const umy = (shoulderLocal.y + elbowLocal.y) * 0.5;
      const umz = (shoulderLocal.z + elbowLocal.z) * 0.5;
      this._vTmp2.set(umx, umy, umz);
      if (this._pushOutOfTorsoLocal(this._vTmp2, body, 0.016, 0.042, 0.036, sideSign)) {
        elbowLocal.x += (this._vTmp2.x - umx) * 1.4;
        elbowLocal.z += (this._vTmp2.z - umz) * 1.4;
        elbowLocal.sub(shoulderLocal).normalize().multiplyScalar(len1).add(shoulderLocal);
      }
    }
    if (torso && elbowLocal.y >= torso.yMin && elbowLocal.y <= torso.yMax) {
      this._vTmp2.copy(elbowLocal);
      if (this._pushOutOfTorsoLocal(this._vTmp2, body, 0.016, 0.048, 0.040, sideSign)) {
        elbowLocal.set(
          shoulderLocal.x + sideSign * len1 * 0.42,
          Math.max(torso.yMin + 0.04, shoulderLocal.y - len1 * 0.78),
          shoulderLocal.z + len1 * 0.46,
        );
        elbowLocal.sub(shoulderLocal).normalize().multiplyScalar(len1).add(shoulderLocal);
      }
    }
  }

  _solveMirrorArmWithTorsoGuard(
    armEntry, foreEntry, handEntry, len1, len2,
    targetClubLocal, sideKey, sideSign, body, optScale,
    ar, ctrlGrip, realHandKey, qRootW, qRootInv, qAvW, smoothAlpha,
  ) {
    if (!armEntry || !foreEntry || !handEntry || len1 <= 0.05 || len2 <= 0.05) return;
    const torso = body && (body.torso || body);
    // Convertir target a espacio mundo y luego a espacio local normalizado de avRoot
    this._vTmp3.copy(targetClubLocal);
    this.root.localToWorld(this._vTmp3);
    ar.worldToLocal(this._vIkLocal1.copy(this._vTmp3));
    // 1) Empujar muñeca fuera de torso/cabeza con margen frontal generoso (sin empujar brazos hacia los lados)
    this._pushOutOfTorsoLocal(this._vIkLocal1, body, 0.032, 0.072, 0.048, sideSign);
    // Hombro en espacio local normalizado de avRoot
    armEntry.bone.getWorldPosition(this._vIkShoulder);
    ar.worldToLocal(this._vIkLocal2.copy(this._vIkShoulder));
    // Polo anatomico dinamico:
    // - Si el brazo baja relajado al costado: polo atras (codo recto, nunca «en jarra»)
    // - Si cruza delante del pecho: polo abierto y adelantado
    const tCx = torso ? (torso.cx || 0) : 0;
    const tShY = torso ? (torso.shoulderY != null ? torso.shoulderY : this._vIkLocal2.y) : this._vIkLocal2.y;
    const tWaist = torso ? (torso.waistHalfX || 0.16) : 0.16;
    const isHangingLow = (this._vIkLocal1.y < tShY - 0.36) && (Math.abs(this._vIkLocal1.x - tCx) >= tWaist * 0.78);
    if (isHangingLow) {
      this._vIkPole.set(sideSign * 0.22, -0.18, -0.95).applyQuaternion(qAvW).normalize();
    } else {
      const crossIn = THREE.MathUtils.clamp(-sideSign * (this._vIkLocal1.x - tCx) / 0.22, 0, 1);
      this._vIkPole.set(sideSign * (0.58 + 0.36 * crossIn), -0.58, -0.28 + 0.56 * crossIn).applyQuaternion(qAvW).normalize();
    }
    // Resolver IK 2 huesos en espacio mundo
    this._vTmp3.copy(this._vIkLocal1);
    ar.localToWorld(this._vTmp3);
    this._solveMirrorTwoBone(
      this._vIkShoulder, this._vTmp3, this._vIkPole,
      len1 * optScale, len2 * optScale,
      this._vIkElbow, this._vIkWrist,
    );
    // 2) Restringir codo EXACTAMENTE sobre esfera(hombro, len1) y fuera del torso
    ar.worldToLocal(this._vIkLocal3.copy(this._vIkElbow));
    this._constrainElbowOutsideTorso(this._vIkLocal3, this._vIkLocal2, len1, body, sideSign);
    // 3) Comprobar 3 puntos a lo largo del antebrazo (0.30, 0.55, 0.80) y muñeca respecto al codo ya seguro
    ar.worldToLocal(this._vIkLocal1.copy(this._vIkWrist));
    this._pushOutOfTorsoLocal(this._vIkLocal1, body, 0.032, 0.072, 0.048, sideSign);
    const ts = [0.30, 0.55, 0.80];
    for (let it = 0; it < 3; it++) {
      let anyHit = false;
      for (let s = 0; s < ts.length; s++) {
        const u = ts[s];
        const mx = this._vIkLocal3.x + (this._vIkLocal1.x - this._vIkLocal3.x) * u;
        const my = this._vIkLocal3.y + (this._vIkLocal1.y - this._vIkLocal3.y) * u;
        const mz = this._vIkLocal3.z + (this._vIkLocal1.z - this._vIkLocal3.z) * u;
        this._vTmp2.set(mx, my, mz);
        if (this._pushOutOfTorsoLocal(this._vTmp2, body, 0.020, 0.056, 0.042, sideSign)) {
          anyHit = true;
          this._vIkLocal1.x += (this._vTmp2.x - mx) * (1.15 / Math.max(0.35, u));
          this._vIkLocal1.z += (this._vTmp2.z - mz) * (1.15 / Math.max(0.35, u));
          this._pushOutOfTorsoLocal(this._vIkLocal1, body, 0.032, 0.072, 0.048, sideSign);
        }
      }
      if (!anyHit) break;
    }
    // Re-proyectar muñeca a distancia exacta len2 desde el codo y validar margen frontal final
    const fx = this._vIkLocal1.x - this._vIkLocal3.x;
    const fy = this._vIkLocal1.y - this._vIkLocal3.y;
    const fz = this._vIkLocal1.z - this._vIkLocal3.z;
    const fLen = Math.hypot(fx, fy, fz);
    if (fLen > 1e-4) {
      this._vIkLocal1.set(
        this._vIkLocal3.x + (fx / fLen) * len2,
        this._vIkLocal3.y + (fy / fLen) * len2,
        this._vIkLocal3.z + (fz / fLen) * len2,
      );
      this._pushOutOfTorsoLocal(this._vIkLocal1, body, 0.032, 0.072, 0.048, sideSign);
    }
    this._vIkElbow.copy(this._vIkLocal3);
    ar.localToWorld(this._vIkElbow);
    this._vIkWrist.copy(this._vIkLocal1);
    ar.localToWorld(this._vIkWrist);
    // Orientar brazo y antebrazo
    this._aimMirrorBoneFromRest(armEntry, foreEntry.bone, this._vIkElbow);
    this._aimMirrorBoneFromRest(foreEntry, handEntry.bone, this._vIkWrist);
    // Orientacion de muñeca y 20 huesos de dedos
    const isRealRight = realHandKey === 'right';
    this._applyMirrorHandOrientation(handEntry, ctrlGrip, qRootW, qRootInv, isRealRight, sideKey, smoothAlpha);
    this._applyMirrorFingers(sideKey, this._handGestures[realHandKey]);
  }

  _updateAvatarMirror(dt) {
    const ar = this._mirrorAvatarRoot;
    const g = this.game;
    if (!ar || !g) return;
    const safeDt = (Number.isFinite(dt) && dt > 0) ? Math.min(dt, 0.05) : 0.016;
    // Vigilar si el usuario equipó otro avatar en Mi Perfil (cada ~0.6 s)
    this._mirrorCheckT += safeDt;
    if (this._mirrorCheckT >= 0.6) {
      this._mirrorCheckT = 0;
      const curId = (typeof g.miAvatar3DId === 'function') ? g.miAvatar3DId() : 'maquina';
      if (curId !== this._mirrorSkinId && !this._mirrorLoading) this._syncMirrorAvatar();
    }
    if (g.clubMatchActive || !this._mirrorModel || !this._mirrorActivated) {
      if (ar.visible) ar.visible = false;
      this._mirrorSmooth.init = false;
      return;
    }
    const cam = g.camera;
    if (!cam || typeof cam.getWorldPosition !== 'function') {
      if (ar.visible) ar.visible = false;
      this._mirrorSmooth.init = false;
      return;
    }
    try {
      cam.getWorldPosition(this._vTmp1);
      if (!Number.isFinite(this._vTmp1.x) || !Number.isFinite(this._vTmp1.y) || !Number.isFinite(this._vTmp1.z)) {
        if (ar.visible) ar.visible = false;
        this._mirrorSmooth.init = false;
        return;
      }
      this.root.worldToLocal(this._vTmp1);
      const camLx = this._vTmp1.x;
      const camLy = this._vTmp1.y;
      const camLz = this._vTmp1.z;
      const distCircle = Math.hypot(camLx - 5.05, camLz + 3.35);
      const d = 6.22 - camLx;
      // SOLO visible si el usuario pulso el circulo del espejo Y permanece en sus inmediaciones
      if (distCircle > 1.55) {
        this._mirrorActivated = false;
        if (ar.visible) ar.visible = false;
        this._mirrorSmooth.init = false;
        return;
      }
      if (distCircle > 1.45 || d < 0.22 || d > 2.45) {
        if (ar.visible) ar.visible = false;
        this._mirrorSmooth.init = false;
        return;
      }

      const depthOffset = 0.40;
      const optScale = THREE.MathUtils.clamp((d + depthOffset) / (2 * Math.max(0.35, d)), 0.56, 0.84);
      const bones = this._mirrorBones;
      const scaledH = (this._mirrorTargetH || 1.68) * optScale;
      const eyeRatio = (bones && Number.isFinite(bones._eyeRatio)) ? bones._eyeRatio : 0.85;
      const feetY = THREE.MathUtils.clamp(camLy - scaledH * eyeRatio, 0.05, 1.35);

      ar.visible = true;
      ar.scale.setScalar(optScale);
      ar.position.set(6.62, feetY, camLz);
      ar.updateMatrixWorld(true);

      if (!bones) return;

      // 1) Seguimiento óptico suave de cabeza, cuello y torso superior (Spine2)
      this.root.getWorldQuaternion(this._qHand1); // qRootW
      this._qHand2.copy(this._qHand1).invert();   // qRootInv
      cam.getWorldQuaternion(this._qIk2);
      this._qTmp2.copy(this._qHand2).multiply(this._qIk2);
      this._qIk3.copy(this._qFaceMirrorInv).multiply(this._qTmp2);
      this._eTmp.setFromQuaternion(this._qIk3, 'YXZ');
      const rawPitch = THREE.MathUtils.clamp(-this._eTmp.x, -0.62, 0.62);
      const rawYaw = THREE.MathUtils.clamp(-this._eTmp.y, -0.95, 0.95);
      const rawRoll = THREE.MathUtils.clamp(this._eTmp.z, -0.45, 0.45);
      const sm = this._mirrorSmooth;
      const headAlpha = sm.init ? (1 - Math.exp(-20 * safeDt)) : 1;
      const handAlpha = sm.init ? (1 - Math.exp(-22 * safeDt)) : 1;
      sm.pitch += (rawPitch - sm.pitch) * headAlpha;
      sm.yaw += (rawYaw - sm.yaw) * headAlpha;
      sm.roll += (rawRoll - sm.roll) * headAlpha;
      const mPitch = sm.pitch;
      const mYaw = sm.yaw;
      const mRoll = sm.roll;

      ar.getWorldQuaternion(this._qIk3); // qAvW
      this._qIk2.copy(this._qIk3).invert(); // qAvW^-1
      if (bones.spine2) {
        this._qDeltaTmp.setFromEuler(this._eTmp.set(mPitch * 0.12, mYaw * 0.16, mRoll * 0.10, 'YXZ'));
        this._qIk1.copy(this._qIk3).multiply(this._qDeltaTmp).multiply(this._qIk2);
        this._applyMirrorBoneWorldDelta(bones.spine2, this._qIk1);
        bones.spine2.bone.updateMatrixWorld(true);
      }
      if (bones.neck) {
        this._qDeltaTmp.setFromEuler(this._eTmp.set(mPitch * 0.28, mYaw * 0.30, mRoll * 0.28, 'YXZ'));
        this._qIk1.copy(this._qIk3).multiply(this._qDeltaTmp).multiply(this._qIk2);
        this._applyMirrorBoneWorldDelta(bones.neck, this._qIk1);
        bones.neck.bone.updateMatrixWorld(true);
      }
      if (bones.head) {
        this._qDeltaTmp.setFromEuler(this._eTmp.set(mPitch * 0.60, mYaw * 0.54, mRoll * 0.62, 'YXZ'));
        this._qIk1.copy(this._qIk3).multiply(this._qDeltaTmp).multiply(this._qIk2);
        this._applyMirrorBoneWorldDelta(bones.head, this._qIk1);
      }

      // 2) Seguimiento 1:1 de ambos brazos con anti-colision de torso, muñeca y 20 dedos
      let rGrip = null;
      let lGrip = null;
      if (g.renderer?.xr?.isPresenting && g.grips && g.connected) {
        for (let i = 0; i < g.grips.length; i++) {
          if (!g.connected[i] || !g.grips[i]) continue;
          const hName = (g.handOf && g.handOf[i]) ? g.handOf[i] : (i === 0 ? 'right' : 'left');
          if (hName === 'right') rGrip = g.grips[i];
          else if (hName === 'left') lGrip = g.grips[i];
        }
      }

      // Helper 1:1 arriba/lados + compensacion de longitud de brazo al bajar (evita brazos «en jarra»)
      const mapGrip = (grip, armLen, outV) => {
        grip.getWorldPosition(outV);
        this.root.worldToLocal(outV);
        const dx = outV.x - camLx;
        const dy = outV.y - camLy;
        const dz = outV.z - camLz;
        const downRatio = THREE.MathUtils.clamp((armLen || 0.72) / 0.50, 1.0, 1.48);
        const mappedDy = dy < -0.26 ? (-0.26 + (dy + 0.26) * downRatio) : dy;
        outV.set(Math.max(6.27, ar.position.x - dx * optScale), camLy + mappedDy * optScale, camLz + dz * optScale);
      };

      // Brazo IZQUIERDO del reflejo ← mano DERECHA real (+Z_club)
      if (rGrip) {
        mapGrip(rGrip, (bones._lenL1 || 0.37) + (bones._lenL2 || 0.34), this._vTmp2);
      } else {
        this._vTmp2.set(6.56, feetY + scaledH * 0.22, camLz + 0.24 * optScale);
      }
      if (!sm.init) sm.rWrist.copy(this._vTmp2);
      else sm.rWrist.lerp(this._vTmp2, handAlpha);
      this._solveMirrorArmWithTorsoGuard(
        bones.leftarm, bones.leftforearm, bones.lefthand, bones._lenL1, bones._lenL2,
        sm.rWrist, 'left', +1, bones._body || bones._torso, optScale,
        ar, rGrip, 'right', this._qHand1, this._qHand2, this._qIk3, handAlpha,
      );

      // Brazo DERECHO del reflejo ← mano IZQUIERDA real (-Z_club)
      if (lGrip) {
        mapGrip(lGrip, (bones._lenR1 || 0.37) + (bones._lenR2 || 0.34), this._vTmp2);
      } else {
        this._vTmp2.set(6.56, feetY + scaledH * 0.22, camLz - 0.24 * optScale);
      }
      if (!sm.init) sm.lWrist.copy(this._vTmp2);
      else sm.lWrist.lerp(this._vTmp2, handAlpha);
      this._solveMirrorArmWithTorsoGuard(
        bones.rightarm, bones.rightforearm, bones.righthand, bones._lenR1, bones._lenR2,
        sm.lWrist, 'right', -1, bones._body || bones._torso, optScale,
        ar, lGrip, 'left', this._qHand1, this._qHand2, this._qIk3, handAlpha,
      );
      sm.init = true;
    } catch { /* la visibilidad del espejo nunca rompe el bucle */ }
  }

  /* ================== CHAT SINCRONIZADO HUB <-> VR (0 DC cerrado, 1 DC abierto) ================== */

  _buildChatPanel() {
    if (this._chatPanelMesh) return;
    this._chatPanelCv = document.createElement('canvas');
    this._chatPanelCv.width = 1024;
    this._chatPanelCv.height = 768;
    this._chatPanelTex = new THREE.CanvasTexture(this._chatPanelCv);
    this._chatPanelTex.colorSpace = THREE.SRGBColorSpace;
    this._chatPanelTex.generateMipmaps = false;
    this._chatPanelTex.minFilter = THREE.LinearFilter;
    this._chatPanelTex.anisotropy = 4;

    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(1.72, 1.28),
      new THREE.MeshBasicMaterial({ map: this._chatPanelTex, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    );
    m.name = 'clubChatPanel';
    m.visible = false;
    m.renderOrder = 9993;
    m.userData.clubAction = { type: 'chat_panel' };
    if (this.game && this.game.scene) {
      this.game.scene.add(m);
    }
    this._chatPanelMesh = m;
    this._paintChatPanel();
  }

  _positionChatPanelInFront() {
    const g = this.game;
    const m = this._chatPanelMesh;
    if (!g || !m) return;
    const cam = (g.renderer?.xr?.isPresenting && g.renderer.xr.getCamera) ? g.renderer.xr.getCamera() : g.camera;
    if (!cam) return;
    cam.getWorldPosition(this._vTmp1);
    cam.getWorldQuaternion(this._qTmp);
    this._vDir.set(0, 0, -1).applyQuaternion(this._qTmp);
    this._vDir.y = 0;
    if (this._vDir.lengthSq() < 1e-4) this._vDir.set(0, 0, -1);
    this._vDir.normalize();
    m.position.set(
      this._vTmp1.x + this._vDir.x * 1.65,
      THREE.MathUtils.clamp(this._vTmp1.y - 0.08, 1.15, 1.75),
      this._vTmp1.z + this._vDir.z * 1.65,
    );
    m.lookAt(this._vTmp1.x, m.position.y, this._vTmp1.z);
  }

  openChat(channel) {
    if (channel === 'general' || channel === 'announcements') {
      this._chatChannel = channel;
    }
    this._buildChatPanel();
    this._chatOpen = true;
    this._chatScroll = 0;
    if (this._chatPanelMesh) {
      this._positionChatPanelInFront();
      this._chatPanelMesh.visible = true;
      if (!this._hitTargets.includes(this._chatPanelMesh)) {
        this._hitTargets.push(this._chatPanelMesh);
      }
    }
    this._markChatReadNow();
    this._paintChatPanel();
    void this._fetchChatMessages();
    if (!this._chatPollTimer) {
      this._chatPollTimer = setInterval(() => {
        if (this.active && this._chatOpen && !this._chatSseConnected) {
          void this._fetchChatMessages();
        }
      }, 5000);
    }
  }

  closeChat() {
    this._chatOpen = false;
    this._chatHoverRect = -1;
    if (this._chatPanelMesh) this._chatPanelMesh.visible = false;
    if (this._chatPollTimer) {
      clearInterval(this._chatPollTimer);
      this._chatPollTimer = null;
    }
    this._stopVoiceDictation();
  }

  _stopVoiceDictation() {
    if (this._chatVoiceRec) {
      try { this._chatVoiceRec.stop(); } catch { /* */ }
      this._chatVoiceRec = null;
    }
    this._chatListening = false;
  }

  _toggleVoiceDictation() {
    if (this._chatListening) {
      this._stopVoiceDictation();
      this._paintChatPanel();
      return;
    }
    const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SR) {
      this._chatStatus = _getLang() === 'en' ? 'Voice dictation not available' : 'Dictado por voz no disponible';
      this._paintChatPanel();
      return;
    }
    try {
      const rec = new SR();
      rec.lang = _getLang() === 'en' ? 'en-US' : 'es-ES';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev) => {
        const txt = ev && ev.results && ev.results[0] && ev.results[0][0] && ev.results[0][0].transcript;
        if (txt) {
          this._chatDraft = (this._chatDraft + (this._chatDraft ? ' ' : '') + String(txt)).slice(0, 240);
          this._chatStatus = '';
        }
        this._chatListening = false;
        this._paintChatPanel();
      };
      rec.onerror = () => { this._chatListening = false; this._paintChatPanel(); };
      rec.onend = () => { this._chatListening = false; this._paintChatPanel(); };
      this._chatVoiceRec = rec;
      this._chatListening = true;
      this._chatStatus = _getLang() === 'en' ? 'Listening…' : 'Escuchando…';
      rec.start();
      this._paintChatPanel();
    } catch {
      this._chatListening = false;
      this._paintChatPanel();
    }
  }

  async _fetchChatMessages() {
    if (typeof fetch !== 'function') return false;
    const slug = (this.clubInfo && this.clubInfo.slug) || '';
    if (!slug || slug === 'crazypp-club') {
      this._chatStatus = _getLang() === 'en'
        ? 'Link your CrazyPP Hub account to sync chat.'
        : 'Vincula tu cuenta del Hub para sincronizar el chat.';
      this._paintChatPanel();
      return false;
    }
    try {
      const base = this._getHubBaseUrl();
      const token = this._getHubSyncToken();
      const headers = token ? { 'x-device-sync-token': token } : undefined;
      const resp = await fetch(
        `${base}/api/clubs/${encodeURIComponent(slug)}/messages?channel=${encodeURIComponent(this._chatChannel)}`,
        { cache: 'no-store', credentials: 'include', headers },
      );
      if (!resp.ok) {
        this._chatStatus = resp.status === 401
          ? (_getLang() === 'en' ? 'Sign in / link account via QR' : 'Vincula tu cuenta con QR en el menú')
          : (_getLang() === 'en' ? 'Could not load messages' : 'No se pudieron cargar mensajes');
        this._paintChatPanel();
        return false;
      }
      const data = await resp.json();
      this._chatMessages = Array.isArray(data.messages) ? data.messages : [];
      this._chatStatus = '';
      if (this._chatOpen) this._markChatReadNow();
      this._paintChatPanel();
      return true;
    } catch {
      this._chatStatus = _getLang() === 'en' ? 'Offline' : 'Sin conexión con el Hub';
      this._paintChatPanel();
      return false;
    }
  }

  async _sendChatMessage(rawText) {
    const text = String(rawText || '').trim();
    if (!text) return false;
    const slug = (this.clubInfo && this.clubInfo.slug) || '';
    if (!slug || slug === 'crazypp-club') {
      this._chatStatus = _getLang() === 'en' ? 'Not linked to a Hub club' : 'Sin club vinculado en el Hub';
      this._paintChatPanel();
      return false;
    }
    try {
      const base = this._getHubBaseUrl();
      const token = this._getHubSyncToken();
      const headers = { 'Content-Type': 'application/json', ...(token ? { 'x-device-sync-token': token } : {}) };
      const resp = await fetch(`${base}/api/clubs/${encodeURIComponent(slug)}/messages`, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ text: text.slice(0, 500), channel: this._chatChannel, clientSource: 'vr' }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        this._chatStatus = data.error || (_getLang() === 'en' ? 'Failed to send' : 'Error enviando mensaje');
        this._paintChatPanel();
        return false;
      }
      this._chatDraft = '';
      this._chatScroll = 0;
      this._chatStatus = '';
      if (data.message && !this._chatMessages.some((m) => m.id === data.message.id)) {
        this._chatMessages.push(data.message);
      }
      this._markChatReadNow();
      this._paintChatPanel();
      try { this.game?.audio?.playOsc?.(660, 920, 0.06, 'sine', 0.08, 0); } catch { /* */ }
      return true;
    } catch {
      this._chatStatus = _getLang() === 'en' ? 'Network error' : 'Error de red';
      this._paintChatPanel();
      return false;
    }
  }

  _handleChatUv(uv, isClick) {
    if (!uv || !this._chatRects.length) return false;
    const px = uv.x * 1024;
    const py = (1 - uv.y) * 768;
    const idx = this._chatRects.findIndex((r) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h);
    if (!isClick) {
      if (idx !== this._chatHoverRect) {
        this._chatHoverRect = idx;
        this._paintChatPanel();
      }
      return idx >= 0;
    }
    if (idx < 0) return false;
    const r = this._chatRects[idx];
    const id = r.id;
    if (id === 'close') { this.closeChat(); return true; }
    if (id === 'refresh') { void this._fetchChatMessages(); return true; }
    if (id === 'ch:general') { this._chatChannel = 'general'; this._chatScroll = 0; void this._fetchChatMessages(); return true; }
    if (id === 'ch:announcements') { this._chatChannel = 'announcements'; this._chatScroll = 0; void this._fetchChatMessages(); return true; }
    if (id === 'scroll:up') { this._chatScroll = Math.min(Math.max(0, this._chatMessages.length - 6), this._chatScroll + 2); this._paintChatPanel(); return true; }
    if (id === 'scroll:down') { this._chatScroll = Math.max(0, this._chatScroll - 2); this._paintChatPanel(); return true; }
    if (id === 'voice') { this._toggleVoiceDictation(); return true; }
    if (id === 'send') { void this._sendChatMessage(this._chatDraft); return true; }
    if (id === 'clear') { this._chatDraft = ''; this._paintChatPanel(); return true; }
    if (id === 'bs') { this._chatDraft = this._chatDraft.slice(0, -1); this._paintChatPanel(); return true; }
    if (id === 'space') { if (this._chatDraft.length < 240) this._chatDraft += ' '; this._paintChatPanel(); return true; }
    if (id.startsWith('quick:')) { void this._sendChatMessage(id.slice(6)); return true; }
    if (id.startsWith('key:')) {
      if (this._chatDraft.length < 240) {
        this._chatDraft += id.slice(4);
        this._paintChatPanel();
      }
      return true;
    }
    return false;
  }

  _paintChatPanel() {
    if (!this._chatPanelCv || !this._chatPanelTex) return;
    const c = this._chatPanelCv.getContext('2d');
    const en = _getLang() === 'en';
    const rects = [];
    this._chatRects = rects;

    c.clearRect(0, 0, 1024, 768);
    _drawRoundedRect(c, 6, 6, 1012, 756, 28);
    c.fillStyle = 'rgba(7, 14, 30, 0.96)';
    c.fill();
    c.lineWidth = 4;
    c.strokeStyle = '#38bdf8';
    c.stroke();

    const addBtn = (id, x, y, w, h, label, bg, fg, border, fontPx = 19) => {
      const idx = rects.length;
      rects.push({ id, x, y, w, h });
      const hov = idx === this._chatHoverRect;
      _drawRoundedRect(c, x, y, w, h, 12);
      c.fillStyle = hov ? '#2563eb' : bg;
      c.fill();
      c.lineWidth = hov ? 3 : 2;
      c.strokeStyle = hov ? '#ffffff' : border;
      c.stroke();
      c.fillStyle = fg;
      c.font = `800 ${fontPx}px Outfit, system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(label, x + w / 2, y + h / 2 + 1);
    };

    // Cabecera
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = '#ffd257';
    c.font = '900 26px Outfit, system-ui, sans-serif';
    c.fillText(`CHAT · ${(this.clubInfo.name || 'CLUB').slice(0, 18)}`, 28, 44);

    // Indicador SSE
    c.fillStyle = this._chatSseConnected ? '#34d399' : '#94a3b8';
    c.beginPath(); c.arc(445, 44, 7, 0, Math.PI * 2); c.fill();
    c.font = '700 15px Outfit, system-ui, sans-serif';
    c.fillText(this._chatSseConnected ? (en ? 'LIVE' : 'EN VIVO') : 'SYNC', 460, 45);

    addBtn('ch:general', 540, 20, 152, 48, '#general',
      this._chatChannel === 'general' ? '#0284c7' : '#0f172a', '#ffffff',
      this._chatChannel === 'general' ? '#7dd3fc' : '#334155', 18);
    addBtn('ch:announcements', 702, 20, 158, 48, en ? '#news' : '#anuncios',
      this._chatChannel === 'announcements' ? '#0284c7' : '#0f172a', '#ffffff',
      this._chatChannel === 'announcements' ? '#7dd3fc' : '#334155', 18);
    addBtn('refresh', 870, 20, 62, 48, '↻', '#0f172a', '#38bdf8', '#334155', 24);
    addBtn('close', 942, 20, 60, 48, '✕', '#7f1d1d', '#ffffff', '#f87171', 22);

    // Área de mensajes
    _drawRoundedRect(c, 22, 82, 922, 308, 16);
    c.fillStyle = 'rgba(15, 23, 42, 0.85)';
    c.fill();
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.12)'; c.stroke();

    addBtn('scroll:up', 954, 82, 48, 146, '▲', '#0f172a', '#cbd5e1', '#334155', 20);
    addBtn('scroll:down', 954, 244, 48, 146, '▼', '#0f172a', '#cbd5e1', '#334155', 20);

    const visibleMax = 6;
    const endIdx = Math.max(0, this._chatMessages.length - this._chatScroll);
    const startIdx = Math.max(0, endIdx - visibleMax);
    const slice = this._chatMessages.slice(startIdx, endIdx);

    if (!slice.length) {
      c.textAlign = 'center';
      c.fillStyle = '#94a3b8';
      c.font = '600 22px Outfit, system-ui, sans-serif';
      c.fillText(
        this._chatStatus || (en ? 'No messages yet. Say hi to your club!' : 'Sin mensajes aún. ¡Saluda a tu club!'),
        482, 236,
      );
    } else {
      slice.forEach((m, i) => {
        const y = 96 + i * 48;
        _drawRoundedRect(c, 34, y, 898, 42, 10);
        c.fillStyle = m.clientSource === 'vr' ? 'rgba(255,210,87,0.10)' : 'rgba(56,189,248,0.10)';
        c.fill();
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        const srcTag = m.clientSource === 'vr' ? '[VR]' : '[WEB]';
        c.fillStyle = m.clientSource === 'vr' ? '#ffd257' : '#38bdf8';
        c.font = '800 15px Outfit, system-ui, sans-serif';
        c.fillText(srcTag, 46, y + 21);
        const author = `${String(m.authorDisplayName || m.authorHandle || 'Jugador').slice(0, 14)}:`;
        c.fillStyle = '#e2e8f0';
        c.font = '800 17px Outfit, system-ui, sans-serif';
        c.fillText(author, 106, y + 21);
        const ax = Math.min(285, 114 + c.measureText(author).width);
        c.fillStyle = '#cbd5e1';
        c.font = '600 17px Outfit, system-ui, sans-serif';
        let txt = String(m.text || '');
        const maxW = 845 - ax;
        while (txt.length > 2 && c.measureText(txt).width > maxW) txt = txt.slice(0, -2) + '…';
        c.fillText(txt, ax, y + 21);
        const dt = m.createdAt ? new Date(m.createdAt) : null;
        const hhmm = (dt && !isNaN(dt.getTime())) ? dt.toTimeString().slice(0, 5) : '';
        c.textAlign = 'right';
        c.fillStyle = '#64748b';
        c.font = '600 14px Outfit, system-ui, sans-serif';
        c.fillText(hhmm, 918, y + 21);
      });
    }

    // Frases rápidas 1-tap
    const quicks = en
      ? ['Hi!', 'Match?', 'At table', 'Nice!', 'GG', 'Strategy', '5 min', "Let's go!"]
      : ['¡Hola!', '¿Partido?', 'En mesa', '¡Buena!', 'GG', 'Estrategia', 'En 5 min', '¡Vamos!'];
    const qw = 116;
    quicks.forEach((q, i) => {
      addBtn(`quick:${q}`, 22 + i * (qw + 8), 402, qw, 48, q, '#132a4a', '#e0f2fe', '#0284c7', 16);
    });

    // Barra de composición + voz + enviar
    _drawRoundedRect(c, 22, 464, 742, 56, 14);
    c.fillStyle = '#0f172a';
    c.fill();
    c.lineWidth = 2; c.strokeStyle = this._chatDraft ? '#38bdf8' : '#334155'; c.stroke();
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = this._chatDraft ? '#ffffff' : '#64748b';
    c.font = '600 22px Outfit, system-ui, sans-serif';
    const draftShow = this._chatDraft
      ? this._chatDraft.slice(-46) + '|'
      : (this._chatStatus || (en ? 'Type or dictate a message…' : 'Escribe o dicta un mensaje…'));
    c.fillText(draftShow, 38, 492);

    addBtn('voice', 776, 464, 74, 56, this._chatListening ? '●' : '🎤',
      this._chatListening ? '#b91c1c' : '#1e293b', '#ffffff', this._chatListening ? '#f87171' : '#475569', 24);
    addBtn('send', 862, 464, 140, 56, en ? 'SEND' : 'ENVIAR', '#10b981', '#052e16', '#34d399', 22);

    // Teclado QWERTY compacto para VR
    const rows = [
      ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
      ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ñ'],
      ['Z', 'X', 'C', 'V', 'B', 'N', 'M', '¿', '?', '!'],
    ];
    rows.forEach((row, rIdx) => {
      const kw = 89;
      const gap = 9;
      const startX = 22 + (1002 - (row.length * kw + (row.length - 1) * gap)) / 2;
      const ky = 534 + rIdx * 56;
      row.forEach((ch, cIdx) => {
        addBtn(`key:${ch.toLowerCase()}`, startX + cIdx * (kw + gap), ky, kw, 48, ch, '#1e293b', '#f8fafc', '#334155', 22);
      });
    });
    addBtn('clear', 22, 702, 168, 50, en ? 'CLEAR' : 'LIMPIAR', '#1e293b', '#fca5a5', '#475569', 18);
    addBtn('space', 202, 702, 470, 50, en ? 'SPACE' : 'ESPACIO', '#1e293b', '#e2e8f0', '#475569', 18);
    addBtn('bs', 684, 702, 142, 50, '⌫', '#1e293b', '#fde68a', '#475569', 22);
    addBtn('send', 838, 702, 164, 50, en ? 'SEND' : 'ENVIAR', '#10b981', '#052e16', '#34d399', 20);

    this._chatPanelTex.needsUpdate = true;
  }

  /* ================== STREAM SSE DEL HUB (presencia y chat en vivo) ================== */

  _connectClubStream() {
    if (typeof EventSource !== 'function') return;
    const slug = (this.clubInfo && this.clubInfo.slug) || '';
    if (!slug || slug === 'crazypp-club') return;
    if (this._clubStream && this._clubStreamSlug === slug) return;
    this._disconnectClubStream();
    try {
      const base = this._getHubBaseUrl();
      const token = this._getHubSyncToken();
      const qs = token ? `?deviceToken=${encodeURIComponent(token)}` : '';
      const url = base
        ? `${base}/api/clubs/${encodeURIComponent(slug)}/stream${qs}`
        : `/api/clubs/${encodeURIComponent(slug)}/stream${qs}`;
      const es = new EventSource(url, { withCredentials: true });
      const refresh = () => { if (this.active) this.syncFromHub(); };
      es.addEventListener('connected', () => {
        this._chatSseConnected = true;
        if (this._chatOpen) this._paintChatPanel();
      });
      es.addEventListener('message', (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (!msg || !msg.id) return;
          if (msg.channel === this._chatChannel) {
            if (!this._chatMessages.some((m) => m.id === msg.id)) {
              this._chatMessages.push(msg);
              if (this._chatMessages.length > 80) this._chatMessages = this._chatMessages.slice(-80);
            }
          }
          if (!this._chatOpen) {
            this._chatUnread += 1;
            this._paintWallChatButton();
            try { this.game?.audio?.playOsc?.(740, 980, 0.05, 'sine', 0.06, 0); } catch { /* */ }
          } else {
            this._markChatReadNow();
            this._paintChatPanel();
          }
        } catch { /* */ }
      });
      es.addEventListener('message_deleted', (ev) => {
        try {
          const d = JSON.parse(ev.data);
          if (d && d.messageId) {
            this._chatMessages = this._chatMessages.map((m) =>
              m.id === d.messageId ? { ...m, deletedAt: new Date().toISOString(), text: '[Mensaje eliminado por moderación]' } : m
            );
            if (this._chatOpen) this._paintChatPanel();
          }
        } catch { /* */ }
      });
      es.addEventListener('presence', refresh);
      es.addEventListener('member_joined', refresh);
      es.addEventListener('member_left', refresh);
      es.onerror = () => {
        this._chatSseConnected = false;
        if (this._chatOpen) this._paintChatPanel();
      };
      this._clubStream = es;
      this._clubStreamSlug = slug;
    } catch { /* sin stream */ }
  }

  _disconnectClubStream() {
    this._chatSseConnected = false;
    if (this._clubStream) {
      try { this._clubStream.close(); } catch { /* */ }
      this._clubStream = null;
      this._clubStreamSlug = '';
    }
  }

  enter() {
    this.active = true;
    this.root.visible = true;
    if (this.game && this.game.renderer) {
      this._prevLocalClip = !!this.game.renderer.localClippingEnabled;
      this.game.renderer.localClippingEnabled = true;
    }
    this.releaseSeat('local');
    this._mirrorActivated = false;
    this._conquestDrag = null;
    this._hoveredHit = null;
    if (this._vsAiBtn) this._vsAiBtn.visible = false;
    this._paintVsAiButton();
    this.load().then(() => {
      if (this.active) {
        this.ensureLocalPlayerOnWall();
        this._syncMirrorAvatar();
        this._connectClubStream();
      }
    });
    if (!this._desktopBound && typeof window !== 'undefined') {
      window.addEventListener('keydown', this._onKeyDown);
      window.addEventListener('keyup', this._onKeyUp);
      if (this.game && this.game.renderer && this.game.renderer.domElement) {
        this.game.renderer.domElement.addEventListener('pointerdown', this._onPointerDown);
        this.game.renderer.domElement.addEventListener('pointermove', this._onPointerMove);
      }
      this._desktopBound = true;
    }
    if (this.game && this.game.rig) {
      this.game.rig.position.set(0, 0, this._tableCenterZ + 2.8);
      this.game.rig.rotation.set(0, 0, 0);
    }
  }

  exit() {
    this.active = false;
    this.root.visible = false;
    this._hoveredHit = null;
    if (this.game && this.game.renderer) {
      this.game.renderer.localClippingEnabled = !!this._prevLocalClip;
    }
    this._disconnectClubStream();
    this.closeChat();
    this._mirrorActivated = false;
    this._releaseConquestPiece(true);
    if (this._mirrorAvatarRoot) this._mirrorAvatarRoot.visible = false;
    this.releaseSeat('local');
    this.setMatchFocus(false);
    if (this._vsAiBtn) this._vsAiBtn.visible = false;
    this._hideVisuals();
    this._keys.clear();
    if (this._desktopBound && typeof window !== 'undefined') {
      window.removeEventListener('keydown', this._onKeyDown);
      window.removeEventListener('keyup', this._onKeyUp);
      if (this.game && this.game.renderer && this.game.renderer.domElement) {
        this.game.renderer.domElement.removeEventListener('pointerdown', this._onPointerDown);
        this.game.renderer.domElement.removeEventListener('pointermove', this._onPointerMove);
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
    this.releaseSeat('local');
    this._mirrorActivated = false;
    if (this._conquestDrag) this._releaseConquestPiece(true);
    g.rig.position.set(worldX, worldY, worldZ);
    if (Number.isFinite(yaw)) g.rig.rotation.set(0, yaw, 0);
  }

  _isWalkable(wx, wz) {
    this.root.updateMatrixWorld(false);
    this._vTmp1.set(wx, 0, wz);
    this.root.worldToLocal(this._vTmp1);
    const lx = this._vTmp1.x;
    const lz = this._vTmp1.z;
    if (lx < -6.1 || lx > 6.1 || lz < -3.6 || lz > 5.8) return false;
    // Evitar interior de mesa girada 90° (eje largo en local X)
    if (Math.abs(lx) < 1.65 && Math.abs(lz + 1.5) < 1.1) return false;
    // Evitar interior de mesa circular de conquista (Terreno en 4.53, 2.70)
    if (Math.hypot(lx - 4.53, lz - 2.70) < 1.05) return false;
    return true;
  }

  _activateAction(action) {
    const g = this.game;
    if (!action || !g) return false;

    if (action.type === 'vs_ai') {
      if (this._seatedId !== 'mesa_a' && this._seatedId !== 'mesa_b') return false;
      const side = this._seatedId === 'mesa_b' ? 'b' : 'a';
      if (typeof g.startClubMatch === 'function') g.startClubMatch('ai', side);
      return true;
    }

    if (action.type === 'seat') {
      const def = action.def;
      if (this.isSeatOccupied(def.id, 'local')) {
        if (g.rules) g.rules.message = _getLang() === 'en' ? 'That spot is already taken' : 'Esa posición ya está ocupada';
        try { g.audio?.playOsc?.(280, 220, 0.1, 'sine', 0.1, 0); } catch { /* */ }
        return true;
      }
      this.occupySeat(def.id, 'local');
      this._mirrorActivated = (action.kind === 'espejo');
      if (this._mirrorAvatarRoot && !this._mirrorActivated) this._mirrorAvatarRoot.visible = false;
      if (def.id === 'mesa_a') {
        g.rig.position.set(0, 0, 0);
        g.rig.rotation.set(0, 0, 0);
      } else if (def.id === 'mesa_b') {
        g.rig.position.set(0, 0, 2 * this._tableCenterZ);
        g.rig.rotation.set(0, Math.PI, 0);
      } else {
        this._vTmp1.set(def.pos[0], def.pos[1], def.pos[2]);
        this.root.localToWorld(this._vTmp1);
        const wx = this._vTmp1.x;
        const wz = this._vTmp1.z;
        let tx = 0, tz = this._tableCenterZ;
        if (def.lookLocal) {
          this._vTmp2.set(def.lookLocal[0], def.lookLocal[1], def.lookLocal[2]);
          this.root.localToWorld(this._vTmp2);
          tx = this._vTmp2.x;
          tz = this._vTmp2.z;
        }
        const yaw = _yawToTarget(wx, wz, tx, tz);
        g.rig.position.set(wx, def.rigY || 0, wz);
        g.rig.rotation.set(0, yaw, 0);
      }
      this._syncVsAiButton();
      if (typeof g.updateClubScoreboardLayout === 'function') g.updateClubScoreboardLayout();
      if (g.rules) {
        g.rules.message = action.kind === 'sofa'
          ? (_getLang() === 'en' ? 'Seated on the sofa · Relax Zone' : 'Sentado en el sofá · Zona Relax')
          : action.kind === 'espejo'
            ? (_getLang() === 'en' ? 'Facing your 3D avatar mirror' : 'Frente al espejo de tu avatar 3D')
            : action.kind === 'estrategia'
              ? (_getLang() === 'en' ? 'Strategy Table · Arrange your fortifications' : 'Mesa de Estrategia · Distribuye tus construcciones')
              : action.kind === 'mesa'
                ? (_getLang() === 'en' ? `At table (${def.label}) · Ready to play or commentate` : `En la mesa (${def.label}) · Listo para jugar o comentar`)
                : (_getLang() === 'en' ? `Seated at ${def.label} · Match view` : `Sentado en ${def.label} · Vista de partido`);
      }
      try { g.audio?.playOsc?.(520, 740, 0.08, 'sine', 0.1, 0); } catch { /* */ }
      return true;
    }

    if (action.type === 'toggle_music') {
      if (typeof g._musPartidaConmuta === 'function') g._musPartidaConmuta();
      else if (g.audio && typeof g.audio.setHallMute === 'function') g.audio.setHallMute(!g.audio.hallMute);
      this._syncWallAudioButtons();
      return true;
    }

    if (action.type === 'toggle_voice') {
      if (typeof g._vozPartidaConmuta === 'function') g._vozPartidaConmuta();
      else if (g.audio && typeof g.audio.setVoice === 'function') g.audio.setVoice(g.audio.voice === false);
      this._syncWallAudioButtons();
      return true;
    }

    if (action.type === 'toggle_chat') {
      if (this._chatOpen) this.closeChat();
      else this.openChat();
      return true;
    }

    if (action.type === 'paddle') {
      this._equippedSlot = action.slot;
      const def = action.def;
      if (g.rules) g.rules.message = `Equipada: ${def.name}`;
      try { g.audio?.playOsc?.(660, 990, 0.09, 'triangle', 0.12, 0); } catch { /* */ }
      return true;
    }

    if (action.type === 'relax_screen') {
      this._relaxChannel = (this._relaxChannel + 1) % 3;
      this._paintRelaxFrame(this._relaxTimer);
      try { g.audio?.playOsc?.(700, 880, 0.06, 'sine', 0.08, 0); } catch { /* */ }
      return true;
    }

    if (action.type === 'conquest_piece') {
      return this._grabConquestPiece(action, 'vr', 0);
    }

    if (action.type === 'strat_screen') {
      this._paintStrategyScreen();
      if (g.rules) g.rules.message = _getLang() === 'en' ? 'Club Social Championships' : 'Campeonatos Sociales de Clubes';
      try { g.audio?.playOsc?.(620, 780, 0.06, 'sine', 0.08, 0); } catch { /* */ }
      return true;
    }
    return false;
  }

  _getVisibleHitTargets() {
    const out = this._visTargetsScratch;
    out.length = 0;
    for (let i = 0; i < this._hitTargets.length; i++) {
      const o = this._hitTargets[i];
      if (o && o.visible) out.push(o);
    }
    return out;
  }

  onTrigger(handIndex) {
    if (!this.active || !this.game || this.game.clubMatchActive) return false;
    const ray = this.game.rays && this.game.rays[handIndex];
    if (!ray) return false;
    ray.getWorldPosition(this._vOrigin);
    ray.getWorldQuaternion(this._qTmp);
    this._vDir.set(0, 0, -1).applyQuaternion(this._qTmp).normalize();
    this._raycaster.set(this._vOrigin, this._vDir);
    const hits = this._raycaster.intersectObjects(this._getVisibleHitTargets(), false);
    if (hits.length > 0 && hits[0].object.userData.clubAction) {
      const act = hits[0].object.userData.clubAction;
      if (act.type === 'chat_panel') return this._handleChatUv(hits[0].uv, true);
      if (act.type === 'conquest_piece') return this._grabConquestPiece(act, 'vr', handIndex);
      return this._activateAction(act);
    }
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

  onTriggerEnd(handIndex) {
    if (this._conquestDrag && this._conquestDrag.mode === 'vr' && this._conquestDrag.hand === handIndex) {
      this._releaseConquestPiece(false);
      return true;
    }
    return false;
  }

  _handleDesktopHover(ev) {
    if (!this.active || !this.game || this.game.menuOpen || this.game.clubMatchActive) {
      this._hoveredHit = null;
      return;
    }
    if (this.game.renderer && this.game.renderer.xr && this.game.renderer.xr.isPresenting) return;
    const dom = this.game.renderer && this.game.renderer.domElement;
    if (!dom) return;
    const rect = dom.getBoundingClientRect();
    const nx = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    this._raycaster.setFromCamera({ x: nx, y: ny }, this.game.camera);
    if (this._conquestDrag && this._conquestDrag.mode === 'desktop') {
      this._moveConquestDragAlongRay(this._raycaster.ray.origin, this._raycaster.ray.direction);
      return;
    }
    const hits = this._raycaster.intersectObjects(this._getVisibleHitTargets(), false);
    this._hoveredHit = (hits.length > 0 && hits[0].object.userData.clubAction) ? hits[0].object : null;
    if (this._chatOpen && hits.length > 0 && hits[0].object === this._chatPanelMesh) {
      this._handleChatUv(hits[0].uv, false);
    }
  }

  _handleDesktopClick(ev) {
    if (!this.active || !this.game || this.game.menuOpen || this.game.clubMatchActive) return;
    if (this.game.renderer && this.game.renderer.xr && this.game.renderer.xr.isPresenting) return;
    if (this._conquestDrag && this._conquestDrag.mode === 'desktop') {
      this._releaseConquestPiece(false);
      return;
    }
    const dom = this.game.renderer && this.game.renderer.domElement;
    if (!dom) return;
    const rect = dom.getBoundingClientRect();
    const nx = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    this._raycaster.setFromCamera({ x: nx, y: ny }, this.game.camera);
    const hits = this._raycaster.intersectObjects(this._getVisibleHitTargets(), false);
    if (hits.length > 0 && hits[0].object.userData.clubAction) {
      const act = hits[0].object.userData.clubAction;
      if (act.type === 'chat_panel') this._handleChatUv(hits[0].uv, true);
      else if (act.type === 'conquest_piece') this._grabConquestPiece(act, 'desktop', 0);
      else this._activateAction(act);
    }
  }

  _updateLocomotionXR() {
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

    if (snapDir !== 0 && !this._snapCooldown) {
      g.rig.rotation.y += snapDir * SNAP_ANGLE_RAD;
      this._snapCooldown = true;
      try { g.audio?.playOsc?.(360, 420, 0.04, 'sine', 0.05, 0); } catch { /* */ }
    } else if (snapDir === 0) {
      this._snapCooldown = false;
    }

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
        this.releaseSeat('local');
        g.rig.position.x = nx;
        g.rig.position.z = nz;
      }
    }
  }

  _updateLasers() {
    const g = this.game;
    const presenting = !!(g && g.renderer && g.renderer.xr && g.renderer.xr.isPresenting);
    const show = this.active && !g.menuOpen && !g.clubMatchActive && presenting;
    if (presenting) this._hoveredHit = null;
    const visTargets = show ? this._getVisibleHitTargets() : null;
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
      const hits = this._raycaster.intersectObjects(visTargets, false);
      if (hits.length > 0) {
        if (!this._hoveredHit && hits[0].object.userData.clubAction) {
          this._hoveredHit = hits[0].object;
        }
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

    this._syncVsAiButton();
    this._syncWallAudioButtons();

    if (this.game && !this.game.clubMatchActive && !this.game.menuOpen) {
      if (this.game.renderer?.xr?.isPresenting) {
        this._updateLocomotionXR();
      } else {
        this._updateDesktopLocomotion(dt);
      }
    } else {
      if (this._arcLine) this._arcLine.visible = false;
      if (this._tpRing) this._tpRing.visible = false;
    }
    this._updateLasers();

    // Estado visual de los circulos (azul/dorado/verde libre · blanco al foco · rojo oscuro ocupado por otro)
    const pulse = 0.56 + 0.22 * Math.sin(this._relaxTimer * 3.0);
    for (let i = 0; i < this._seatRings.length; i++) {
      const sr = this._seatRings[i];
      if (!sr.ring || !sr.ring.material) continue;
      const isHov = (this._hoveredHit === sr.hit);
      const busyOther = this.isSeatOccupied(sr.def.id, 'local');
      if (busyOther) {
        sr.ring.material.color.setHex(isHov ? 0xe05252 : 0xaa3b3b);
        sr.ring.material.opacity = isHov ? 0.78 : 0.36;
        sr.ring.scale.setScalar(isHov ? 1.08 : 1.0);
        if (sr.disc && sr.disc.material) {
          sr.disc.material.color.setHex(0xaa3b3b);
          sr.disc.material.opacity = isHov ? 0.28 : 0.10;
          sr.disc.scale.setScalar(isHov ? 1.08 : 1.0);
        }
      } else if (isHov) {
        sr.ring.material.color.setHex(0xffffff);
        sr.ring.material.opacity = 1.0;
        sr.ring.scale.setScalar(1.22);
        if (sr.disc && sr.disc.material) {
          sr.disc.material.color.setHex(sr.baseColor);
          sr.disc.material.opacity = 0.44;
          sr.disc.scale.setScalar(1.22);
        }
      } else if (this._seatedId === sr.def.id) {
        sr.ring.material.color.setHex(sr.baseColor);
        sr.ring.material.opacity = 0.96;
        sr.ring.scale.setScalar(1.06);
        if (sr.disc && sr.disc.material) {
          sr.disc.material.color.setHex(sr.baseColor);
          sr.disc.material.opacity = 0.30;
          sr.disc.scale.setScalar(1.06);
        }
      } else {
        sr.ring.material.color.setHex(sr.baseColor);
        sr.ring.material.opacity = pulse;
        sr.ring.scale.setScalar(1.0);
        if (sr.disc && sr.disc.material) {
          sr.disc.material.color.setHex(sr.baseColor);
          sr.disc.material.opacity = 0.16;
          sr.disc.scale.setScalar(1.0);
        }
      }
    }
    if (this._vsAiBtn) this._vsAiBtn.scale.setScalar(this._hoveredHit === this._vsAiBtn ? 1.08 : 1.0);
    if (this._wallMusBtn) this._wallMusBtn.scale.setScalar(this._hoveredHit === this._wallMusBtn ? 1.08 : 1.0);
    if (this._wallVozBtn) this._wallVozBtn.scale.setScalar(this._hoveredHit === this._wallVozBtn ? 1.08 : 1.0);
    if (this._chatBtnMesh) this._chatBtnMesh.scale.setScalar(this._hoveredHit === this._chatBtnMesh ? 1.08 : 1.0);
    if (this._chatOpen && this._hoveredHit === this._chatPanelMesh && this.game?.renderer?.xr?.isPresenting) {
      for (let h = 0; h < 2; h++) {
        const ray = this.game.rays && this.game.rays[h];
        if (!ray || !(this.game.connected && this.game.connected[h])) continue;
        ray.getWorldPosition(this._vOrigin);
        ray.getWorldQuaternion(this._qTmp);
        this._vDir.set(0, 0, -1).applyQuaternion(this._qTmp).normalize();
        this._raycaster.set(this._vOrigin, this._vDir);
        const chHits = this._raycaster.intersectObject(this._chatPanelMesh, false);
        if (chHits.length > 0) {
          this._handleChatUv(chHits[0].uv, false);
          break;
        }
      }
    }
    this._sampleHandGestures(dt);
    this._updateConquestBoard(dt);
    this._updateAvatarMirror(dt);
    this._updatePeers(dt);
  }

  /** Pose local compacta (Zero-GC) para transporte social 60 Hz jugadores / 15 Hz espectadores. */
  getLocalClubPose() {
    const g = this.game;
    const out = this._localPoseOut;
    if (!g || !g.rig) return out;
    this._vTmp1.copy(g.rig.position);
    this.root.worldToLocal(this._vTmp1);
    out.x = +this._vTmp1.x.toFixed(3);
    out.y = +this._vTmp1.y.toFixed(3);
    out.z = +this._vTmp1.z.toFixed(3);
    out.yaw = +(g.rig.rotation.y - this.root.rotation.y).toFixed(3);
    out.headY = (g.camera && g.camera.position) ? +g.camera.position.y.toFixed(3) : 1.6;
    out.seatId = this._seatedId || null;
    out.inMatch = !!g.clubMatchActive;
    out.avatar3dId = (typeof g.miAvatar3DId === 'function') ? g.miAvatar3DId() : 'maquina';
    try { out.displayName = (localStorage.getItem('pp_player_name') || '').trim() || 'Jugador'; } catch { out.displayName = 'Jugador'; }
    return out;
  }

  _ensurePeerSharedAssets() {
    if (!this._peerLod1BodyGeo) {
      this._peerLod1BodyGeo = new THREE.CapsuleGeometry(0.17, 0.72, 6, 10);
      this._peerLod1HeadGeo = new THREE.SphereGeometry(0.14, 10, 8);
      this._peerLod1BodyMat = new THREE.MeshLambertMaterial({ color: 0x35c8ff });
      this._peerLod1HeadMat = new THREE.MeshLambertMaterial({ color: 0xf4d2b6 });
    }
  }

  _ensurePeerSlot(idx) {
    this._ensurePeerSharedAssets();
    while (this._peerSlots.length <= idx) {
      const grp = new THREE.Group();
      grp.visible = false;

      const lod1 = new THREE.Group();
      const body = new THREE.Mesh(this._peerLod1BodyGeo, this._peerLod1BodyMat);
      body.position.y = 0.85;
      lod1.add(body);
      const head = new THREE.Mesh(this._peerLod1HeadGeo, this._peerLod1HeadMat);
      head.position.y = 1.48;
      lod1.add(head);
      grp.add(lod1);

      const lod0 = new THREE.Group();
      lod0.visible = false;
      grp.add(lod0);

      const bCv = document.createElement('canvas');
      bCv.width = 256; bCv.height = 64;
      const bTex = new THREE.CanvasTexture(bCv);
      bTex.colorSpace = THREE.SRGBColorSpace;
      bTex.minFilter = THREE.LinearMipmapLinearFilter;
      bTex.anisotropy = 4;
      const badge = new THREE.Mesh(
        new THREE.PlaneGeometry(0.56, 0.14),
        new THREE.MeshBasicMaterial({ map: bTex, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
      );
      badge.position.y = 1.92;
      badge.renderOrder = 69;
      grp.add(badge);

      this._peerGroup.add(grp);
      this._peerSlots.push({
        id: null, group: grp, lod1Group: lod1, lod0Group: lod0, lod0Model: null, lod0SkinId: null, lod0Loading: false,
        badgeMesh: badge, badgeCv: bCv, badgeTex: bTex, badgeName: '',
        targetPos: new THREE.Vector3(), targetYaw: 0, seatId: null, inMatch: false, avatar3dId: 'maquina', throttleAcc: 0,
      });
    }
    return this._peerSlots[idx];
  }

  _updatePeerBadge(slot, name, inMatch) {
    const label = `${String(name || 'Miembro').slice(0, 14)}${inMatch ? ' 🏓' : ''}`;
    if (slot.badgeName === label) return;
    slot.badgeName = label;
    const c = slot.badgeCv.getContext('2d');
    c.clearRect(0, 0, 256, 64);
    _drawRoundedRect(c, 4, 8, 248, 48, 14);
    c.fillStyle = inMatch ? 'rgba(18,74,108,0.88)' : 'rgba(10,18,34,0.82)';
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = inMatch ? '#ffd257' : '#35c8ff';
    c.stroke();
    c.fillStyle = '#ffffff';
    c.font = '700 22px Outfit, system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(label, 128, 33);
    slot.badgeTex.needsUpdate = true;
  }

  _loadPeerLod0(slot, avId) {
    if (slot.lod0Loading || (slot.lod0Model && slot.lod0SkinId === avId)) return;
    slot.lod0Loading = true;
    const targetId = slot.id;
    this._loadNormalizedAvatarGLB(avId, (model) => {
      slot.lod0Loading = false;
      if (!model || slot.id !== targetId) {
        this._disposeObject3D(model);
        return;
      }
      if (slot.lod0Model) {
        slot.lod0Group.remove(slot.lod0Model);
        this._disposeObject3D(slot.lod0Model);
      }
      slot.lod0Model = model;
      slot.lod0SkinId = avId;
      slot.lod0Group.add(model);
    });
  }

  syncPeerPositions(peers = []) {
    const capped = (Array.isArray(peers) ? peers : []).slice(0, CLUB_MAX_MEMBERS - 1);
    const seenIds = new Set();
    for (let i = 0; i < capped.length; i++) {
      const p = capped[i];
      if (!p) continue;
      const pid = String(p.id || ('peer_' + i));
      seenIds.add(pid);
      const slot = this._ensurePeerSlot(i);
      slot.id = pid;
      slot.group.visible = true;
      slot.targetPos.set(p.x || 0, p.y || 0, p.z || 0);
      if (Number.isFinite(p.yaw)) slot.targetYaw = p.yaw;
      slot.inMatch = !!(p.inMatch || p.seatId === 'mesa_a' || p.seatId === 'mesa_b');
      slot.avatar3dId = p.avatar3dId || 'maquina';
      if (p.seatId !== slot.seatId) {
        if (slot.seatId) this.releaseSeat(pid);
        slot.seatId = p.seatId || null;
        if (slot.seatId) this.occupySeat(slot.seatId, pid);
      }
      this._updatePeerBadge(slot, p.displayName || p.name, slot.inMatch);
    }
    for (let i = 0; i < this._peerSlots.length; i++) {
      const slot = this._peerSlots[i];
      if (i >= capped.length || !capped[i]) {
        if (slot.id && !seenIds.has(slot.id)) {
          this.onRemotePlayerLeft(slot.id);
          slot.id = null;
          slot.seatId = null;
          slot.inMatch = false;
        }
        slot.group.visible = false;
      }
    }
  }

  _updatePeers(dt) {
    if (!this._peerSlots.length || !this.game) return;
    const isQ2 = !!(this.game.perf && this.game.perf.isQ2);
    const maxLod0 = this._matchFocus ? 2 : (isQ2 ? 2 : 4);
    const lod0Dist = isQ2 ? 3.0 : 4.5;
    const specStep = (isQ2 || this._matchFocus) ? 0.10 : 0.066; // 10 Hz / 15 Hz
    const cam = (this.game.renderer?.xr?.isPresenting && this.game.renderer.xr.getCamera) ? this.game.renderer.xr.getCamera() : this.game.camera;
    if (cam) {
      cam.getWorldPosition(this._vTmp1);
      this.root.worldToLocal(this._vTmp1);
    } else {
      this._vTmp1.set(0, 1.5, 0);
    }
    let lod0Used = 0;
    for (let i = 0; i < this._peerSlots.length; i++) {
      const slot = this._peerSlots[i];
      if (!slot.group.visible) continue;
      if (slot.inMatch) {
        const k = 1 - Math.exp(-22 * dt); // 60 Hz jugadores
        slot.group.position.lerp(slot.targetPos, k);
        slot.group.rotation.y += (slot.targetYaw - slot.group.rotation.y) * k;
      } else {
        slot.throttleAcc += dt;
        if (slot.throttleAcc >= specStep) {
          const stepDt = slot.throttleAcc;
          slot.throttleAcc = 0;
          const k = 1 - Math.exp(-10 * stepDt);
          slot.group.position.lerp(slot.targetPos, k);
          slot.group.rotation.y += (slot.targetYaw - slot.group.rotation.y) * k;
        }
      }
      if (cam) slot.badgeMesh.lookAt(cam.getWorldPosition(this._vTmp2));
      const d = slot.group.position.distanceTo(this._vTmp1);
      const wantLod0 = (slot.inMatch || d <= lod0Dist) && lod0Used < maxLod0;
      if (wantLod0) {
        lod0Used++;
        this._loadPeerLod0(slot, slot.avatar3dId);
        const hasReal = !!(slot.lod0Model && slot.lod0SkinId === slot.avatar3dId);
        slot.lod0Group.visible = hasReal;
        slot.lod1Group.visible = !hasReal;
      } else {
        slot.lod0Group.visible = false;
        slot.lod1Group.visible = true;
      }
    }
  }

  dispose() {
    this.exit();
    this._disconnectClubStream();
    if (this._logoTex) this._logoTex.dispose();
    if (this._clubNameTex) this._clubNameTex.dispose();
    if (this._allyBannerTex) this._allyBannerTex.dispose();
    if (this._rivalBannerTex) this._rivalBannerTex.dispose();
    for (const m of this._bannerMixers) { try { m.stopAllAction(); } catch { /* */ } }
    this._bannerMixers = [];
    if (this._stratTex) this._stratTex.dispose();
    if (this._relaxTex) this._relaxTex.dispose();
    if (this._vsAiTex) this._vsAiTex.dispose();
    if (this._zoneGlowTex) this._zoneGlowTex.dispose();
    if (this._wallMusTexOn) this._wallMusTexOn.dispose();
    if (this._wallMusTexOff) this._wallMusTexOff.dispose();
    if (this._wallVozTexOn) this._wallVozTexOn.dispose();
    if (this._wallVozTexOff) this._wallVozTexOff.dispose();
    if (this._chatBtnTex) this._chatBtnTex.dispose();
    if (this._chatPanelTex) this._chatPanelTex.dispose();
    if (this._chatPanelMesh && this._chatPanelMesh.parent) {
      this._chatPanelMesh.parent.remove(this._chatPanelMesh);
      this._chatPanelMesh.geometry?.dispose();
      this._chatPanelMesh.material?.dispose();
      this._chatPanelMesh = null;
    }
    if (this._mirrorHeaderTex) this._mirrorHeaderTex.dispose();
    if (this._mirrorBgTex) this._mirrorBgTex.dispose();
    if (this._mirrorGlassTex) this._mirrorGlassTex.dispose();
    if (this._mirrorModel) this._disposeObject3D(this._mirrorModel);
    for (const m of this._mirrorFrameMats) { try { m.dispose(); } catch { /* */ } }
    for (const s of this._peerSlots) {
      if (s.badgeTex) s.badgeTex.dispose();
      if (s.lod0Model) this._disposeObject3D(s.lod0Model);
    }
    if (this._peerLod1BodyGeo) this._peerLod1BodyGeo.dispose();
    if (this._peerLod1HeadGeo) this._peerLod1HeadGeo.dispose();
    if (this._peerLod1BodyMat) this._peerLod1BodyMat.dispose();
    if (this._peerLod1HeadMat) this._peerLod1HeadMat.dispose();
    for (let i = 0; i < CLUB_MAX_MEMBERS; i++) {
      if (this._memberTexs[i]) this._memberTexs[i].dispose();
      if (this._memberMats[i]) this._memberMats[i].dispose();
    }
    if (this._trophyInstanced) {
      this._trophyInstanced.geometry.dispose();
      this._trophyInstanced.material.dispose();
    }
    const cb = this.conquestBoard;
    if (cb.fogBaseTex) cb.fogBaseTex.dispose();
    if (cb.zoneRingTex) cb.zoneRingTex.dispose();
    if (cb.fogBaseMesh) { cb.fogBaseMesh.geometry?.dispose(); cb.fogBaseMesh.material?.dispose(); }
    if (cb.fogVolumeMesh) { cb.fogVolumeMesh.geometry?.dispose(); cb.fogVolumeMat?.dispose(); }
    if (cb.zoneRingMesh) { cb.zoneRingMesh.geometry?.dispose(); cb.zoneRingMesh.material?.dispose(); }
    if (this._conquestGeoBase) this._conquestGeoBase.dispose();
    if (this._conquestGeoBastion) this._conquestGeoBastion.dispose();
    if (this._conquestGeoTower) this._conquestGeoTower.dispose();
    if (this._conquestGeoWall) this._conquestGeoWall.dispose();
    if (this._conquestMatAlly) this._conquestMatAlly.dispose();
    if (this._conquestMatRival) this._conquestMatRival.dispose();
    if (this._conquestMatWarn) this._conquestMatWarn.dispose();
  }
}
