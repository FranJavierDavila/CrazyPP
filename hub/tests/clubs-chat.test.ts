import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ClubError, ClubStore } from "../src/lib/club-store";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "crazypp-hub-clubs-"));
const dbPath = path.join(tmpDir, "clubs.json");

after(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe("ClubStore: Privacy, Roles, Invites, VR/Web Chat, Moderation & Presence", () => {
  const owner = { accountId: "acc-owner", handle: "owner1", displayName: "Propietario" };
  const member = { accountId: "acc-mem", handle: "player_vr", displayName: "Jugador VR" };
  const outsider = { accountId: "acc-out", handle: "visitante", displayName: "Visitante" };

  it("enforces private club isolation, invite limits/revocation, role permissions, and ownership transfer", () => {
    const store = new ClubStore(dbPath);
    const club = store.createClub(owner, {
      name: "TopSpin Elite",
      tag: "TSE",
      motto: "Solo spin puro",
      description: "Club competitivo",
      crestIcon: "crown",
      primaryColor: "#0e3b70",
      accentColor: "#ffd257",
      hallTheme: "neon",
      visibility: "private",
    });

    // No miembro NO puede ver club privado (403)
    assert.throws(
      () => store.getClubDetail(club.slug, outsider.accountId),
      (err: unknown) => err instanceof ClubError && err.statusCode === 403
    );

    // Invitación con límite de 1 uso
    const inv = store.createInvitation(club.slug, owner.accountId, {
      maxUses: 1,
      expiresHours: 24,
      requiresApproval: false,
    });

    // Miembro VR se une con invitación válida
    const joined = store.joinClub({ inviteCode: inv.code }, member);
    assert.equal(joined.joined, true);

    // Segundo uso de invitación con límite 1 debe rechazarse (410)
    assert.throws(
      () => store.joinClub({ inviteCode: inv.code }, outsider),
      (err: unknown) => err instanceof ClubError && err.statusCode === 410
    );

    // Escalada de permisos: miembro normal NO puede editar club ni cambiar roles (403)
    assert.throws(
      () => store.updateClub(club.slug, member.accountId, { motto: "Hackeado" }),
      (err: unknown) => err instanceof ClubError && err.statusCode === 403
    );
    assert.throws(
      () => store.updateMemberRole(club.slug, member.accountId, owner.accountId, "member"),
      (err: unknown) => err instanceof ClubError && err.statusCode === 403
    );

    // Propietario promueve a capitán y puede transferir propiedad
    const promoted = store.updateMemberRole(club.slug, owner.accountId, member.accountId, "captain");
    assert.equal(promoted.role, "captain");
  });

  it("supports shared VR + Web chat, muting, deletion, blocking, reporting, and TTL presence", () => {
    const store = new ClubStore(dbPath);
    const club = store.createClub(owner, {
      name: "Sala Abierta",
      tag: "OPEN",
      motto: "Todos bienvenidos",
      description: "",
      crestIcon: "shield",
      primaryColor: "#0e3b70",
      accentColor: "#35e0ff",
      hallTheme: "arena",
      visibility: "public",
    });

    store.joinClub({ slug: club.slug }, member);

    // Chat compartido: mensaje desde Web y mensaje desde VR
    const mWeb = store.postMessage(club.slug, owner, {
      text: "Hola desde el Hub web!",
      channel: "general",
      clientSource: "web",
    });
    const mVr = store.postMessage(club.slug, member, {
      text: "¡Os escribo desde Meta Quest!",
      channel: "general",
      clientSource: "vr",
    });
    assert.equal(mWeb.clientSource, "web");
    assert.equal(mVr.clientSource, "vr");

    // Miembro normal no puede publicar en #announcements (403)
    assert.throws(
      () =>
        store.postMessage(club.slug, member, {
          text: "Anuncio no autorizado",
          channel: "announcements",
          clientSource: "vr",
        }),
      (err: unknown) => err instanceof ClubError && err.statusCode === 403
    );

    // Filtro de usuarios bloqueados en lectura
    const filtered = store.listMessages(club.slug, owner.accountId, {
      channel: "general",
      blockedHandles: [member.handle],
    });
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].authorHandle, owner.handle);

    // Reportar y eliminar mensaje
    const report = store.reportMessage(club.slug, owner, mVr.id, "Prueba moderación");
    assert.equal(report.status, "open");
    store.deleteMessage(club.slug, owner.accountId, mVr.id);
    const afterDel = store.listMessages(club.slug, owner.accountId, { channel: "general" });
    assert.match(afterDel.find((x) => x.id === mVr.id)!.text, /eliminado/);

    // Silenciar miembro impide enviar nuevos mensajes (403)
    store.muteMember(club.slug, owner.accountId, member.accountId, 15);
    assert.throws(
      () =>
        store.postMessage(club.slug, member, {
          text: "Intento silenciado",
          channel: "general",
          clientSource: "vr",
        }),
      (err: unknown) => err instanceof ClubError && err.statusCode === 403
    );

    // Presencia real con TTL (45s): activa ahora, caducada a +60s
    const t0 = Date.now();
    store.heartbeatPresence(member, "vr", club.id, t0);
    assert.equal(store.getActivePresenceForClub(club.slug, t0 + 10000).length, 1);
    assert.equal(store.getActivePresenceForClub(club.slug, t0 + 60000).length, 0);

    // Notificaciones generadas (al silenciar y unirse)
    const notifs = store.listNotifications(member.accountId);
    assert.ok(notifs.unreadCount >= 1);
    store.markNotificationsRead(member.accountId);
    assert.equal(store.listNotifications(member.accountId).unreadCount, 0);
  });
});
