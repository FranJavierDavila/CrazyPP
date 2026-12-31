# Campaign of Clubs v1.2.0 — Client & WebXR Integration Guide

This document defines the exact, non-invasive mount points for integrating:
- `src/campaign/client/campaignClientState.ts` (browser/Quest 3 safe store & reducer)
- `src/campaign/client/campaignPreview.ts` (non-authoritative damage preview)
- `config/campaign/v1.2.0/art_pipeline_manifest.json` (placeholder geometries, damage states, auras, lock reticles)

Neither `hub/` nor `public/` was mutated prematurely so existing production flows stay isolated until `CAMPAIGN_V1_2_ENABLED=true` and final `.glb` assets are ready.

---

## 1. Hub UI Mount Point (`hub/src/components/sections/ClubRoomView.tsx`)

- **Mounted in Phase 12:** `"campaign"` tab (`"Campaña"`) renders `hub/src/components/sections/ClubCampaignPanel.tsx` using the self-contained browser-safe adapter `hub/src/lib/campaign-adapter.ts` (`NEXT_PUBLIC_CAMPAIGN_V1_2_ENABLED` **OFF by default**, shows `"Preview táctico"` until enabled).
- Clicking **"Probar salva 3D en catapulta"** switches the camera to `"estrategia"` and invokes `ClubRoomScene.triggerCatapultSalvoPreview(slotIndex, flightDurationMs)` using a single reusable glowing projectile mesh along the exact parabolic arc (`rigidBodiesAllowed: false`).

### WebXR Bridge (`src/campaign/client/vrCampaignBridge.ts`)
- For Meta Quest 3 VR clients, instantiate `createVrCampaignBridge({ siegeId, clubId, defenderClubId, playerId, send })` to manage:
  - `campaign.siege.subscribe`, `campaign.lock.acquire`, automatic `2500 ms` `campaign.lock.heartbeat`
  - `campaign.catapult.charge`, `campaign.attack.commit` with cached `idempotencyKey` (`retryLastSalvo()`)
  - `resumeAfterSleepWake()` (`campaign.reconnect.resume`) and `updatePrepLayout()` (`campaign.layout.update`)
  - `sampleActiveProjectiles()` for zero-GC Three.js instanced projectile pools.

---

## 2. 3D Strategy Table Mount Point (`hub/src/scene/ClubRoomScene.ts`)

- Attach to the existing `"estrategia"` camera view.
- Load `config/campaign/v1.2.0/art_pipeline_manifest.json`:
  - Render `placeholderGeometry` primitives (`BOX`, `CYLINDER`, `TOWER`, `WALL`, `DOME`, `PYRAMID`) while `assetStatus === "PLACEHOLDER"`.
  - Swap cleanly to GLB meshes once `assetStatus === "READY"` and `existsOnDisk === true`.
  - Keep `physicsPolicy.rigidBodiesAllowed === false` (AABB-only hit testing, no heavy physics engine on the board).
  - Apply `damageStateVisuals` keyed by `building.visualState.toLowerCase()` (`intact`, `damaged`, `critical`, `destroyed`).
  - Render `divisionAuras` with `UNLIT_ADDITIVE` or `RIM_LIGHT` shaders (no dynamic shadow maps on aura rings).
  - Render `lockFeedback` reticle (`ACTIVE`, `RECONNECT_HOLD`, `SALVO_GRACE`) around locked buildings.

---

## 3. Meta Quest 3 WebXR Client

1. Open WebSocket to `/ws` (same gateway used by multiplayer).
2. Send `campaign.siege.subscribe` on entering the Club strategy zone.
3. Dispatch every incoming `campaign.*` message into `store.dispatch(event)`.
4. While holding an `ACTIVE` lock, send `campaign.lock.heartbeat` every **`2500 ms`** (`attackHeartbeatMs`).
5. Compute reticle damage preview strictly via `computeClientAttackPreview(...)` (`authoritative: false`).
6. On firing, send `campaign.attack.commit` with a stable client-generated `idempotencyKey` (reuse the same key on network retry).
7. On headset sleep/wake or transient Wi-Fi drop, send `campaign.reconnect.resume` with `{ lockId, buildingId, executorId }`; treat `campaign.lock.released (EXPIRED)` as authoritative if the `10 s` / `18 s` / `60 s` / `90 s` deadline passed.
