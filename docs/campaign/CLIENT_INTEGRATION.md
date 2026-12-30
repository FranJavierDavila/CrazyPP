# Campaign of Clubs v1.2.0 — Client & WebXR Integration Guide

This document defines the exact, non-invasive mount points for integrating:
- `src/campaign/client/campaignClientState.ts` (browser/Quest 3 safe store & reducer)
- `src/campaign/client/campaignPreview.ts` (non-authoritative damage preview)
- `config/campaign/v1.2.0/art_pipeline_manifest.json` (placeholder geometries, damage states, auras, lock reticles)

Neither `hub/` nor `public/` was mutated prematurely so existing production flows stay isolated until `CAMPAIGN_V1_2_ENABLED=true` and final `.glb` assets are ready.

---

## 1. Hub UI Mount Point (`hub/src/components/sections/ClubRoomView.tsx`)

- Existing `sideTab` state (line ~87):
  `"chat" | "members" | "news" | "invites" | "settings"`
- Proposed extension: add `"campaign"` tab (`"Campaña"`) gated by feature flag (`NEXT_PUBLIC_CAMPAIGN_V1_2_ENABLED`).
- Bind `createCampaignClientStore()` via React `useSyncExternalStore(store.subscribe, store.getState, store.getState)`.
- Display:
  - Frozen morale summary (`moraleByClub[clubId]`) and separate HQ structural HP bonus.
  - Remaining siege window (`opensAtUtc` → `closesAtUtc` formatted in `Europe/Madrid`).
  - Active lock badges using `computeLockCountdownMs(lock, Date.now())` (`ACTIVE`, `RECONNECT_HOLD`, `SALVO_GRACE`).
  - Non-authoritative attack preview card from `computeClientAttackPreview(...)`, surfacing warnings (`MITIGATION_CAP_28_PCT`, `MIN_DAMAGE_FLOOR_25_PCT`, `DEFENDER_ENERGY_DISABLED_VS_SUBSTITUTE`).

### TypeScript Import Note (`hub/tsconfig.json`)
`hub/tsconfig.json` uses `"moduleResolution": "bundler"` without `allowImportingTsExtensions` or a path alias to repo root `../src/campaign/`. When mounting in `hub/`, add either a dedicated path alias (e.g. `"@campaign/*": ["../src/campaign/*"]`) or copy the pure browser-safe modules (`sharedTypes.ts`, `computeAttackResolution.ts`, `client/*`) during the Hub build step.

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
