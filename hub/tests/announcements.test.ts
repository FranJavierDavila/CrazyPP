import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  AnnouncementStore,
  isSafeMediaFilename,
  isSafeMediaUrl,
} from "../src/lib/announcement-store";

function createTempStore(): { store: AnnouncementStore; dir: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cpp-hub-ann-"));
  const store = new AnnouncementStore(path.join(dir, "hub-announcements.json"));
  return { store, dir };
}

test("AnnouncementStore: seed inicial, CRUD, prioridad, ventanas temporales y settings", () => {
  const { store, dir } = createTempStore();
  try {
    const initial = store.getPublicFeed();
    assert.equal(initial.settings.enabled, true);
    assert.equal(initial.items.length, 3);
    assert.equal(initial.items[0].priority, 1);

    // Crear anuncio con prioridad 0 (debe salir primero)
    const created = store.create({
      title: "Nuevo Rival IA: Kinetix",
      subtitle: "Efecto lateral extremo",
      body: "Prepárate para enfrentar al nuevo rival del circuito VR.",
      category: "rival",
      badge: "NUEVO RIVAL",
      accentHex: "#fb7185",
      mediaKind: "video",
      mediaUrl: "/api/announcements/media/abcdef123456.mp4",
      durationSec: 15,
      ctaLabel: "Ver Rival",
      ctaAction: "section:discover",
      priority: 1,
      active: true,
    });

    assert.equal(created.durationSec, 15);
    assert.equal(store.getPublicFeed().items.length, 4);

    // Ventana futura no debe aparecer en feed público
    const future = new Date(Date.now() + 3600_000).toISOString();
    store.update(created.id, { startsAt: future });
    assert.equal(
      store.getPublicFeed().items.some((i) => i.id === created.id),
      false
    );

    // Configuración global persistente
    const nextSettings = store.updateSettings({
      initialDelaySec: 8,
      intervalSec: 30,
      defaultDurationSec: 14,
      pauseOnHover: false,
    });
    assert.equal(nextSettings.initialDelaySec, 8);
    assert.equal(nextSettings.intervalSec, 30);
    assert.equal(nextSettings.pauseOnHover, false);

    // Eliminación
    store.delete(created.id);
    assert.equal(store.adminList().items.length, 3);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("Seguridad multimedia: rechazo de URLs XSS y path traversal en nombres de archivo", () => {
  assert.equal(isSafeMediaUrl("/assets/brand/hall_backdrop.jpg"), true);
  assert.equal(isSafeMediaUrl("https://crazypp.kendra.es/video.mp4"), true);
  assert.equal(isSafeMediaUrl("javascript:alert(1)"), false);
  assert.equal(isSafeMediaUrl("data:text/html,<script>"), false);
  assert.equal(isSafeMediaUrl("//evil.example/x.png"), false);

  assert.equal(isSafeMediaFilename("a1b2c3d4e5f6.mp4"), true);
  assert.equal(isSafeMediaFilename("clip_001_demo.webp"), true);
  assert.equal(isSafeMediaFilename("../hub-auth.json"), false);
  assert.equal(isSafeMediaFilename("shell.php"), false);
  assert.equal(isSafeMediaFilename("sub/dir/file.png"), false);
});
