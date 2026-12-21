import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { AuthError, AuthStore } from "../src/lib/auth-store";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "crazypp-hub-auth-"));
const dbPath = path.join(tmpDir, "auth.json");

after(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe("AuthStore, QR Linking & Multi-Profile Headset Isolation", () => {
  it("registers with scrypt hash (no plaintext), logs in, recovers password, and enforces privacy", () => {
    const store = new AuthStore(dbPath);
    const reg = store.register({
      email: "Player1@CrazyPP.es",
      password: "PasswordSegura123!",
      handle: "player_one",
      displayName: "Jugador Uno",
      consentAccepted: true,
    });

    assert.equal(reg.account.email, "player1@crazypp.es");
    assert.notEqual(reg.account.passwordHash, "PasswordSegura123!");
    assert.equal(reg.profile.avatarId, "none"); // Sin avatar humano predeterminado

    const ctx = store.getSessionContext(reg.sessionToken);
    assert.ok(ctx);
    assert.equal(ctx.profile.handle, "player_one");

    // Contraseña incorrecta debe fallar con 401
    assert.throws(
      () => store.login({ email: "player1@crazypp.es", password: "wrong" }),
      (err: unknown) => err instanceof AuthError && err.statusCode === 401
    );

    // Recuperación single-use revoca sesiones anteriores
    const rec = store.requestPasswordRecovery("player1@crazypp.es");
    assert.ok(rec.resetToken);
    store.resetPassword(rec.resetToken!, "NuevaClaveSegura456!");

    // Reutilizar token de recuperación debe fallar
    assert.throws(() => store.resetPassword(rec.resetToken!, "OtraClave789!"));

    // Sesión antigua revocada tras reset
    assert.equal(store.getSessionContext(reg.sessionToken), null);

    // Nuevo login funciona
    const relogin = store.login({
      email: "player1@crazypp.es",
      password: "NuevaClaveSegura456!",
    });
    assert.ok(relogin.sessionToken);

    // Privacidad: ocultar perfil público
    store.updateProfile(reg.account.id, { privacy: { profilePublic: false } });
    const pub = store.getPublicProfile("player_one");
    assert.ok(pub);
    assert.equal(pub.isPrivate, true);
    assert.equal(pub.stats, undefined);
  });

  it("links two different local profiles (pp1 & pp2) from the SAME Quest headset to two different global accounts via single-use QR", () => {
    const store = new AuthStore(dbPath);
    const accA = store.register({
      email: "hermanoA@crazypp.es",
      password: "PasswordSegura123!",
      handle: "hermano_a",
      displayName: "Hermano A",
      consentAccepted: true,
    });
    const accB = store.register({
      email: "hermanoB@crazypp.es",
      password: "PasswordSegura123!",
      handle: "hermano_b",
      displayName: "Hermano B",
      consentAccepted: true,
    });

    const sharedQuestFp = "dev-quest3-shared-001";

    // Perfil pp1 del casco compartido -> Cuenta A
    const qr1 = store.createQrChallenge({
      deviceFingerprint: sharedQuestFp,
      deviceKind: "quest3",
      deviceLabel: "Meta Quest 3 Salón",
      localSlotId: "pp1",
      legacyPid: "aabbccdd11223344",
      displayName: "Local A",
      snapshotSummary: {
        monedas: 250,
        xp: 600,
        elo: 1120,
        won: 8,
        lost: 2,
        bestStreak: 4,
        compras: ["mesa:oro"],
      },
    });

    const preview1 = store.inspectQrCode(qr1.code);
    assert.equal(preview1.localSlotId, "pp1");
    assert.equal(preview1.snapshotSummary.monedas, 250);

    const confirmed1 = store.confirmQrLink(accA.account.id, qr1.code);
    assert.equal(confirmed1.reconcile.merged.coinsBalance, 250);
    assert.ok(confirmed1.reconcile.merged.compras.includes("mesa:oro"));

    // Reutilizar el mismo código QR debe ser rechazado (409)
    assert.throws(
      () => store.confirmQrLink(accB.account.id, qr1.code),
      (err: unknown) => err instanceof AuthError && err.statusCode === 409
    );

    // Visor obtiene deviceSyncToken una sola vez
    const stFirst = store.getQrChallengeStatus(qr1.challengeId);
    assert.equal(stFirst.status, "confirmed");
    assert.ok(stFirst.deviceSyncToken);
    const stSecond = store.getQrChallengeStatus(qr1.challengeId);
    assert.equal(stSecond.deviceSyncToken, undefined);

    // Perfil pp2 del MISMO casco -> Cuenta B (debe permitirse sin colisión)
    const qr2 = store.createQrChallenge({
      deviceFingerprint: sharedQuestFp,
      deviceKind: "quest3",
      deviceLabel: "Meta Quest 3 Salón",
      localSlotId: "pp2",
      legacyPid: "9988776655443322",
      displayName: "Local B",
      snapshotSummary: { monedas: 120, xp: 200, elo: 1030, won: 3, lost: 1 },
    });
    const confirmed2 = store.confirmQrLink(accB.account.id, qr2.code);
    assert.equal(confirmed2.reconcile.merged.coinsBalance, 120);

    // Intentar vincular pp1 (ya de A) a cuenta B sin desvincular debe rechazarse (409)
    const qrHijack = store.createQrChallenge({
      deviceFingerprint: sharedQuestFp,
      deviceKind: "quest3",
      deviceLabel: "Meta Quest 3 Salón",
      localSlotId: "pp1",
      legacyPid: "aabbccdd11223344",
      displayName: "Local A",
      snapshotSummary: { monedas: 250, xp: 600, elo: 1120, won: 8, lost: 2 },
    });
    assert.throws(
      () => store.confirmQrLink(accB.account.id, qrHijack.code),
      (err: unknown) => err instanceof AuthError && err.statusCode === 409
    );

    // Desvincular pp1 de A funciona y revoca el token de sync
    store.unlinkProfile(accA.account.id, confirmed1.link.id);
    assert.equal(store.resolveAccountFromSyncToken(stFirst.deviceSyncToken!), null);
  });
});
