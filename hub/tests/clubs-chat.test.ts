import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ClubError, ClubStore } from "../src/lib/club-store";
import { levelFromXp, xpForLevel } from "../src/lib/player-level";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "crazypp-hub-clubs-"));
const dbPath = path.join(tmpDir, "clubs.json");

after(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe("ClubStore: Privacy, Roles, Invites, VR/Web Chat, Moderation & Presence", () => {
  const founder = { accountId: "acc-owner", handle: "owner1", displayName: "Capitán Fundador", level: 10 };
  const member = { accountId: "acc-mem", handle: "player_vr", displayName: "Jugador VR", level: 6 };
  const outsider = { accountId: "acc-out", handle: "visitante", displayName: "Visitante", level: 2 };

  it("enforces private club isolation, invite limits/revocation, role permissions, and captain promotion", () => {
    const store = new ClubStore(dbPath);
    const club = store.createClub(founder, {
      name: "TopSpin Elite",
      tag: "TSE",
      motto: "Solo spin puro",
      description: "Club competitivo",
      crestIcon: "club4",
      hallTheme: "club_classic",
      visibility: "private",
    });

    assert.equal(club.division, 5);
    assert.equal(club.maxMembers, 10);
    assert.equal(club.crestIcon, "club4");
    assert.equal(club.hallTheme, "club_classic");

    // El creador empieza con rango de Capitán
    const founderDetail = store.getClubDetail(club.slug, founder.accountId);
    assert.equal(founderDetail.viewerRole, "captain");

    // No miembro NO puede ver club privado (403)
    assert.throws(
      () => store.getClubDetail(club.slug, outsider.accountId),
      (err: unknown) => err instanceof ClubError && err.statusCode === 403
    );

    // Invitación con límite de 1 uso
    const inv = store.createInvitation(club.slug, founder.accountId, {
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
      () => store.updateMemberRole(club.slug, member.accountId, founder.accountId, "member"),
      (err: unknown) => err instanceof ClubError && err.statusCode === 403
    );

    // Único capitán no puede abandonar sin ascender a otro
    assert.throws(
      () => store.leaveClub(club.slug, founder.accountId),
      (err: unknown) => err instanceof ClubError && err.statusCode === 400
    );

    // Capitán promueve a miembro a Capitán
    const promoted = store.updateMemberRole(club.slug, founder.accountId, member.accountId, "captain");
    assert.equal(promoted.role, "captain");

    // Un capitán NO puede expulsar ni degradar a otro capitán (403)
    assert.throws(
      () => store.kickMember(club.slug, member.accountId, founder.accountId),
      (err: unknown) => err instanceof ClubError && err.statusCode === 403
    );
    assert.throws(
      () => store.updateMemberRole(club.slug, member.accountId, founder.accountId, "member"),
      (err: unknown) => err instanceof ClubError && err.statusCode === 403
    );

    // Cualquier capitán puede cambiar la insignia, idioma y nivel mínimo
    const updated = store.updateClub(club.slug, member.accountId, {
      crestIcon: "club12",
      language: "es",
      minLevel: 5,
    });
    assert.equal(updated.crestIcon, "club12");
    assert.equal(updated.language, "es");
    assert.equal(updated.minLevel, 5);
  });

  it("supports shared VR + Web chat, muting, deletion, blocking, reporting, and TTL presence", () => {
    const store = new ClubStore(dbPath);
    const club = store.createClub(founder, {
      name: "Sala Abierta",
      tag: "OPEN",
      motto: "Todos bienvenidos",
      description: "",
      crestIcon: "club1",
      hallTheme: "club_classic",
      visibility: "public",
    });

    store.joinClub({ slug: club.slug }, member);

    // Chat compartido: mensaje desde Web y mensaje desde VR
    const mWeb = store.postMessage(club.slug, founder, {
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
    const filtered = store.listMessages(club.slug, founder.accountId, {
      channel: "general",
      blockedHandles: [member.handle],
    });
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].authorHandle, founder.handle);

    // Reportar y eliminar mensaje
    const report = store.reportMessage(club.slug, founder, mVr.id, "Prueba moderación");
    assert.equal(report.status, "open");
    store.deleteMessage(club.slug, founder.accountId, mVr.id);
    const afterDel = store.listMessages(club.slug, founder.accountId, { channel: "general" });
    assert.match(afterDel.find((x) => x.id === mVr.id)!.text, /eliminado/);

    // Silenciar miembro impide enviar nuevos mensajes (403)
    store.muteMember(club.slug, founder.accountId, member.accountId, 15);
    assert.throws(
      () =>
        store.postMessage(club.slug, member, {
          text: "Intento silenciado",
          channel: "general",
          clientSource: "vr",
        }),
      (err: unknown) => err instanceof ClubError && err.statusCode === 403
    );

    // Expulsar miembro de menor rango funciona
    store.kickMember(club.slug, founder.accountId, member.accountId);
    assert.equal(store.getClubDetail(club.slug, founder.accountId).members.length, 1);

    // Presencia real con TTL (45s): activa ahora, caducada a +60s
    const t0 = Date.now();
    store.heartbeatPresence(founder, "vr", club.id, t0);
    assert.equal(store.getActivePresenceForClub(club.slug, t0 + 10000).length, 1);
    assert.equal(store.getActivePresenceForClub(club.slug, t0 + 60000).length, 0);

    // Notificaciones generadas (al silenciar)
    const notifs = store.listNotifications(member.accountId);
    assert.ok(notifs.unreadCount >= 1);
    store.markNotificationsRead(member.accountId);
    assert.equal(store.listNotifications(member.accountId).unreadCount, 0);
  });

  it("enforces minLevel admission rule, 10-member cap, ranking order, and defaults", () => {
    const store = new ClubStore(path.join(tmpDir, "clubs-rules.json"));
    const cHigh = store.createClub(founder, {
      name: "Liga Alta",
      tag: "ALTA",
      language: "es",
      minLevel: 5,
    });
    const cLow = store.createClub(founder, {
      name: "Liga Abierta",
      tag: "OPEN",
    });

    // Defaults públicos, división 5, club_classic, club1
    assert.equal(cLow.visibility, "public");
    assert.equal(cLow.division, 5);
    assert.equal(cLow.hallTheme, "club_classic");
    assert.equal(cLow.crestIcon, "club1");
    assert.equal(cLow.maxMembers, 10);

    // Nivel bajo bloqueado por minLevel
    assert.throws(
      () => store.joinClub({ slug: cHigh.slug }, outsider),
      (err: unknown) => err instanceof ClubError && err.statusCode === 403
    );
    // Nivel suficiente entra sin problema
    const okJoin = store.joinClub({ slug: cHigh.slug }, member);
    assert.equal(okJoin.joined, true);

    // Llenar hasta 10 miembros y verificar rechazo del 11º (409)
    for (let i = 3; i <= 10; i++) {
      store.joinClub(
        { slug: cLow.slug },
        { accountId: `acc-${i}`, handle: `p${i}`, displayName: `P${i}`, level: 10 }
      );
    }
    store.joinClub(
      { slug: cLow.slug },
      { accountId: "acc-11", handle: "p11", displayName: "P11", level: 10 }
    );
    assert.throws(
      () =>
        store.joinClub(
          { slug: cLow.slug },
          { accountId: "acc-12", handle: "p12", displayName: "P12", level: 10 }
        ),
      (err: unknown) => err instanceof ClubError && err.statusCode === 409
    );

    // Ranking ordenado por puntos de temporada y división
    const pointsMap = new Map<string, number>([
      [cHigh.id, 1850],
      [cLow.id, 1100],
    ]);
    const list = store.listClubs(founder.accountId, "", pointsMap);
    assert.equal(list.discoverClubs.length, 2);
    assert.equal(list.discoverClubs[0].id, cHigh.id);
    assert.equal(list.discoverClubs[0].ranking, 1);
    assert.equal(list.discoverClubs[0].seasonPoints, 1850);
    assert.equal(list.discoverClubs[0].maxMembers, 10);
    assert.equal(list.discoverClubs[1].ranking, 2);

    // Verificar curva de XP coincidente con game.html
    assert.equal(xpForLevel(1), 150);
    assert.equal(levelFromXp(0), 1);
    assert.equal(levelFromXp(150), 2);
    assert.ok(xpForLevel(27) > 5000 && xpForLevel(27) < 5400);
  });
});
