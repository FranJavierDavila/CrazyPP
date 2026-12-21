import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  BetaStore,
  DuplicateEmailError,
  isAdminAuthorized,
} from "../src/lib/beta-store";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "crazypp-hub-beta-"));
const tmpFile = path.join(tmpDir, "beta.json");

after(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe("BetaStore & Admin Auth", () => {
  it("creates, deduplicates, updates status, and exports CSV", () => {
    const store = new BetaStore(tmpFile);
    const created = store.create({
      email: "Tester@Example.com",
      alias: "SpinKing",
      hasVrHeadset: true,
      deviceModel: "Meta Quest 3",
      interest: "play_vr",
      consentAccepted: true,
    });

    assert.equal(created.email, "tester@example.com");
    assert.equal(created.status, "pending");

    assert.throws(
      () =>
        store.create({
          email: "tester@example.com",
          hasVrHeadset: false,
          interest: "web_community",
          consentAccepted: true,
        }),
      DuplicateEmailError
    );

    const updated = store.update({
      id: created.id,
      status: "invited",
      notes: "Oleada 1",
    });
    assert.equal(updated.status, "invited");
    assert.equal(updated.notes, "Oleada 1");

    const summary = store.summary();
    assert.equal(summary.total, 1);
    assert.equal(summary.invited, 1);

    const csv = store.toCsv();
    assert.match(csv, /tester@example\.com/);
    assert.match(csv, /Oleada 1/);
  });

  it("rejects unauthorized admin requests and accepts valid Bearer token", () => {
    const prev = process.env.HUB_ADMIN_TOKEN;
    process.env.HUB_ADMIN_TOKEN = "super-secret-test-token";
    try {
      const noAuthReq = new Request("http://localhost:3001/api/admin/beta");
      assert.equal(isAdminAuthorized(noAuthReq), false);

      const wrongAuthReq = new Request("http://localhost:3001/api/admin/beta", {
        headers: { Authorization: "Bearer wrong-token" },
      });
      assert.equal(isAdminAuthorized(wrongAuthReq), false);

      const okReq = new Request("http://localhost:3001/api/admin/beta", {
        headers: { Authorization: "Bearer super-secret-test-token" },
      });
      assert.equal(isAdminAuthorized(okReq), true);
    } finally {
      if (prev === undefined) delete process.env.HUB_ADMIN_TOKEN;
      else process.env.HUB_ADMIN_TOKEN = prev;
    }
  });
});
