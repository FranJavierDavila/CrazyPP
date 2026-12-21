import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import { applyWorldDeltaFromRest, solveTwoBoneWorld } from "./ikMath";
import {
  AVATAR_CATALOG_HUB,
  type AvatarCatalogId,
  type AvatarManifest,
  type BroadcastAnimState,
  type BroadcastPlayerSlot,
  type CompactPlayerPose,
  type PoseTransform7,
} from "@/lib/broadcast-types";

interface AimRestData {
  mBindParentInv: THREE.Matrix4;
  mBindBone: THREE.Matrix4;
  dChildLocal: THREE.Vector3;
}

interface ArmChain {
  shoulder: THREE.Bone;
  arm: THREE.Bone;
  foreArm: THREE.Bone;
  hand: THREE.Bone;
  curlFingers: THREE.Bone[];
  indexFingers: THREE.Bone[];
  thumb?: THREE.Bone;
  lenA: number;
  lenB: number;
  sideSign: number; // -1 for right (-X in local), +1 for left (+X in local)
}

const KNOWN_MIXAMO_BONES = new Set([
  "Hips",
  "Spine",
  "Spine1",
  "Spine2",
  "Neck",
  "Head",
  "LeftShoulder",
  "LeftArm",
  "LeftForeArm",
  "LeftHand",
  "RightShoulder",
  "RightArm",
  "RightForeArm",
  "RightHand",
  "LeftUpLeg",
  "LeftLeg",
  "LeftFoot",
  "RightUpLeg",
  "RightLeg",
  "RightFoot",
  "LeftHandIndex1",
  "LeftHandIndex2",
  "LeftHandIndex3",
  "LeftHandMiddle1",
  "LeftHandMiddle2",
  "LeftHandMiddle3",
  "LeftHandRing1",
  "LeftHandRing2",
  "LeftHandRing3",
  "LeftHandPinky1",
  "LeftHandPinky2",
  "LeftHandPinky3",
  "LeftHandThumb1",
  "LeftHandThumb2",
  "LeftHandThumb3",
  "RightHandIndex1",
  "RightHandIndex2",
  "RightHandIndex3",
  "RightHandMiddle1",
  "RightHandMiddle2",
  "RightHandMiddle3",
  "RightHandRing1",
  "RightHandRing2",
  "RightHandRing3",
  "RightHandPinky1",
  "RightHandPinky2",
  "RightHandPinky3",
  "RightHandThumb1",
  "RightHandThumb2",
  "RightHandThumb3",
]);

const PALA_BLADE_NORMAL_LOCAL = new THREE.Vector3(0, 0, 1);

// Caché compartida en memoria: si dos jugadores usan el mismo GLB no se descarga dos veces
const gltfCache = new Map<string, Promise<GLTF>>();
const sharedLoader = new GLTFLoader();

function loadCachedGltf(url: string): Promise<GLTF> {
  let pending = gltfCache.get(url);
  if (!pending) {
    pending = sharedLoader.loadAsync(url).catch((err) => {
      gltfCache.delete(url);
      throw err;
    });
    gltfCache.set(url, pending);
  }
  return pending;
}

interface BufferedPose {
  recvTimeMs: number;
  pose: CompactPlayerPose;
}

/**
 * Reconstrucción corporal híbrida para CrazyPP Live 3D Broadcast:
 * - Medición local limpia (evita desplazamiento al centro de la mesa o fuera de cámara).
 * - Escala fiel diferenciando avatares de cuerpo completo (`basico`, `female`) y busto droide (`maquina`).
 * - Agarre shakehand real de la pala en `PaddleSocket` (o socket calibrado para `b_female`) con orientación de goma hacia la mesa.
 * - Tracking real de cabeza + IK analítica de 2 huesos en ambos brazos + pelvis/torso + locomoción de piernas.
 */
export class BroadcastAvatarRig {
  public readonly root = new THREE.Group();
  public readonly slot: BroadcastPlayerSlot;

  private readonly modelHolder = new THREE.Group();
  private readonly nameplateSprite: THREE.Sprite;
  private readonly nameplateCanvas: HTMLCanvasElement;
  private readonly nameplateTex: THREE.CanvasTexture;
  private isFullBodyAvatar = true;
  private modelTopY = 1.78;

  private bones: Record<string, THREE.Bone> = {};
  private restQuats: Record<string, THREE.Quaternion> = {};
  private aimRest: Record<string, AimRestData> = {};
  private leftArm: ArmChain | null = null;
  private rightArm: ArmChain | null = null;
  private paddleMount: THREE.Group | null = null;
  private paddleRubberMat: THREE.MeshStandardMaterial | null = null;
  private paddleCarbonMat: THREE.MeshStandardMaterial | null = null;

  private manifest: AvatarManifest | null = null;
  private loadedModelUrl = "";
  private loadGeneration = 0;
  private disposed = false;

  // Buffer de interpolación con descarte de poses antiguas
  private readonly poseBuffer: BufferedPose[] = [];
  private lastSeq = -1;
  private standingEyeY = 1.62;
  private prevRootX = 0;
  private prevRootZ = 0;
  private stridePhase = 0;
  private smoothSpeed = 0;
  private currentYaw = 0;
  private currentCrouch = 0;

  // Scratchpads preasignados (cero allocations por frame)
  private readonly _vHeadP = new THREE.Vector3();
  private readonly _qHead = new THREE.Quaternion();
  private readonly _vLeftP = new THREE.Vector3();
  private readonly _vRightP = new THREE.Vector3();
  private readonly _vPadP = new THREE.Vector3();
  private readonly _qPad = new THREE.Quaternion();
  private readonly _vTmpA = new THREE.Vector3();
  private readonly _vTmpB = new THREE.Vector3();
  private readonly _vLocalTarget = new THREE.Vector3();
  private readonly _vClampedTargetW = new THREE.Vector3();
  private readonly _qTmpA = new THREE.Quaternion();
  private readonly _qTmpB = new THREE.Quaternion();
  private readonly _vShoulderW = new THREE.Vector3();
  private readonly _vPoleW = new THREE.Vector3();
  private readonly _vElbowW = new THREE.Vector3();
  private readonly _vWristW = new THREE.Vector3();
  private readonly _vRestDirW = new THREE.Vector3();
  private readonly _vDir = new THREE.Vector3();
  private readonly _vJointPos = new THREE.Vector3();
  private readonly _vScale = new THREE.Vector3();
  private readonly _vCurNormalW = new THREE.Vector3();
  private readonly _vDesiredNormalW = new THREE.Vector3();
  private readonly _qRootW = new THREE.Quaternion();
  private readonly _qRootInvW = new THREE.Quaternion();
  private readonly _qDeltaLocal = new THREE.Quaternion();
  private readonly _qDeltaW = new THREE.Quaternion();
  private readonly _qDesiredLocal = new THREE.Quaternion();
  private readonly _qFingerDelta = new THREE.Quaternion();
  private readonly _qMountW = new THREE.Quaternion();
  private readonly _qParentW = new THREE.Quaternion();
  private readonly _qParentInvW = new THREE.Quaternion();
  private readonly _qHandCurW = new THREE.Quaternion();
  private readonly _qHandAlignW = new THREE.Quaternion();
  private readonly _qHandTargetW = new THREE.Quaternion();
  private readonly _eTmp = new THREE.Euler(0, 0, 0, "YXZ");
  private readonly _mParentDelta = new THREE.Matrix4();
  private readonly _mRestNow = new THREE.Matrix4();
  private readonly _mRot = new THREE.Matrix4();
  private readonly _mDesired = new THREE.Matrix4();
  private readonly _mLocal = new THREE.Matrix4();

  constructor(slot: BroadcastPlayerSlot) {
    this.slot = slot;
    this.root.name = `broadcast_avatar_${slot}`;
    this.root.add(this.modelHolder);

    // Posición reglamentaria detrás de cada fondo de mesa (+Z para A mirando a -Z; -Z para B mirando a +Z)
    this.root.position.set(0, 0, slot === "A" ? 1.82 : -1.82);
    this.root.rotation.y = slot === "A" ? Math.PI : 0;
    this.currentYaw = this.root.rotation.y;
    this.prevRootX = this.root.position.x;
    this.prevRootZ = this.root.position.z;

    // Cartela flotante compacta sobre la cabeza
    this.nameplateCanvas = document.createElement("canvas");
    this.nameplateCanvas.width = 512;
    this.nameplateCanvas.height = 128;
    this.nameplateTex = new THREE.CanvasTexture(this.nameplateCanvas);
    this.nameplateTex.colorSpace = THREE.SRGBColorSpace;
    const spMat = new THREE.SpriteMaterial({
      map: this.nameplateTex,
      transparent: true,
      depthWrite: false,
    });
    this.nameplateSprite = new THREE.Sprite(spMat);
    this.nameplateSprite.scale.set(0.58, 0.145, 1);
    this.nameplateSprite.position.set(0, 1.94, 0);
    this.root.add(this.nameplateSprite);
  }

  public setNameplateVisible(visible: boolean): void {
    this.nameplateSprite.visible = visible;
  }

  public async applyManifest(manifest: AvatarManifest): Promise<void> {
    this.manifest = manifest;
    this.standingEyeY = Math.max(1.25, manifest.heightM - 0.12);
    this.drawNameplate(manifest);

    const targetUrl = manifest.assets.modelUrl || "/assets/avatars/basico.glb";
    if (targetUrl !== this.loadedModelUrl) {
      const gen = ++this.loadGeneration;
      try {
        const gltf = await loadCachedGltf(targetUrl);
        if (this.disposed || gen !== this.loadGeneration) return;
        await this.bindClonedModel(gltf, manifest, targetUrl);
      } catch {
        if (targetUrl !== "/assets/avatars/basico.glb") {
          const fallback = await loadCachedGltf("/assets/avatars/basico.glb");
          if (this.disposed || gen !== this.loadGeneration) return;
          await this.bindClonedModel(fallback, manifest, "/assets/avatars/basico.glb");
        }
      }
    } else {
      this.applyVisualStyling(manifest);
    }
  }

  private drawNameplate(m: AvatarManifest): void {
    const ctx = this.nameplateCanvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, 512, 128);

    ctx.fillStyle = "rgba(6, 15, 34, 0.86)";
    ctx.strokeStyle = m.outfit.accentHex || "#35e0ff";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(14, 18, 484, 92, 20);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = m.outfit.accentHex || "#35e0ff";
    ctx.font = "bold 25px system-ui, sans-serif";
    const tag = m.clubTag ? `[${m.clubTag}] ` : "";
    ctx.fillText(`${tag}${m.displayName}`.slice(0, 26), 36, 62);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "600 18px system-ui, sans-serif";
    ctx.fillText(
      `Avatar: ${m.avatarId.toUpperCase()} · Pala: ${m.paddle.skinId.toUpperCase()}`,
      36,
      94
    );
    this.nameplateTex.needsUpdate = true;
  }

  private clearModel(): void {
    while (this.modelHolder.children.length > 0) {
      this.modelHolder.remove(this.modelHolder.children[0]);
    }
    this.bones = {};
    this.restQuats = {};
    this.aimRest = {};
    this.leftArm = null;
    this.rightArm = null;
    this.paddleMount = null;
    this.paddleRubberMat = null;
    this.paddleCarbonMat = null;
  }

  private async bindClonedModel(
    gltf: GLTF,
    manifest: AvatarManifest,
    url: string
  ): Promise<void> {
    this.clearModel();
    const cloned = SkeletonUtils.clone(gltf.scene);

    cloned.traverse((obj) => {
      const raw =
        (obj.userData && typeof obj.userData.name === "string" && obj.userData.name) ||
        obj.name ||
        "";
      if (!raw) return;
      if (raw.startsWith("mixamorig:")) {
        obj.name = raw;
      } else if ((obj as THREE.Bone).isBone) {
        const stripped = raw.replace(/^mixamorig\d*[:_]?/i, "");
        if (KNOWN_MIXAMO_BONES.has(stripped)) {
          obj.name = `mixamorig:${stripped}`;
        }
      }
    });

    // CRÍTICO: medir bounds y registrar bind-pose con `root` en identidad (0,0,0)
    // para que `modelHolder.position` quede en espacio LOCAL y no desplace el avatar al centro de la mesa.
    const savedPos = this.root.position.clone();
    const savedRot = this.root.rotation.clone();
    this.root.position.set(0, 0, 0);
    this.root.rotation.set(0, 0, 0);

    this.modelHolder.add(cloned);
    this.modelHolder.scale.setScalar(1);
    this.modelHolder.position.set(0, 0, 0);
    this.root.updateMatrixWorld(true);

    // Recolectar huesos ANTES de escalar para medir distancia anatómica exacta Head <-> Hips
    cloned.traverse((obj) => {
      if ((obj as THREE.Bone).isBone || obj.name.startsWith("mixamorig:")) {
        const b = obj as THREE.Bone;
        this.bones[b.name] = b;
        this.restQuats[b.name] = b.quaternion.clone();
      }
    });

    const headBone = this.bones["mixamorig:Head"];
    const hipsBone = this.bones["mixamorig:Hips"];
    const targetHeadToHips = manifest.bodyVariant === "female" ? 0.58 : 0.62;
    const standingHipY = manifest.bodyVariant === "female" ? 0.89 : 0.94;

    let scale = 1;
    if (headBone && hipsBone) {
      const pHead = new THREE.Vector3();
      const pHips = new THREE.Vector3();
      headBone.getWorldPosition(pHead);
      hipsBone.getWorldPosition(pHips);
      const rawBoneSpan = pHead.y - pHips.y;
      if (rawBoneSpan > 1e-4) {
        scale = targetHeadToHips / rawBoneSpan;
      } else {
        const box = new THREE.Box3().setFromObject(cloned);
        const size = new THREE.Vector3();
        box.getSize(size);
        scale = manifest.heightM / Math.max(0.2, size.y);
      }
    } else {
      const catalogEntry =
        AVATAR_CATALOG_HUB[manifest.avatarId as AvatarCatalogId] ?? null;
      const targetSpanY = catalogEntry ? catalogEntry.targetSpanY : manifest.heightM;
      const box = new THREE.Box3().setFromObject(cloned);
      const size = new THREE.Vector3();
      box.getSize(size);
      scale = targetSpanY / Math.max(0.2, size.y);
    }

    this.modelHolder.scale.setScalar(scale);
    this.root.updateMatrixWorld(true);

    const scaledBox = new THREE.Box3().setFromObject(cloned);
    const center = new THREE.Vector3();
    scaledBox.getCenter(center);

    let yOffset = -scaledBox.min.y;
    this.isFullBodyAvatar = true;
    if (hipsBone) {
      const hipsAfter = new THREE.Vector3();
      hipsBone.getWorldPosition(hipsAfter);
      const legsBelowHips = hipsAfter.y - scaledBox.min.y;
      if (legsBelowHips > 0.78) {
        // Avatar de cuerpo completo con pies: apoyar suela en y = 0
        this.isFullBodyAvatar = true;
        yOffset = -scaledBox.min.y;
      } else {
        // Avatar busto/torso superior: anclar cadera exactamente a la altura ergonómica sobre la mesa (0.76 m)
        this.isFullBodyAvatar = false;
        yOffset = standingHipY - hipsAfter.y;
      }
    }

    this.modelHolder.position.set(-center.x, yOffset, -center.z);
    this.root.updateMatrixWorld(true);

    const finalBox = new THREE.Box3().setFromObject(cloned);
    this.modelTopY = Math.max(1.55, finalBox.max.y);
    const needsLowerFade = finalBox.min.y > 0.12;
    const fadeLo = finalBox.min.y + 0.01;
    const fadeHi = finalBox.min.y + 0.22;

    cloned.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.frustumCulled = false;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (needsLowerFade) {
          this.applyLowerFadeShader(mesh, fadeLo, fadeHi);
        }
      }
    });

    this.root.updateMatrixWorld(true);
    this.rightArm = this.buildArmChain("Right", -1);
    this.leftArm = this.buildArmChain("Left", 1);

    await this.mountPaddle(manifest);
    this.applyVisualStyling(manifest);

    // Restaurar ubicación real del jugador detrás de la mesa
    this.root.position.copy(savedPos);
    this.root.rotation.copy(savedRot);
    this.root.updateMatrixWorld(true);
    this.loadedModelUrl = url;
  }

  private applyLowerFadeShader(mesh: THREE.Mesh, fadeLo: number, fadeHi: number): void {
    const patchMat = (orig: THREE.Material): THREE.Material => {
      const mat = orig.clone();
      mat.transparent = true;
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uBroadcastFadeLo = { value: fadeLo };
        shader.uniforms.uBroadcastFadeHi = { value: fadeHi };
        shader.vertexShader = shader.vertexShader
          .replace(
            "#include <common>",
            "#include <common>\nvarying float vBroadcastWorldY;"
          )
          .replace(
            "#include <worldpos_vertex>",
            `#include <worldpos_vertex>
            vec4 bWorldPos = vec4(transformed, 1.0);
            #ifdef USE_INSTANCING
              bWorldPos = instanceMatrix * bWorldPos;
            #endif
            bWorldPos = modelMatrix * bWorldPos;
            vBroadcastWorldY = bWorldPos.y;`
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            "#include <common>",
            "#include <common>\nuniform float uBroadcastFadeLo;\nuniform float uBroadcastFadeHi;\nvarying float vBroadcastWorldY;"
          )
          .replace(
            "#include <dithering_fragment>",
            `#include <dithering_fragment>
            float bFade = smoothstep(uBroadcastFadeLo, uBroadcastFadeHi, vBroadcastWorldY);
            if (bFade < 0.02) discard;
            gl_FragColor.a *= bFade;`
          );
      };
      mat.needsUpdate = true;
      return mat;
    };

    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(patchMat);
    } else if (mesh.material) {
      mesh.material = patchMat(mesh.material);
    }
  }

  private async mountPaddle(manifest: AvatarManifest): Promise<void> {
    const domHandName =
      manifest.handedness === "left" ? "mixamorig:LeftHand" : "mixamorig:RightHand";
    const handBone = this.bones[domHandName];
    if (!handBone) return;

    try {
      const paddleGltf = await loadCachedGltf(
        manifest.paddle.modelUrl || "/assets/models/pala_pro.glb"
      );
      if (this.disposed) return;

      const paddleScene = paddleGltf.scene.clone(true);
      paddleScene.updateMatrixWorld(true);
      const pBox = new THREE.Box3().setFromObject(paddleScene);
      const pSize = new THREE.Vector3();
      const pCenter = new THREE.Vector3();
      pBox.getSize(pSize);
      pBox.getCenter(pCenter);
      const maxDim = Math.max(pSize.x, pSize.y, pSize.z, 1e-4);

      paddleScene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          const orig = mesh.material as THREE.MeshStandardMaterial;
          const mat = orig && orig.clone ? orig.clone() : new THREE.MeshStandardMaterial();
          mat.side = THREE.DoubleSide;
          if (/rubber|goma/i.test(mesh.name)) {
            this.paddleRubberMat = mat;
          } else {
            this.paddleCarbonMat = mat;
          }
          mesh.material = mat;
          mesh.castShadow = true;
          mesh.frustumCulled = false;
        }
      });

      this.root.updateMatrixWorld(true);
      const col0 = new THREE.Vector3().setFromMatrixColumn(handBone.matrixWorld, 0);
      const sW = Math.max(1e-6, col0.length());

      const mount = new THREE.Group();
      mount.name = "broadcast_paddle_mount";
      // Emparentar directamente al hueso de la mano compensando sW (evita PaddleSocket con escala Y negativa y Armature 100x)
      mount.position.set(0, 0.06 / sW, 0.015 / sW);
      if (manifest.handedness === "left") {
        mount.quaternion.set(-0.6027, 0.2823, 0.3289, 0.67).normalize();
      } else {
        mount.quaternion.set(-0.6027, -0.2823, -0.3289, 0.67).normalize();
      }
      mount.scale.setScalar(0.268 / maxDim / sW);

      // Asentar el mango dentro de la palma
      paddleScene.position.set(-pCenter.x, -pBox.min.y - pSize.y * 0.24, -pCenter.z);
      mount.add(paddleScene);
      handBone.add(mount);
      this.paddleMount = mount;
    } catch {
      // Sin pala si el GLB no carga
    }
  }

  private applyVisualStyling(manifest: AvatarManifest): void {
    if (this.paddleRubberMat) {
      this.paddleRubberMat.color.set(manifest.paddle.rubberHex);
      this.paddleRubberMat.roughness = 0.4;
      this.paddleRubberMat.side = THREE.DoubleSide;
    }
    if (this.paddleCarbonMat) {
      this.paddleCarbonMat.color.set(manifest.paddle.gripHex);
      this.paddleCarbonMat.roughness = 0.35;
      this.paddleCarbonMat.metalness = 0.25;
      this.paddleCarbonMat.side = THREE.DoubleSide;
    }
    this.nameplateSprite.position.y = this.modelTopY + 0.16;
  }

  private buildArmChain(side: "Left" | "Right", sideSign: number): ArmChain | null {
    const shoulder = this.bones[`mixamorig:${side}Shoulder`];
    const arm = this.bones[`mixamorig:${side}Arm`];
    const foreArm = this.bones[`mixamorig:${side}ForeArm`];
    const hand = this.bones[`mixamorig:${side}Hand`];
    if (!shoulder || !arm || !foreArm || !hand) return null;

    this.recordAimRest(arm, foreArm);
    this.recordAimRest(foreArm, hand);

    const pArm = new THREE.Vector3();
    const pFore = new THREE.Vector3();
    const pHand = new THREE.Vector3();
    arm.getWorldPosition(pArm);
    foreArm.getWorldPosition(pFore);
    hand.getWorldPosition(pHand);

    const curlFingers: THREE.Bone[] = [];
    for (const finger of ["Middle", "Ring", "Pinky"]) {
      for (const seg of [1, 2, 3]) {
        const b = this.bones[`mixamorig:${side}Hand${finger}${seg}`];
        if (b) curlFingers.push(b);
      }
    }
    const indexFingers: THREE.Bone[] = [];
    for (const seg of [1, 2, 3]) {
      const b = this.bones[`mixamorig:${side}HandIndex${seg}`];
      if (b) indexFingers.push(b);
    }

    return {
      shoulder,
      arm,
      foreArm,
      hand,
      curlFingers,
      indexFingers,
      thumb: this.bones[`mixamorig:${side}HandThumb1`],
      lenA: Math.max(0.14, pArm.distanceTo(pFore)),
      lenB: Math.max(0.14, pFore.distanceTo(pHand)),
      sideSign,
    };
  }

  private recordAimRest(bone: THREE.Bone, childBone: THREE.Bone): void {
    if (!bone.parent) return;
    bone.parent.updateWorldMatrix(true, false);
    bone.updateWorldMatrix(true, false);
    childBone.updateWorldMatrix(true, false);

    const pChild = new THREE.Vector3();
    childBone.getWorldPosition(pChild);
    const mBindBone = bone.matrixWorld.clone();
    const dChildLocal = pChild.clone().applyMatrix4(mBindBone.clone().invert());

    this.aimRest[bone.name] = {
      mBindParentInv: bone.parent.matrixWorld.clone().invert(),
      mBindBone,
      dChildLocal,
    };
  }

  public pushPose(pose: CompactPlayerPose): void {
    if (pose.seq <= this.lastSeq && this.lastSeq - pose.seq < 500) {
      return; // Descarta poses antiguas fuera de secuencia
    }
    this.lastSeq = pose.seq;
    this.poseBuffer.push({ recvTimeMs: performance.now(), pose });
    if (this.poseBuffer.length > 12) {
      this.poseBuffer.shift();
    }
  }

  public resetSequence(): void {
    this.lastSeq = -1;
    this.poseBuffer.length = 0;
  }

  private sampleInterpolatedPose(): CompactPlayerPose | null {
    const n = this.poseBuffer.length;
    if (n === 0) return null;
    if (n === 1) return this.poseBuffer[0].pose;

    const renderTime = performance.now() - 80; // 80 ms buffer anti-jitter
    let idx = n - 1;
    while (idx > 0 && this.poseBuffer[idx - 1].recvTimeMs > renderTime) {
      idx -= 1;
    }

    const curr = this.poseBuffer[idx];
    if (idx === 0) return curr.pose;
    const prev = this.poseBuffer[idx - 1];
    const span = Math.max(1, curr.recvTimeMs - prev.recvTimeMs);
    const t = THREE.MathUtils.clamp((renderTime - prev.recvTimeMs) / span, 0, 1);

    const lerp7 = (a: PoseTransform7, b: PoseTransform7): PoseTransform7 => {
      this._vTmpA.set(a[0], a[1], a[2]);
      this._vTmpB.set(b[0], b[1], b[2]);
      this._vTmpA.lerp(this._vTmpB, t);
      this._qTmpA.set(a[3], a[4], a[5], a[6]);
      this._qTmpB.set(b[3], b[4], b[5], b[6]);
      this._qTmpA.slerp(this._qTmpB, t);
      return [
        this._vTmpA.x,
        this._vTmpA.y,
        this._vTmpA.z,
        this._qTmpA.x,
        this._qTmpA.y,
        this._qTmpA.z,
        this._qTmpA.w,
      ];
    };

    return {
      ...curr.pose,
      head: lerp7(prev.pose.head, curr.pose.head),
      leftHand: lerp7(prev.pose.leftHand, curr.pose.leftHand),
      rightHand: lerp7(prev.pose.rightHand, curr.pose.rightHand),
      paddle: lerp7(prev.pose.paddle, curr.pose.paddle),
    };
  }

  public update(dtRaw: number): void {
    const dt = Math.min(0.05, Math.max(0.001, dtRaw));
    const pose = this.sampleInterpolatedPose();
    if (!pose) return;

    this._vHeadP.set(pose.head[0], pose.head[1], pose.head[2]);
    this._qHead.set(pose.head[3], pose.head[4], pose.head[5], pose.head[6]);
    this._vLeftP.set(pose.leftHand[0], pose.leftHand[1], pose.leftHand[2]);
    this._vRightP.set(pose.rightHand[0], pose.rightHand[1], pose.rightHand[2]);
    this._vPadP.set(pose.paddle[0], pose.paddle[1], pose.paddle[2]);
    this._qPad.set(pose.paddle[3], pose.paddle[4], pose.paddle[5], pose.paddle[6]);

    // 1. Estimación de raíz corporal / pelvis respetando margen físico de mesa (halfLen = 1.37 m)
    const minDistZ = 1.62;
    const clampedZ =
      this.slot === "A"
        ? Math.max(minDistZ, this._vHeadP.z + 0.06)
        : Math.min(-minDistZ, this._vHeadP.z - 0.06);
    const targetX = THREE.MathUtils.clamp(this._vHeadP.x, -1.65, 1.65);

    const alphaRoot = 1 - Math.exp(-dt * 14);
    this.root.position.x = THREE.MathUtils.lerp(this.root.position.x, targetX, alphaRoot);
    this.root.position.z = THREE.MathUtils.lerp(this.root.position.z, clampedZ, alphaRoot);

    const crouchTarget = THREE.MathUtils.clamp(this.standingEyeY - this._vHeadP.y, 0, 0.36);
    this.currentCrouch = THREE.MathUtils.lerp(this.currentCrouch, crouchTarget, alphaRoot);
    this.root.position.y = -this.currentCrouch * 0.34;

    // Orientación mirando a la mesa + giro atlético sutil de torso durante golpe
    const baseFacing = this.slot === "A" ? Math.PI : 0;
    const strokeTurn =
      pose.animState === "forehand" || pose.animState === "smash"
        ? -0.22
        : pose.animState === "backhand"
          ? 0.2
          : pose.animState === "serve"
            ? -0.28
            : 0;
    this.currentYaw = THREE.MathUtils.lerp(
      this.currentYaw,
      baseFacing + strokeTurn,
      1 - Math.exp(-dt * 10)
    );
    this.root.rotation.y = this.currentYaw;
    this.root.updateMatrixWorld(true);
    this.root.getWorldQuaternion(this._qRootW);
    this._qRootInvW.copy(this._qRootW).invert();

    // 2. Velocidad horizontal para locomoción procedimental de piernas
    const vx = (this.root.position.x - this.prevRootX) / dt;
    const vz = (this.root.position.z - this.prevRootZ) / dt;
    this.prevRootX = this.root.position.x;
    this.prevRootZ = this.root.position.z;
    const speed = Math.hypot(vx, vz);
    this.smoothSpeed = THREE.MathUtils.lerp(this.smoothSpeed, speed, 1 - Math.exp(-dt * 9));
    this.stridePhase += this.smoothSpeed * dt * 6.5;

    // 3. Columna + Cuello + Cabeza (seguimiento real del HMD)
    const leanPitch = 0.08 + this.currentCrouch * 0.65;
    this._eTmp.setFromQuaternion(this._qHead, "YXZ");
    const relHeadYaw = THREE.MathUtils.clamp(
      this.wrapAngle(this._eTmp.y - this.currentYaw),
      -0.6,
      0.6
    );
    const relHeadPitch = THREE.MathUtils.clamp(this._eTmp.x, -0.35, 0.35);

    this.applyRootEulerToBone("mixamorig:Spine", leanPitch * 0.3, relHeadYaw * 0.14);
    this.applyRootEulerToBone("mixamorig:Spine1", leanPitch * 0.35, relHeadYaw * 0.16);
    this.applyRootEulerToBone("mixamorig:Spine2", leanPitch * 0.35, relHeadYaw * 0.18);
    this.applyRootEulerToBone("mixamorig:Neck", relHeadPitch * 0.25, relHeadYaw * 0.25);
    this.applyRootEulerToBone("mixamorig:Head", relHeadPitch * 0.75, relHeadYaw * 0.75);

    // 4. Locomoción procedimental de piernas (solo en avatares de cuerpo completo con pies)
    if (this.isFullBodyAvatar) {
      const strideAmp = Math.min(0.38, this.smoothSpeed * 0.2);
      const crouchKnee = this.currentCrouch * 1.1;
      const swingL = Math.sin(this.stridePhase) * strideAmp;
      const swingR = -swingL;

      this.applyRootEulerToBone("mixamorig:LeftUpLeg", -crouchKnee * 0.55 + swingL, 0, -0.08);
      this.applyRootEulerToBone(
        "mixamorig:LeftLeg",
        crouchKnee + Math.max(0, -swingL) * 0.6,
        0,
        0
      );
      this.applyRootEulerToBone("mixamorig:RightUpLeg", -crouchKnee * 0.55 + swingR, 0, 0.08);
      this.applyRootEulerToBone(
        "mixamorig:RightLeg",
        crouchKnee + Math.max(0, -swingR) * 0.6,
        0,
        0
      );
    }

    // 5. IK analítica de 2 huesos en AMBOS brazos + agarre shakehand + orientación de pala
    const paddleIsLeft = (pose.flags & 8) !== 0;
    const targetRightW = paddleIsLeft ? this._vRightP : this._vPadP;
    const targetLeftW = paddleIsLeft ? this._vPadP : this._vLeftP;

    if (this.rightArm) {
      this.solveArm(this.rightArm, targetRightW, !paddleIsLeft, pose.animState);
    }
    if (this.leftArm) {
      this.solveArm(this.leftArm, targetLeftW, paddleIsLeft, pose.animState);
    }
  }

  private wrapAngle(a: number): number {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  private solveArm(
    chain: ArmChain,
    targetWorld: THREE.Vector3,
    isPaddleHand: boolean,
    animState: BroadcastAnimState
  ): void {
    const restArm = this.restQuats[chain.arm.name];
    const restFore = this.restQuats[chain.foreArm.name];
    const restHand = this.restQuats[chain.hand.name];
    if (!restArm || !restFore || !restHand) return;

    // Clamping de seguridad en espacio local de `root`: los brazos siempre trabajan delante del torso
    this._vLocalTarget.copy(targetWorld);
    this.root.worldToLocal(this._vLocalTarget);
    this._vLocalTarget.z = Math.max(-0.08, this._vLocalTarget.z);
    this._vLocalTarget.y = THREE.MathUtils.clamp(this._vLocalTarget.y, 0.55, 1.85);
    this._vClampedTargetW.copy(this._vLocalTarget);
    this.root.localToWorld(this._vClampedTargetW);

    chain.arm.quaternion.copy(restArm);
    chain.foreArm.quaternion.copy(restFore);
    chain.hand.quaternion.copy(restHand);
    chain.arm.updateMatrixWorld(true);
    chain.arm.getWorldPosition(this._vShoulderW);

    // Polo de codo natural (ligeramente hacia fuera y abajo)
    this._vPoleW
      .set(chain.sideSign * 0.45, -0.82, -0.35)
      .applyQuaternion(this._qRootW)
      .normalize();

    solveTwoBoneWorld(
      this._vShoulderW,
      this._vClampedTargetW,
      this._vPoleW,
      chain.lenA,
      chain.lenB,
      this._vElbowW,
      this._vWristW
    );

    this.aimBoneFromRest(chain.arm, chain.foreArm, this._vElbowW);
    this.aimBoneFromRest(chain.foreArm, chain.hand, this._vWristW);

    // Orientar la muñeca de la mano con pala para que la goma mire hacia la red/rival
    if (isPaddleHand && this.paddleMount && chain.hand.parent) {
      this.paddleMount.updateMatrixWorld(true);
      this.paddleMount.getWorldQuaternion(this._qMountW);
      this._vCurNormalW
        .copy(PALA_BLADE_NORMAL_LOCAL)
        .applyQuaternion(this._qMountW)
        .normalize();

      // Normal deseada desde el cuaternión de pala del PoseStream (o hacia la red si es identidad)
      const isIdentityPad =
        Math.abs(this._qPad.x) < 1e-4 &&
        Math.abs(this._qPad.y) < 1e-4 &&
        Math.abs(this._qPad.z) < 1e-4;
      if (isIdentityPad) {
        const towardNetZ = this.slot === "A" ? -1 : 1;
        this._vDesiredNormalW.set(0, animState === "serve" ? 0.35 : -0.15, towardNetZ).normalize();
      } else {
        this._vDesiredNormalW
          .set(0, 0, 1)
          .applyQuaternion(this._qPad)
          .normalize();
      }
      if (this._vCurNormalW.dot(this._vDesiredNormalW) < 0) {
        this._vCurNormalW.negate();
      }

      this._qHandAlignW.setFromUnitVectors(this._vCurNormalW, this._vDesiredNormalW);
      chain.hand.parent.getWorldQuaternion(this._qParentW);
      chain.hand.getWorldQuaternion(this._qHandCurW);
      this._qHandTargetW.multiplyQuaternions(this._qHandAlignW, this._qHandCurW);
      this._qParentInvW.copy(this._qParentW).invert();
      this._qDesiredLocal.multiplyQuaternions(this._qParentInvW, this._qHandTargetW);
      chain.hand.quaternion.slerp(this._qDesiredLocal, 0.72);
      chain.hand.updateMatrixWorld(true);
    }

    // Pose de dedos: agarre shakehand cerrado en la mano de la pala; relajada/saque en mano libre
    const sign = chain.sideSign < 0 ? 1 : -1; // Right: +X curl; Left: -X curl
    const curlOther = isPaddleHand ? 0.96 : animState === "serve" ? 0.14 : 0.32;
    for (const fBone of chain.curlFingers) {
      const fRest = this.restQuats[fBone.name];
      if (!fRest) continue;
      this._eTmp.set(sign * curlOther, 0, 0, "XYZ");
      this._qFingerDelta.setFromEuler(this._eTmp);
      fBone.quaternion.copy(fRest).multiply(this._qFingerDelta);
    }
    const indexCurl = isPaddleHand ? 0.16 : animState === "serve" ? 0.12 : 0.25;
    for (const idxBone of chain.indexFingers) {
      const iRest = this.restQuats[idxBone.name];
      if (!iRest) continue;
      this._eTmp.set(sign * indexCurl, 0, 0, "XYZ");
      this._qFingerDelta.setFromEuler(this._eTmp);
      idxBone.quaternion.copy(iRest).multiply(this._qFingerDelta);
    }
  }

  private applyRootEulerToBone(
    boneName: string,
    pitch: number,
    yaw: number,
    roll = 0
  ): void {
    const bone = this.bones[boneName];
    const rest = this.restQuats[boneName];
    if (!bone || !rest) return;
    this._eTmp.set(pitch, yaw, roll, "YXZ");
    this._qDeltaLocal.setFromEuler(this._eTmp);
    this._qDeltaW.copy(this._qRootW).multiply(this._qDeltaLocal).multiply(this._qRootInvW);
    applyWorldDeltaFromRest(bone, rest, this._qDeltaW);
    bone.updateMatrixWorld(true);
  }

  private aimBoneFromRest(
    bone: THREE.Bone,
    childBone: THREE.Bone,
    desiredChildPosW: THREE.Vector3
  ): void {
    const rest = this.aimRest[bone.name];
    if (!bone.parent || !rest) return;

    bone.parent.updateWorldMatrix(true, false);
    this._mParentDelta.copy(bone.parent.matrixWorld).multiply(rest.mBindParentInv);
    this._mRestNow.copy(this._mParentDelta).multiply(rest.mBindBone);

    this._vRestDirW.copy(rest.dChildLocal).applyMatrix4(this._mRestNow);
    const me = this._mRestNow.elements;
    this._vRestDirW.x -= me[12];
    this._vRestDirW.y -= me[13];
    this._vRestDirW.z -= me[14];

    bone.getWorldPosition(this._vJointPos);
    this._vDir.subVectors(desiredChildPosW, this._vJointPos);
    if (this._vDir.lengthSq() < 1e-8 || this._vRestDirW.lengthSq() < 1e-8) return;
    this._vRestDirW.normalize();
    this._vDir.normalize();

    this._qDeltaW.setFromUnitVectors(this._vRestDirW, this._vDir);
    this._mRot.makeRotationFromQuaternion(this._qDeltaW);
    this._mDesired.copy(this._mRot).multiply(this._mRestNow);
    this._mLocal.copy(bone.parent.matrixWorld).invert().multiply(this._mDesired);
    this._mLocal.decompose(this._vJointPos, this._qDesiredLocal, this._vScale);
    bone.quaternion.copy(this._qDesiredLocal);
    bone.updateMatrixWorld(true);
  }

  public dispose(): void {
    this.disposed = true;
    this.clearModel();
    this.nameplateTex.dispose();
    (this.nameplateSprite.material as THREE.Material).dispose();
  }
}
