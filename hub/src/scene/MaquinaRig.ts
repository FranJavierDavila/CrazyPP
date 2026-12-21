import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  applyWorldDeltaFromRest,
  computeLookAngles,
  selectPointingArm,
  solveTwoBoneWorld,
} from "./ikMath";

export type AnnouncementPhase =
  | "none"
  | "pointing"
  | "disintegrating"
  | "hidden"
  | "rematerializing";

export type MaquinaState =
  | "idle"
  | "juggle"
  | "flourish"
  | "attention"
  | "lookAt"
  | "pointLeft"
  | "pointRight"
  | "confirm"
  | "returnToIdle"
  | "transition"
  | "announcePoint"
  | "disintegrating"
  | "hidden"
  | "rematerializing";

type IdleRoutine = "juggle" | "flourish_drive" | "flourish_ready";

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
  index1?: THREE.Bone;
  index2?: THREE.Bone;
  index3?: THREE.Bone;
  curlFingers: THREE.Bone[];
  thumb?: THREE.Bone;
  lenA: number;
  lenB: number;
  sideSign: number; // -1 for right (-X), +1 for left (+X)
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

const UP_Y = new THREE.Vector3(0, 1, 0);

/**
 * Shader de desvanecimiento inferior en espacio MUNDO (vWorldY) + desintegración
 * holográfica progresiva (uDisintegrate 0..1) con frente láser cian/dorado y
 * micro-glitch de scanlines para fusionar a Máquina con el proyector inferior.
 */
function applyWorldLowerFadeShader(
  material: THREE.Material,
  worldFadeLo: number,
  worldFadeHi: number,
  timeUniform: { value: number },
  disintegrateUniform: { value: number },
  boundsYUniform: { value: THREE.Vector2 }
): void {
  const mat = material as THREE.MeshStandardMaterial;
  if (mat.userData.__hubFadeApplied) return;
  mat.userData.__hubFadeApplied = true;
  mat.transparent = true;
  mat.depthWrite = true;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.hubFadeLo = { value: worldFadeLo };
    shader.uniforms.hubFadeHi = { value: worldFadeHi };
    shader.uniforms.uHubTime = timeUniform;
    shader.uniforms.uDisintegrate = disintegrateUniform;
    shader.uniforms.uBoundsY = boundsYUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
         varying float vHubWorldY;`
      )
      .replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>
         vec4 hubWp = modelMatrix * vec4(transformed, 1.0);
         vHubWorldY = hubWp.y;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
         varying float vHubWorldY;
         uniform float hubFadeLo;
         uniform float hubFadeHi;
         uniform float uHubTime;
         uniform float uDisintegrate;
         uniform vec2 uBoundsY;`
      )
      .replace(
        "#include <dithering_fragment>",
        `float hubFade = smoothstep(hubFadeLo, hubFadeHi, vHubWorldY);
         float hubRim = smoothstep(0.0, 0.36, hubFade) * (1.0 - smoothstep(0.36, 0.96, hubFade));
         float hubScan = 0.65 + 0.35 * sin(vHubWorldY * 145.0 - uHubTime * 9.0);
         gl_FragColor.rgb += vec3(0.16, 0.85, 1.0) * hubRim * hubScan * 0.72;
         gl_FragColor.a *= hubFade;

         if (uDisintegrate > 0.001) {
           float sweepY = mix(uBoundsY.x - 0.14, uBoundsY.y + 0.16, uDisintegrate);
           float bandNoise = fract(sin(floor(vHubWorldY * 44.0 + uHubTime * 16.0) * 127.1) * 43758.5453);
           float activeEnvelope = smoothstep(0.0, 0.12, uDisintegrate) * (1.0 - smoothstep(0.88, 1.0, uDisintegrate));
           float jitterY = (bandNoise - 0.5) * 0.14 * activeEnvelope;
           float distToSweep = (vHubWorldY + jitterY) - sweepY;
           if (distToSweep < 0.0) discard;
           float edgeGlow = exp(-distToSweep * 15.0) * activeEnvelope;
           float sparkle = step(0.65, bandNoise) * edgeGlow;
           gl_FragColor.rgb += vec3(0.20, 0.92, 1.0) * edgeGlow * 1.45 + vec3(1.0, 0.85, 0.38) * sparkle * 1.1;
         }

         if (gl_FragColor.a < 0.02) discard;
         #include <dithering_fragment>`
      );
  };
  mat.customProgramCacheKey = () => "crazypp_hub_world_lower_fade_v3";
  mat.needsUpdate = true;
}

export class MaquinaRig {
  public readonly root = new THREE.Group();
  public state: MaquinaState = "juggle";

  private readonly modelHolder = new THREE.Group();
  private readonly bones: Record<string, THREE.Bone> = {};
  private readonly restQuats: Record<string, THREE.Quaternion> = {};
  private readonly aimRest: Record<string, AimRestData> = {};
  private readonly materials: THREE.Material[] = [];
  private readonly fadeTimeUniform = { value: 0 };
  private readonly disintegrateUniform = { value: 0 };
  private readonly boundsYUniform = { value: new THREE.Vector2(0.5, 1.75) };

  // Coreografía de anuncios holográficos (señalar a cámara -> desintegrar -> rematerializar)
  private announcementPhase: AnnouncementPhase = "none";
  private announceArmWeight = 0;
  private readonly _vAnnounceTargetW = new THREE.Vector3();

  private leftArm: ArmChain | null = null;
  private rightArm: ArmChain | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private idleAction: THREE.AnimationAction | null = null;

  // Pala real montada en PaddleSocket + pelota de botecitos + anillo de impacto
  private paddleMount: THREE.Group | null = null;
  private paddleFaceAnchor: THREE.Object3D | null = null;
  private paddleBaseScale = 1;
  private paddleScaleFactor = 1;
  private readonly paddleBladeNormalLocal = new THREE.Vector3(0, 0, 1);
  private readonly juggleBall: THREE.Mesh;
  private readonly bounceRing: THREE.Mesh;
  private ballVisibleWeight = 0;

  // Coreografía idle cíclica (juggle -> flourish_drive -> flourish_ready)
  private idleRoutine: IdleRoutine = "juggle";
  private routineTime = 0;
  private bouncePhase = 0;
  private bouncePulse = 0;

  // Seguimiento de panel y cursor
  private activeTargetWorld: THREE.Vector3 | null = null;
  private cursorTargetWorld: THREE.Vector3 | null = null;
  private lastCursorTime = -10;
  private activeArm: "left" | "right" = "right";
  private pointWeightLeft = 0;
  private pointWeightRight = 0;
  private currentYaw = 0;
  private currentPitch = 0;
  private confirmTimer = 0;
  private transitionTimer = 0;
  private clockTime = 0;
  private loaded = false;

  // Vectores y matrices preasignados (cero allocations en update)
  private readonly _vHeadLocal = new THREE.Vector3();
  private readonly _vTargetLocal = new THREE.Vector3();
  private readonly _vBallLocal = new THREE.Vector3();
  private readonly _vShoulderW = new THREE.Vector3();
  private readonly _vTargetArmW = new THREE.Vector3();
  private readonly _vPoleW = new THREE.Vector3();
  private readonly _vElbowW = new THREE.Vector3();
  private readonly _vWristW = new THREE.Vector3();
  private readonly _vDir = new THREE.Vector3();
  private readonly _vRestDirW = new THREE.Vector3();
  private readonly _vJointPos = new THREE.Vector3();
  private readonly _vScale = new THREE.Vector3();
  private readonly _vFaceW = new THREE.Vector3();
  private readonly _vNormalW = new THREE.Vector3();
  private readonly _eTmp = new THREE.Euler(0, 0, 0, "YXZ");
  private readonly _qRootW = new THREE.Quaternion();
  private readonly _qRootInvW = new THREE.Quaternion();
  private readonly _qDeltaLocal = new THREE.Quaternion();
  private readonly _qDeltaW = new THREE.Quaternion();
  private readonly _qDesiredLocal = new THREE.Quaternion();
  private readonly _qBlendFrom = new THREE.Quaternion();
  private readonly _qFingerDelta = new THREE.Quaternion();
  private readonly _qMountW = new THREE.Quaternion();
  private readonly _qParentW = new THREE.Quaternion();
  private readonly _qParentInvW = new THREE.Quaternion();
  private readonly _qHandAlignW = new THREE.Quaternion();
  private readonly _qHandTargetW = new THREE.Quaternion();
  private readonly _qHandCurW = new THREE.Quaternion();
  private readonly _mParentDelta = new THREE.Matrix4();
  private readonly _mRestNow = new THREE.Matrix4();
  private readonly _mRot = new THREE.Matrix4();
  private readonly _mDesired = new THREE.Matrix4();
  private readonly _mLocal = new THREE.Matrix4();
  private readonly _vHandTipW = new THREE.Vector3(0, 1.15, 0.35);

  constructor() {
    this.root.name = "maquina_hub_root";
    this.modelHolder.name = "maquina_model_holder";
    this.root.add(this.modelHolder);

    // Pelota 3D de ping pong para el modo idle (botecitos sobre la pala)
    const ballGeo = new THREE.SphereGeometry(0.022, 18, 18);
    const ballMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffd257,
      emissiveIntensity: 0.38,
      roughness: 0.2,
      metalness: 0.05,
    });
    this.juggleBall = new THREE.Mesh(ballGeo, ballMat);
    this.juggleBall.visible = false;
    this.root.add(this.juggleBall);

    // Anillo holográfico sutil al botar la pelota sobre la goma
    const ringGeo = new THREE.RingGeometry(0.018, 0.046, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x35e0ff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.bounceRing = new THREE.Mesh(ringGeo, ringMat);
    this.bounceRing.rotation.x = -Math.PI / 2;
    this.bounceRing.visible = false;
    this.root.add(this.bounceRing);
  }

  public async load(
    modelUrl = "/assets/models/maquina_hub.glb",
    idleClipUrl = "/assets/mocap/basico_idle.glb",
    paddleUrl = "/assets/models/pala_pro.glb"
  ): Promise<void> {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(modelUrl);
    const scene = gltf.scene;

    // 1. Normalizar nombres mixamorig:*
    let paddleSocketNode: THREE.Object3D | null = null;
    scene.traverse((obj) => {
      const raw =
        (obj.userData && typeof obj.userData.name === "string" && obj.userData.name) ||
        obj.name ||
        "";
      if (raw === "PaddleSocket") {
        paddleSocketNode = obj;
      }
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

    this.modelHolder.add(scene);
    this.root.updateMatrixWorld(true);

    // 2. Medir bounds reales en mundo y escalar para encuadre heroico (~1.76 m coronilla)
    const box = new THREE.Box3().setFromObject(scene);
    const size = new THREE.Vector3();
    box.getSize(size);
    const spanY = Math.max(0.1, size.y);
    const targetVisibleHeight = 1.24;
    const scale = targetVisibleHeight / spanY;
    this.modelHolder.scale.setScalar(scale);
    this.root.updateMatrixWorld(true);

    const scaledBox = new THREE.Box3().setFromObject(scene);
    const desiredBaseY = 0.50;
    const center = new THREE.Vector3();
    scaledBox.getCenter(center);
    this.modelHolder.position.set(
      -center.x,
      desiredBaseY - scaledBox.min.y,
      -center.z
    );
    this.root.updateMatrixWorld(true);

    const finalBox = new THREE.Box3().setFromObject(scene);
    const finalSpanY = Math.max(0.1, finalBox.max.y - finalBox.min.y);
    const fadeLo = finalBox.min.y + 0.02 * finalSpanY;
    const fadeHi = finalBox.min.y + 0.19 * finalSpanY;
    this.boundsYUniform.value.set(finalBox.min.y, finalBox.max.y);

    // 3. Indexar huesos, pose bind y aplicar fade shader en espacio mundo
    scene.traverse((obj) => {
      if ((obj as THREE.Bone).isBone || obj.name.startsWith("mixamorig:")) {
        const bone = obj as THREE.Bone;
        this.bones[bone.name] = bone;
        this.restQuats[bone.name] = bone.quaternion.clone();
      }
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.frustumCulled = false;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (m) {
            applyWorldLowerFadeShader(
              m,
              fadeLo,
              fadeHi,
              this.fadeTimeUniform,
              this.disintegrateUniform,
              this.boundsYUniform
            );
            const std = m as THREE.MeshStandardMaterial;
            if (typeof std.roughness === "number") {
              std.roughness = Math.min(std.roughness, 0.62);
            }
            if (typeof std.metalness === "number") {
              std.metalness = Math.max(std.metalness, 0.18);
            }
            this.materials.push(m);
          }
        }
      }
    });

    this.root.updateMatrixWorld(true);
    this.rightArm = this.buildArmChain("Right", -1);
    this.leftArm = this.buildArmChain("Left", 1);

    // 4. Montar la pala real (pala_pro.glb) en PaddleSocket de la mano derecha
    await this.loadAndMountPaddle(loader, paddleUrl, paddleSocketNode);

    // 5. Cargar clip mocap idle opcional
    try {
      const idleGltf = await loader.loadAsync(idleClipUrl);
      if (idleGltf.animations && idleGltf.animations.length > 0) {
        this.setupSubtleIdleMixer(scene, idleGltf.animations[0]);
      }
    } catch {
      // Fallback limpio: animación orgánica procedural
    }

    this.loaded = true;
  }

  private async loadAndMountPaddle(
    loader: GLTFLoader,
    paddleUrl: string,
    paddleSocket: THREE.Object3D | null
  ): Promise<void> {
    const parentNode = paddleSocket ?? this.bones["mixamorig:RightHand"];
    if (!parentNode) return;

    try {
      const gltf = await loader.loadAsync(paddleUrl);
      const paddleScene = gltf.scene;
      paddleScene.updateMatrixWorld(true);

      // Medir tamaño local real de pala_pro.glb y detectar eje fino (normal de goma)
      const pBox = new THREE.Box3().setFromObject(paddleScene);
      const pSize = new THREE.Vector3();
      const pCenter = new THREE.Vector3();
      pBox.getSize(pSize);
      pBox.getCenter(pCenter);

      const maxDim = Math.max(pSize.x, pSize.y, pSize.z, 1e-4);
      const minDim = Math.min(pSize.x, pSize.y, pSize.z);
      if (pSize.x === minDim) {
        this.paddleBladeNormalLocal.set(1, 0, 0);
      } else if (pSize.y === minDim) {
        this.paddleBladeNormalLocal.set(0, 1, 0);
      } else {
        this.paddleBladeNormalLocal.set(0, 0, 1);
      }

      // Dar color característico CrazyPP (goma roja/dorada deportiva + carbono)
      paddleScene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          const origMat = mesh.material as THREE.MeshStandardMaterial;
          if (origMat && origMat.clone) {
            const mat = origMat.clone();
            if (/goma/i.test(mesh.name)) {
              mat.color.setHex(0xe53946);
              mat.roughness = 0.42;
            }
            mesh.material = mat;
            this.materials.push(mat);
          }
        }
      });

      const mount = new THREE.Group();
      mount.name = "hub_paddle_mount";
      parentNode.add(mount);
      this.root.updateMatrixWorld(true);

      // Compensar escala mundo del socket (misma fórmula que avatar_ik.js montarPalaNativa)
      const col0 = new THREE.Vector3().setFromMatrixColumn(parentNode.matrixWorld, 0);
      const sW = Math.max(1e-6, col0.length());
      const desiredWorldLength = 0.275; // ~27.5 cm reglamentario y bien visible en cámara
      this.paddleBaseScale = desiredWorldLength / maxDim / sW;
      mount.scale.setScalar(this.paddleBaseScale);

      // Centrar el mango cerca del origen del socket
      paddleScene.position.set(-pCenter.x, -pBox.min.y - pSize.y * 0.22, -pCenter.z);
      mount.add(paddleScene);

      // Ancla exacta en el centro de la cara de la goma para los botecitos de la pelota
      const faceAnchor = new THREE.Object3D();
      faceAnchor.name = "paddle_face_anchor";
      faceAnchor.position.set(
        0,
        pSize.y * 0.44,
        0
      );
      mount.add(faceAnchor);

      this.paddleMount = mount;
      this.paddleFaceAnchor = faceAnchor;
    } catch {
      // Si falla la carga del GLB, Máquina funciona igual sin pala
    }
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

    const lenA = Math.max(0.12, pArm.distanceTo(pFore));
    const lenB = Math.max(0.12, pFore.distanceTo(pHand));

    const curlFingers: THREE.Bone[] = [];
    for (const finger of ["Middle", "Ring", "Pinky"]) {
      for (const seg of [1, 2, 3]) {
        const b = this.bones[`mixamorig:${side}Hand${finger}${seg}`];
        if (b) curlFingers.push(b);
      }
    }

    return {
      shoulder,
      arm,
      foreArm,
      hand,
      index1: this.bones[`mixamorig:${side}HandIndex1`],
      index2: this.bones[`mixamorig:${side}HandIndex2`],
      index3: this.bones[`mixamorig:${side}HandIndex3`],
      thumb: this.bones[`mixamorig:${side}HandThumb1`],
      curlFingers,
      lenA,
      lenB,
      sideSign,
    };
  }

  private recordAimRest(bone: THREE.Bone, childBone: THREE.Bone): void {
    if (!bone.parent) return;
    bone.parent.updateWorldMatrix(true, false);
    bone.updateWorldMatrix(true, false);
    childBone.updateWorldMatrix(true, false);

    const pBone = new THREE.Vector3();
    const pChild = new THREE.Vector3();
    bone.getWorldPosition(pBone);
    childBone.getWorldPosition(pChild);

    const mBindBone = bone.matrixWorld.clone();
    const mBindBoneInv = mBindBone.clone().invert();
    const dChildLocal = pChild.clone().applyMatrix4(mBindBoneInv);

    this.aimRest[bone.name] = {
      mBindParentInv: bone.parent.matrixWorld.clone().invert(),
      mBindBone,
      dChildLocal,
    };
  }

  private setupSubtleIdleMixer(scene: THREE.Object3D, clip: THREE.AnimationClip): void {
    const boneByCanon: Record<string, THREE.Bone> = {};
    for (const [k, b] of Object.entries(this.bones)) {
      boneByCanon[k.replace(/:/g, "").toLowerCase()] = b;
    }

    const allowedTracks = new Set(["mixamorigspine", "mixamorigspine1", "mixamorigspine2"]);
    const tracks: THREE.KeyframeTrack[] = [];
    for (const tr of clip.tracks) {
      const parts = tr.name.split(".");
      const prop = parts.pop();
      if (prop !== "quaternion") continue;
      const canon = parts.join(".").replace(/:/g, "").toLowerCase();
      if (!allowedTracks.has(canon)) continue;
      const targetBone = boneByCanon[canon];
      if (!targetBone) continue;
      const cloned = tr.clone();
      cloned.name = `${targetBone.uuid}.quaternion`;
      tracks.push(cloned);
    }

    if (tracks.length === 0) return;
    const filteredClip = new THREE.AnimationClip("hub_idle_subtle", clip.duration, tracks);
    this.mixer = new THREE.AnimationMixer(scene);
    this.idleAction = this.mixer.clipAction(filteredClip);
    this.idleAction.setEffectiveWeight(0.2);
    this.idleAction.setEffectiveTimeScale(0.75);
    this.idleAction.play();
  }

  public setCursorWorld(cursorWorld: THREE.Vector3 | null): void {
    if (!cursorWorld) {
      this.cursorTargetWorld = null;
      return;
    }
    if (!this.cursorTargetWorld) {
      this.cursorTargetWorld = cursorWorld.clone();
    } else {
      this.cursorTargetWorld.copy(cursorWorld);
    }
    this.lastCursorTime = this.clockTime;
  }

  public setTarget(targetWorld: THREE.Vector3 | null): void {
    if (!targetWorld) {
      if (this.activeTargetWorld) {
        this.activeTargetWorld = null;
        if (this.state !== "confirm" && this.state !== "transition") {
          this.state = "returnToIdle";
        }
      }
      return;
    }

    this.activeTargetWorld = targetWorld.clone();
    this.root.updateMatrixWorld(true);
    this._vTargetLocal.copy(targetWorld);
    this.root.worldToLocal(this._vTargetLocal);
    this.activeArm = selectPointingArm(this._vTargetLocal.x);
    if (this.state !== "confirm" && this.state !== "transition") {
      this.state = this.activeArm === "left" ? "pointLeft" : "pointRight";
    }
  }

  public triggerConfirm(): void {
    this.confirmTimer = 0.36;
    this.state = "confirm";
  }

  public triggerTransition(): void {
    this.transitionTimer = 0.55;
    this.state = "transition";
  }

  public setAnnouncementPhase(phase: AnnouncementPhase): void {
    this.announcementPhase = phase;
    if (phase === "pointing") {
      this.state = "announcePoint";
    } else if (phase === "disintegrating") {
      this.state = "disintegrating";
    } else if (phase === "hidden") {
      this.disintegrateUniform.value = 1;
      this.modelHolder.visible = false;
      this.state = "hidden";
    } else if (phase === "rematerializing") {
      this.modelHolder.visible = true;
      this.state = "rematerializing";
    } else if (phase === "none") {
      this.modelHolder.visible = true;
      this.state = this.activeTargetWorld
        ? this.activeArm === "left"
          ? "pointLeft"
          : "pointRight"
        : "juggle";
    }
  }

  public getDisintegrateProgress(): number {
    return this.disintegrateUniform.value;
  }

  public getAnnouncementPhase(): AnnouncementPhase {
    return this.announcementPhase;
  }

  public getHandTipWorld(out: THREE.Vector3): THREE.Vector3 {
    return out.copy(this._vHandTipW);
  }

  public isLoaded(): boolean {
    return this.loaded;
  }

  public update(dtRaw: number): void {
    if (!this.loaded) return;
    const dt = Math.min(0.05, Math.max(0.001, dtRaw));
    this.clockTime += dt;
    this.fadeTimeUniform.value = this.clockTime;

    if (this.mixer) {
      this.mixer.update(dt);
    }

    // Progreso suave de desintegración / rematerialización holográfica
    if (this.announcementPhase === "disintegrating") {
      this.disintegrateUniform.value = Math.min(1, this.disintegrateUniform.value + dt / 0.72);
    } else if (this.announcementPhase === "hidden") {
      this.disintegrateUniform.value = 1;
    } else if (this.announcementPhase === "rematerializing") {
      this.disintegrateUniform.value = Math.max(0, this.disintegrateUniform.value - dt / 0.72);
    } else {
      this.disintegrateUniform.value = THREE.MathUtils.lerp(
        this.disintegrateUniform.value,
        0,
        1 - Math.exp(-dt / 0.16)
      );
    }
    this.modelHolder.visible = this.disintegrateUniform.value < 0.992;

    const isAnnouncing = this.announcementPhase !== "none";
    const isAnnouncePointing =
      this.announcementPhase === "pointing" || this.announcementPhase === "disintegrating";
    this.announceArmWeight = THREE.MathUtils.lerp(
      this.announceArmWeight,
      isAnnouncePointing ? 1 : 0,
      1 - Math.exp(-dt / 0.1)
    );

    if (this.announcementPhase === "hidden") {
      this.juggleBall.visible = false;
      this.bounceRing.visible = false;
      if (this.paddleMount) this.paddleMount.visible = false;
      this.state = "hidden";
      return;
    }

    // Gestión de temporizadores de estado
    if (this.confirmTimer > 0) {
      this.confirmTimer = Math.max(0, this.confirmTimer - dt);
      if (this.confirmTimer === 0) {
        this.state = this.activeTargetWorld
          ? this.activeArm === "left"
            ? "pointLeft"
            : "pointRight"
          : "returnToIdle";
      }
    }
    if (this.transitionTimer > 0) {
      this.transitionTimer = Math.max(0, this.transitionTimer - dt);
      if (this.transitionTimer === 0 && !this.activeTargetWorld) {
        this.state = "juggle";
      }
    }

    // Ciclo expresivo de idle cuando no hay panel enfocado ni anuncio activo
    const inIdle = !isAnnouncing && !this.activeTargetWorld && this.confirmTimer <= 0;
    if (inIdle) {
      this.routineTime += dt;
      if (this.idleRoutine === "juggle" && this.routineTime >= 7.6) {
        this.idleRoutine = "flourish_drive";
        this.routineTime = 0;
      } else if (this.idleRoutine === "flourish_drive" && this.routineTime >= 3.2) {
        this.idleRoutine = "flourish_ready";
        this.routineTime = 0;
      } else if (this.idleRoutine === "flourish_ready" && this.routineTime >= 3.4) {
        this.idleRoutine = "juggle";
        this.routineTime = 0;
        this.bouncePhase = 0;
      }
    }

    // Avanzar ciclo de botecitos de la pelota (periodo ~0.46 s)
    const isJuggling = inIdle && this.idleRoutine === "juggle" && this.paddleMount !== null;
    if (isJuggling) {
      const prevPhase = this.bouncePhase;
      this.bouncePhase = (this.bouncePhase + dt / 0.46) % 1;
      if (this.bouncePhase < prevPhase) {
        this.bouncePulse = 1;
      }
    }
    this.bouncePulse = Math.max(0, this.bouncePulse - dt * 4.2);

    // 1. Respiración y balanceo atlético en root
    const breath = Math.sin(this.clockTime * 1.85);
    const sway = Math.sin(this.clockTime * 0.95);
    let driveTorsoYaw = 0;
    if (inIdle && this.idleRoutine === "flourish_drive") {
      const u = Math.min(1, this.routineTime / 3.2);
      // Preparación atrás (-0.28 rad) y aceleración de derecha (+0.32 rad)
      driveTorsoYaw = Math.sin(u * Math.PI * 2) * 0.28;
    }

    this.root.position.y = breath * 0.008;
    this.root.rotation.y = sway * 0.024 + driveTorsoYaw * 0.25;
    this.root.updateMatrixWorld(true);
    this.root.getWorldQuaternion(this._qRootW);
    this._qRootInvW.copy(this._qRootW).invert();

    // 2. Prioridad de mirada: (1) Panel activo, (2) Cursor del visitante, (3) Pelota/cámara
    let desiredYaw = sway * 0.06;
    let desiredPitch = breath * 0.025;
    const headBone = this.bones["mixamorig:Head"];

    if (isAnnouncePointing) {
      desiredYaw = 0;
      desiredPitch = -0.03;
    } else if (headBone) {
      headBone.getWorldPosition(this._vHeadLocal);
      this.root.worldToLocal(this._vHeadLocal);

      if (this.activeTargetWorld) {
        this._vTargetLocal.copy(this.activeTargetWorld);
        this.root.worldToLocal(this._vTargetLocal);
        const angles = computeLookAngles(this._vHeadLocal, this._vTargetLocal);
        desiredYaw = angles.yaw;
        desiredPitch = angles.pitch;
      } else {
        const cursorFresh =
          this.cursorTargetWorld !== null && this.clockTime - this.lastCursorTime < 3.2;

        if (cursorFresh && this.cursorTargetWorld) {
          this._vTargetLocal.copy(this.cursorTargetWorld);
          this.root.worldToLocal(this._vTargetLocal);

          // Durante botecitos, ojeada natural ocasional hacia la pelota
          if (isJuggling && this.juggleBall.visible && Math.sin(this.clockTime * 0.75) > 0.62) {
            this._vTargetLocal.lerp(this.juggleBall.position, 0.45);
          }
          const angles = computeLookAngles(this._vHeadLocal, this._vTargetLocal);
          desiredYaw = angles.yaw;
          desiredPitch = angles.pitch;
        } else if (isJuggling && this.juggleBall.visible) {
          this._vBallLocal.copy(this.juggleBall.position);
          const angles = computeLookAngles(this._vHeadLocal, this._vBallLocal);
          desiredYaw = angles.yaw * 0.85;
          desiredPitch = angles.pitch * 0.85;
        }
      }
    }

    if (this.confirmTimer > 0) {
      const p = 1 - this.confirmTimer / 0.36;
      desiredPitch += Math.sin(p * Math.PI) * 0.16;
    }

    const alphaLook = 1 - Math.exp(-dt / 0.085);
    this.currentYaw = THREE.MathUtils.lerp(this.currentYaw, desiredYaw, alphaLook);
    this.currentPitch = THREE.MathUtils.lerp(this.currentPitch, desiredPitch, alphaLook);

    // 3. Columna (30/35/35%) y cuello/cabeza (25/75%)
    const spineYawTotal = this.currentYaw + driveTorsoYaw;
    this.applyRootEulerToBone("mixamorig:Spine", this.currentPitch * 0.14 + breath * 0.014, spineYawTotal * 0.22);
    this.applyRootEulerToBone("mixamorig:Spine1", this.currentPitch * 0.16 + breath * 0.016, spineYawTotal * 0.28);
    this.applyRootEulerToBone("mixamorig:Spine2", this.currentPitch * 0.16, spineYawTotal * 0.30);
    this.applyRootEulerToBone("mixamorig:Neck", this.currentPitch * 0.25, this.currentYaw * 0.25);
    this.applyRootEulerToBone("mixamorig:Head", this.currentPitch * 0.75, this.currentYaw * 0.75);

    // 4. Pesos suaves de señalamiento de brazos
    const wantLeft = !isAnnouncing && Boolean(this.activeTargetWorld && this.activeArm === "left");
    const wantRight = !isAnnouncing && Boolean(this.activeTargetWorld && this.activeArm === "right");
    const alphaArm = 1 - Math.exp(-dt / 0.11);
    this.pointWeightLeft = THREE.MathUtils.lerp(this.pointWeightLeft, wantLeft ? 1 : 0, alphaArm);
    this.pointWeightRight = THREE.MathUtils.lerp(this.pointWeightRight, wantRight ? 1 : 0, alphaArm);

    if (isAnnouncing) {
      this.state =
        this.announcementPhase === "pointing"
          ? "announcePoint"
          : this.announcementPhase === "disintegrating"
            ? "disintegrating"
            : "rematerializing";
    } else if (inIdle && this.pointWeightLeft < 0.04 && this.pointWeightRight < 0.04) {
      this.state = isJuggling ? "juggle" : "flourish";
    }

    // Retracción holográfica suave de la pala cuando señala un panel o anuncia hacia cámara
    const wantPaddleVisible = !wantRight && !isAnnouncing;
    this.paddleScaleFactor = THREE.MathUtils.lerp(
      this.paddleScaleFactor,
      wantPaddleVisible ? 1 : 0,
      1 - Math.exp(-dt / 0.075)
    );
    if (this.paddleMount) {
      const s = this.paddleBaseScale * Math.max(0.0001, this.paddleScaleFactor);
      this.paddleMount.scale.setScalar(s);
      this.paddleMount.visible =
        this.paddleScaleFactor > 0.03 && this.disintegrateUniform.value < 0.08;
    }

    // 5. Resolver IK para ambos brazos (botecitos / poses idle / señalamiento / anuncio a cámara)
    if (this.rightArm) {
      this.updateRightArm(this.rightArm, this.pointWeightRight, breath, inIdle, isJuggling);
    }
    if (this.leftArm) {
      this.updateLeftArm(this.leftArm, this.pointWeightLeft, -breath, inIdle);
    }

    // 6. Actualizar posición real de la pelota botando sobre la cara de la pala
    this.updateJuggleBall(
      dt,
      !isAnnouncing && isJuggling && this.pointWeightRight < 0.08 && this.pointWeightLeft < 0.08
    );

    // 7. Punta de mano señaladora para el haz holográfico
    const pointingChain =
      this.announceArmWeight > 0.25
        ? this.rightArm
        : this.pointWeightLeft >= this.pointWeightRight
          ? this.leftArm
          : this.rightArm;
    if (pointingChain) {
      (pointingChain.index3 ?? pointingChain.hand).getWorldPosition(this._vHandTipW);
    }
  }

  private updateRightArm(
    chain: ArmChain,
    pointWeight: number,
    breath: number,
    inIdle: boolean,
    isJuggling: boolean
  ): void {
    const restShoulder = this.restQuats[chain.shoulder.name];
    const restArm = this.restQuats[chain.arm.name];
    const restFore = this.restQuats[chain.foreArm.name];
    const restHand = this.restQuats[chain.hand.name];
    if (!restShoulder || !restArm || !restFore || !restHand) return;

    // Clavícula
    const clavElev = pointWeight * 0.14 + (isJuggling ? 0.04 : 0) + breath * 0.014;
    this._eTmp.set(-clavElev * 0.35, 0, chain.sideSign * clavElev, "YXZ");
    this._qDeltaLocal.setFromEuler(this._eTmp);
    this._qDeltaW.copy(this._qRootW).multiply(this._qDeltaLocal).multiply(this._qRootInvW);
    applyWorldDeltaFromRest(chain.shoulder, restShoulder, this._qDeltaW);
    chain.shoulder.updateMatrixWorld(true);

    chain.arm.quaternion.copy(restArm);
    chain.foreArm.quaternion.copy(restFore);
    chain.hand.quaternion.copy(restHand);
    chain.arm.updateMatrixWorld(true);
    chain.arm.getWorldPosition(this._vShoulderW);

    // Objetivo de mano derecha según coreografía idle
    let idleX = -0.26;
    let idleY = 1.03 + breath * 0.012;
    let idleZ = 0.28;

    if (inIdle) {
      if (this.idleRoutine === "juggle") {
        // Golpecito ascendente sincronizado justo en el instante del bote (bouncePhase ~ 0)
        const tapImpulse = Math.exp(-Math.pow(this.bouncePhase / 0.14, 2)) * 0.045;
        const microX = Math.sin(this.clockTime * 1.4) * 0.032;
        const microZ = Math.cos(this.clockTime * 1.1) * 0.022;
        idleX = -0.18 + microX;
        idleY = 1.12 + tapImpulse;
        idleZ = 0.39 + microZ;
      } else if (this.idleRoutine === "flourish_drive") {
        // Sombra de golpe de derecha fluido y enérgico
        const u = Math.min(1, this.routineTime / 3.2);
        const swing = Math.sin(u * Math.PI * 2);
        idleX = -0.28 + swing * 0.24;
        idleY = 1.14 + Math.max(0, swing) * 0.18;
        idleZ = 0.34 + Math.cos(u * Math.PI * 2) * 0.12;
      } else {
        // Pose confiada de guardia / exhibición de raqueta
        const wave = Math.sin(this.routineTime * 2.4);
        idleX = -0.12 + wave * 0.04;
        idleY = 1.24 + Math.abs(wave) * 0.03;
        idleZ = 0.36;
      }
    }

    this._vTargetArmW.set(idleX, idleY, idleZ);
    this.root.localToWorld(this._vTargetArmW);

    if (this.announceArmWeight > 0.01) {
      // Brazo derecho extendido frontalmente hacia el espectador/cámara para anunciar el holograma
      this._vAnnounceTargetW.set(-0.04, 1.27, 1.85);
      this.root.localToWorld(this._vAnnounceTargetW);
      this._vDir.subVectors(this._vAnnounceTargetW, this._vShoulderW);
      const reach = (chain.lenA + chain.lenB) * 0.9;
      if (this._vDir.lengthSq() > 1e-6) {
        this._vDir.normalize();
      } else {
        this._vDir.set(0, 0.1, 1).normalize();
      }
      this._vJointPos.set(
        this._vShoulderW.x + this._vDir.x * reach,
        this._vShoulderW.y + this._vDir.y * reach,
        this._vShoulderW.z + this._vDir.z * reach
      );
      this._vTargetArmW.lerp(this._vJointPos, this.announceArmWeight);
    } else if (pointWeight > 0.01 && this.activeTargetWorld) {
      this._vDir.subVectors(this.activeTargetWorld, this._vShoulderW);
      const reach = (chain.lenA + chain.lenB) * 0.84;
      if (this._vDir.lengthSq() > 1e-6) {
        this._vDir.normalize();
      } else {
        this._vDir.set(-0.5, 0.2, 0.8).normalize();
      }
      const confirmBoost =
        this.confirmTimer > 0
          ? Math.sin((1 - this.confirmTimer / 0.36) * Math.PI) * 0.06
          : 0;
      this._vJointPos.set(
        this._vShoulderW.x + this._vDir.x * (reach + confirmBoost),
        this._vShoulderW.y + this._vDir.y * (reach + confirmBoost),
        this._vShoulderW.z + this._vDir.z * (reach + confirmBoost)
      );
      this._vTargetArmW.lerp(this._vJointPos, pointWeight);
    }

    this._vPoleW
      .set(chain.sideSign * 0.48, -0.82, -0.35)
      .applyQuaternion(this._qRootW)
      .normalize();

    solveTwoBoneWorld(
      this._vShoulderW,
      this._vTargetArmW,
      this._vPoleW,
      chain.lenA,
      chain.lenB,
      this._vElbowW,
      this._vWristW
    );

    this.aimBoneFromRest(chain.arm, chain.foreArm, this._vElbowW, 1);
    this.aimBoneFromRest(chain.foreArm, chain.hand, this._vWristW, 1);

    // Orientar la mano para que la cara de la pala mire exactamente hacia arriba (+Y) al dar botecitos
    if (this.paddleMount && isJuggling && pointWeight < 0.15) {
      this.paddleMount.updateMatrixWorld(true);
      this.paddleMount.getWorldQuaternion(this._qMountW);
      this._vNormalW.copy(this.paddleBladeNormalLocal).applyQuaternion(this._qMountW).normalize();
      // Elegir la cara de la goma más cercana a +Y para evitar giros bruscos de muñeca
      if (this._vNormalW.y < 0) {
        this._vNormalW.negate();
      }
      this._qHandAlignW.setFromUnitVectors(this._vNormalW, UP_Y);

      if (chain.hand.parent) {
        chain.hand.parent.getWorldQuaternion(this._qParentW);
        chain.hand.getWorldQuaternion(this._qHandCurW);
        this._qHandTargetW.multiplyQuaternions(this._qHandAlignW, this._qHandCurW);
        this._qParentInvW.copy(this._qParentW).invert();
        this._qDesiredLocal.multiplyQuaternions(this._qParentInvW, this._qHandTargetW);
        chain.hand.quaternion.slerp(this._qDesiredLocal, 1 - pointWeight);
        chain.hand.updateMatrixWorld(true);
      }
    } else if (inIdle && this.idleRoutine === "flourish_ready" && pointWeight < 0.15) {
      // Giro sutil de muñeca inspeccionando/exhibiendo la raqueta
      const twist = Math.sin(this.routineTime * 3.1) * 0.42;
      this._eTmp.set(0.15, twist, 0, "YXZ");
      this._qDeltaLocal.setFromEuler(this._eTmp);
      this._qDeltaW.copy(this._qRootW).multiply(this._qDeltaLocal).multiply(this._qRootInvW);
      applyWorldDeltaFromRest(chain.hand, restHand, this._qDeltaW);
      chain.hand.updateMatrixWorld(true);
    }

    // Dedos: agarre shakehand cuando lleva la pala; índice extendido al señalar panel o cámara
    const effectivePoint = Math.max(pointWeight, this.announceArmWeight);
    const curlOther =
      effectivePoint > 0.2 ? THREE.MathUtils.lerp(0.85, 1.08, effectivePoint) : 0.92;
    for (const fBone of chain.curlFingers) {
      const fRest = this.restQuats[fBone.name];
      if (!fRest) continue;
      this._eTmp.set(curlOther, 0, 0, "XYZ");
      this._qFingerDelta.setFromEuler(this._eTmp);
      fBone.quaternion.copy(fRest).multiply(this._qFingerDelta);
    }
    const indexCurl =
      effectivePoint > 0.2 ? THREE.MathUtils.lerp(0.18, 0.01, effectivePoint) : 0.22;
    for (const idxBone of [chain.index1, chain.index2, chain.index3]) {
      if (!idxBone) continue;
      const iRest = this.restQuats[idxBone.name];
      if (!iRest) continue;
      this._eTmp.set(indexCurl, 0, 0, "XYZ");
      this._qFingerDelta.setFromEuler(this._eTmp);
      idxBone.quaternion.copy(iRest).multiply(this._qFingerDelta);
    }
  }

  private updateLeftArm(
    chain: ArmChain,
    pointWeight: number,
    breathSign: number,
    inIdle: boolean
  ): void {
    const restShoulder = this.restQuats[chain.shoulder.name];
    const restArm = this.restQuats[chain.arm.name];
    const restFore = this.restQuats[chain.foreArm.name];
    const restHand = this.restQuats[chain.hand.name];
    if (!restShoulder || !restArm || !restFore || !restHand) return;

    const clavElev = pointWeight * 0.14 + breathSign * 0.014;
    this._eTmp.set(-clavElev * 0.35, 0, chain.sideSign * clavElev, "YXZ");
    this._qDeltaLocal.setFromEuler(this._eTmp);
    this._qDeltaW.copy(this._qRootW).multiply(this._qDeltaLocal).multiply(this._qRootInvW);
    applyWorldDeltaFromRest(chain.shoulder, restShoulder, this._qDeltaW);
    chain.shoulder.updateMatrixWorld(true);

    chain.arm.quaternion.copy(restArm);
    chain.foreArm.quaternion.copy(restFore);
    chain.hand.quaternion.copy(restHand);
    chain.arm.updateMatrixWorld(true);
    chain.arm.getWorldPosition(this._vShoulderW);

    // Mano libre en guardia atlética equilibrada (acompaña los flourishes)
    let idleX = 0.27;
    let idleY = 1.05 + breathSign * 0.015;
    let idleZ = 0.28;
    if (inIdle && this.idleRoutine === "flourish_drive") {
      const u = Math.min(1, this.routineTime / 3.2);
      const swing = Math.sin(u * Math.PI * 2);
      idleX = 0.30 - swing * 0.08;
      idleY = 1.08 - swing * 0.05;
      idleZ = 0.30;
    } else if (inIdle && this.idleRoutine === "flourish_ready") {
      idleX = 0.16;
      idleY = 1.15;
      idleZ = 0.34;
    }

    this._vTargetArmW.set(idleX, idleY, idleZ);
    this.root.localToWorld(this._vTargetArmW);

    if (this.announceArmWeight > 0.01) {
      // Brazo derecho extendido frontalmente hacia el espectador/cámara para anunciar el holograma
      this._vAnnounceTargetW.set(-0.04, 1.27, 1.85);
      this.root.localToWorld(this._vAnnounceTargetW);
      this._vDir.subVectors(this._vAnnounceTargetW, this._vShoulderW);
      const reach = (chain.lenA + chain.lenB) * 0.9;
      if (this._vDir.lengthSq() > 1e-6) {
        this._vDir.normalize();
      } else {
        this._vDir.set(0, 0.1, 1).normalize();
      }
      this._vJointPos.set(
        this._vShoulderW.x + this._vDir.x * reach,
        this._vShoulderW.y + this._vDir.y * reach,
        this._vShoulderW.z + this._vDir.z * reach
      );
      this._vTargetArmW.lerp(this._vJointPos, this.announceArmWeight);
    } else if (pointWeight > 0.01 && this.activeTargetWorld) {
      this._vDir.subVectors(this.activeTargetWorld, this._vShoulderW);
      const reach = (chain.lenA + chain.lenB) * 0.84;
      if (this._vDir.lengthSq() > 1e-6) {
        this._vDir.normalize();
      } else {
        this._vDir.set(0.5, 0.2, 0.8).normalize();
      }
      const confirmBoost =
        this.confirmTimer > 0
          ? Math.sin((1 - this.confirmTimer / 0.36) * Math.PI) * 0.06
          : 0;
      this._vJointPos.set(
        this._vShoulderW.x + this._vDir.x * (reach + confirmBoost),
        this._vShoulderW.y + this._vDir.y * (reach + confirmBoost),
        this._vShoulderW.z + this._vDir.z * (reach + confirmBoost)
      );
      this._vTargetArmW.lerp(this._vJointPos, pointWeight);
    }

    this._vPoleW
      .set(chain.sideSign * 0.48, -0.82, -0.35)
      .applyQuaternion(this._qRootW)
      .normalize();

    solveTwoBoneWorld(
      this._vShoulderW,
      this._vTargetArmW,
      this._vPoleW,
      chain.lenA,
      chain.lenB,
      this._vElbowW,
      this._vWristW
    );

    this.aimBoneFromRest(chain.arm, chain.foreArm, this._vElbowW, 1);
    this.aimBoneFromRest(chain.foreArm, chain.hand, this._vWristW, 1);

    const curlOther = THREE.MathUtils.lerp(0.28, 1.05, pointWeight);
    for (const fBone of chain.curlFingers) {
      const fRest = this.restQuats[fBone.name];
      if (!fRest) continue;
      this._eTmp.set(-curlOther, 0, 0, "XYZ");
      this._qFingerDelta.setFromEuler(this._eTmp);
      fBone.quaternion.copy(fRest).multiply(this._qFingerDelta);
    }
    const indexCurl = THREE.MathUtils.lerp(0.24, 0.02, pointWeight);
    for (const idxBone of [chain.index1, chain.index2, chain.index3]) {
      if (!idxBone) continue;
      const iRest = this.restQuats[idxBone.name];
      if (!iRest) continue;
      this._eTmp.set(-indexCurl, 0, 0, "XYZ");
      this._qFingerDelta.setFromEuler(this._eTmp);
      idxBone.quaternion.copy(iRest).multiply(this._qFingerDelta);
    }
  }

  private updateJuggleBall(dt: number, shouldShow: boolean): void {
    const targetWeight = shouldShow && this.paddleFaceAnchor ? 1 : 0;
    this.ballVisibleWeight = THREE.MathUtils.lerp(
      this.ballVisibleWeight,
      targetWeight,
      1 - Math.exp(-dt / 0.08)
    );

    if (this.ballVisibleWeight < 0.03 || !this.paddleFaceAnchor) {
      this.juggleBall.visible = false;
      this.bounceRing.visible = false;
      return;
    }

    this.paddleFaceAnchor.updateMatrixWorld(true);
    this.paddleFaceAnchor.getWorldPosition(this._vFaceW);
    this.root.worldToLocal(this._vFaceW);

    // Parábola realista de botecito: y(u) = 4 * apex * u * (1 - u)
    const u = this.bouncePhase;
    const apex = 0.27;
    const bounceH = 4 * apex * u * (1 - u);

    this.juggleBall.visible = true;
    this.juggleBall.position.set(
      this._vFaceW.x,
      this._vFaceW.y + 0.028 + bounceH,
      this._vFaceW.z
    );
    this.juggleBall.scale.setScalar(this.ballVisibleWeight);

    // Pulso visual en la goma al contacto
    if (this.bouncePulse > 0.02) {
      this.bounceRing.visible = true;
      this.bounceRing.position.set(this._vFaceW.x, this._vFaceW.y + 0.012, this._vFaceW.z);
      const ringScale = 0.7 + (1 - this.bouncePulse) * 1.4;
      this.bounceRing.scale.setScalar(ringScale * this.ballVisibleWeight);
      (this.bounceRing.material as THREE.MeshBasicMaterial).opacity =
        this.bouncePulse * 0.65 * this.ballVisibleWeight;
    } else {
      this.bounceRing.visible = false;
    }
  }

  private applyRootEulerToBone(boneName: string, pitch: number, yaw: number): void {
    const bone = this.bones[boneName];
    const rest = this.restQuats[boneName];
    if (!bone || !rest) return;

    this._eTmp.set(pitch, yaw, 0, "YXZ");
    this._qDeltaLocal.setFromEuler(this._eTmp);
    this._qDeltaW.copy(this._qRootW).multiply(this._qDeltaLocal).multiply(this._qRootInvW);
    applyWorldDeltaFromRest(bone, rest, this._qDeltaW);
    bone.updateMatrixWorld(true);
  }

  private aimBoneFromRest(
    bone: THREE.Bone,
    childBone: THREE.Bone,
    desiredChildPosW: THREE.Vector3,
    blendWeight: number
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

    if (blendWeight >= 0.999) {
      bone.quaternion.copy(this._qDesiredLocal);
    } else {
      this._qBlendFrom.copy(bone.quaternion);
      bone.quaternion.copy(this._qBlendFrom).slerp(this._qDesiredLocal, blendWeight);
    }
    bone.updateMatrixWorld(true);
  }

  public dispose(): void {
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer = null;
    }
    this.juggleBall.geometry.dispose();
    (this.juggleBall.material as THREE.Material).dispose();
    this.bounceRing.geometry.dispose();
    (this.bounceRing.material as THREE.Material).dispose();
    this.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
      }
    });
    for (const mat of this.materials) {
      mat.dispose();
    }
    this.materials.length = 0;
  }
}
