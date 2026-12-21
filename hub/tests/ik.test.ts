import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {
  computeLookAngles,
  selectPointingArm,
  solveTwoBoneWorld,
  unprojectScreenToPlaneZ,
} from "../src/scene/ikMath";

describe("Maquina IK math", () => {
  it("selectPointingArm picks right arm for -X (left of screen) and left arm for +X (right of screen)", () => {
    assert.equal(selectPointingArm(-1.5), "right");
    assert.equal(selectPointingArm(-0.01), "right");
    assert.equal(selectPointingArm(0), "left");
    assert.equal(selectPointingArm(1.6), "left");
  });

  it("solveTwoBoneWorld preserves exact bone lengths on reachable target", () => {
    const shoulder = new THREE.Vector3(0, 1.4, 0);
    const target = new THREE.Vector3(0.32, 1.35, 0.28);
    const pole = new THREE.Vector3(0.4, -0.8, -0.3).normalize();
    const lenA = 0.28;
    const lenB = 0.26;
    const elbow = new THREE.Vector3();
    const wrist = new THREE.Vector3();

    solveTwoBoneWorld(shoulder, target, pole, lenA, lenB, elbow, wrist);

    assert.ok(Math.abs(shoulder.distanceTo(elbow) - lenA) < 1e-4);
    assert.ok(Math.abs(elbow.distanceTo(wrist) - lenB) < 1e-4);
    assert.ok(wrist.distanceTo(target) < 1e-4);
  });

  it("solveTwoBoneWorld clamps out-of-reach targets to 97.5% max reach", () => {
    const shoulder = new THREE.Vector3(0, 1.4, 0);
    const target = new THREE.Vector3(3.0, 1.4, 0);
    const pole = new THREE.Vector3(0, -1, 0);
    const lenA = 0.30;
    const lenB = 0.25;
    const elbow = new THREE.Vector3();
    const wrist = new THREE.Vector3();

    solveTwoBoneWorld(shoulder, target, pole, lenA, lenB, elbow, wrist);

    const maxReach = (lenA + lenB) * 0.975;
    assert.ok(Math.abs(shoulder.distanceTo(wrist) - maxReach) < 1e-4);
    assert.ok(Math.abs(shoulder.distanceTo(elbow) - lenA) < 1e-4);
    assert.ok(Math.abs(elbow.distanceTo(wrist) - lenB) < 1e-4);
  });

  it("computeLookAngles enforces strict anatomical clamps (anti-Exorcist)", () => {
    const head = new THREE.Vector3(0, 1.6, 0);
    const extremeRight = new THREE.Vector3(10, 5, -5);
    const angles = computeLookAngles(head, extremeRight);

    assert.ok(angles.yaw <= 0.55 + 1e-6 && angles.yaw >= -0.55 - 1e-6);
    assert.ok(angles.pitch <= 0.25 + 1e-6 && angles.pitch >= -0.28 - 1e-6);
  });

  it("unprojectScreenToPlaneZ round-trips exactly across 16:9, 4:3, and 21:9 viewports", () => {
    const aspects = [16 / 9, 4 / 3, 21 / 9, 1.05];
    const samples: Array<[number, number]> = [
      [0.24, 0.30],
      [0.21, 0.52],
      [0.76, 0.72],
    ];

    for (const aspect of aspects) {
      const cam = new THREE.PerspectiveCamera(36, aspect, 0.1, 40);
      cam.position.set(0.08, 1.26, 3.48);
      cam.lookAt(0, 1.15, 0);
      cam.updateMatrixWorld(true);
      cam.updateProjectionMatrix();

      for (const [nx, ny] of samples) {
        const worldPt = new THREE.Vector3();
        const ok = unprojectScreenToPlaneZ(nx, ny, cam, 0.36, worldPt);
        assert.equal(ok, true);
        assert.ok(Math.abs(worldPt.z - 0.36) < 1e-5);

        const proj = worldPt.clone().project(cam);
        const backNx = proj.x * 0.5 + 0.5;
        const backNy = -proj.y * 0.5 + 0.5;
        assert.ok(Math.abs(backNx - nx) < 1e-4, `nx drift on aspect ${aspect}`);
        assert.ok(Math.abs(backNy - ny) < 1e-4, `ny drift on aspect ${aspect}`);
      }
    }
  });
});
