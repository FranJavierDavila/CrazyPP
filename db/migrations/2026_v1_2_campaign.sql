-- ============================================================================
-- CrazyPP · Campaign of Clubs v1.2.0 · SQLite 3 Migration (node:sqlite / Prisma)
-- File: db/migrations/2026_v1_2_campaign.sql
--
-- SAFETY / IDEMPOTENCY:
--   - Compatible with SQLite 3.38+ (built-in node:sqlite DatabaseSync & Prisma SQLite).
--   - Safe to execute multiple times (IF NOT EXISTS on all tables/indexes/triggers).
--   - Business timezone is 'Europe/Madrid' (stored for reference/projection);
--     ALL persisted timestamps and comparisons are strictly UTC ISO-8601 strings
--     ('YYYY-MM-DDTHH:MM:SS.sssZ').
--   - Concurrency model: SQLite BEGIN IMMEDIATE write transactions + partial
--     unique index on live building locks + optimistic version checks on buildings
--     (no SELECT ... FOR UPDATE needed).
--   - Core invariants enforced at DB level:
--       1. Immutable ruleset_snapshot per siege (BEFORE UPDATE trigger aborts).
--       2. Frozen morale snapshot per (siege_id, club_id) at siege open
--          (BEFORE UPDATE and BEFORE DELETE triggers abort).
--       3. Single live lock per building (partial unique index).
--       4. Authoritative attacks for HUMAN, WILDCARD_BOT, SUBSTITUTE_BOT with
--          per-siege idempotency_key.
--       5. Zero pay-to-win rewards (competitive_effect CHECK = 0).
-- ============================================================================

PRAGMA foreign_keys = ON;

BEGIN IMMEDIATE;

-- ----------------------------------------------------------------------------
-- 1. Seasons
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS campaign_seasons (
  season_id           TEXT PRIMARY KEY,
  ruleset_version     TEXT NOT NULL,
  timezone            TEXT NOT NULL DEFAULT 'Europe/Madrid' CHECK (timezone = 'Europe/Madrid'),
  season_weeks        INTEGER NOT NULL CHECK (season_weeks >= 1),
  starts_at_utc       TEXT NOT NULL,
  ends_at_utc         TEXT NOT NULL,
  status              TEXT NOT NULL CHECK (status IN ('SCHEDULED', 'ACTIVE', 'CLOSING', 'CLOSED')),
  created_at_utc      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at_utc      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (ends_at_utc > starts_at_utc)
);

CREATE TRIGGER IF NOT EXISTS trg_campaign_seasons_updated_at
AFTER UPDATE ON campaign_seasons
WHEN NEW.updated_at_utc = OLD.updated_at_utc
BEGIN
  UPDATE campaign_seasons
     SET updated_at_utc = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
   WHERE season_id = NEW.season_id;
END;

-- ----------------------------------------------------------------------------
-- 2. Club Memberships (anti-mercenary weekly scope)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS campaign_club_memberships (
  membership_id             TEXT PRIMARY KEY,
  club_id                   TEXT NOT NULL,
  player_id                 TEXT NOT NULL,
  active                    INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  joined_at_utc             TEXT NOT NULL,
  left_at_utc               TEXT,
  eligible_after_utc        TEXT NOT NULL,
  rejoin_cooldown_until_utc TEXT,
  anti_mercenary_scope      TEXT NOT NULL DEFAULT 'WEEK' CHECK (anti_mercenary_scope IN ('WEEK', 'SEASON')),
  created_at_utc            TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at_utc            TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (left_at_utc IS NULL OR left_at_utc >= joined_at_utc)
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_campaign_active_membership_player
  ON campaign_club_memberships (player_id)
  WHERE active = 1;

CREATE INDEX IF NOT EXISTS ix_campaign_memberships_club_active
  ON campaign_club_memberships (club_id, active);

CREATE TRIGGER IF NOT EXISTS trg_campaign_memberships_updated_at
AFTER UPDATE ON campaign_club_memberships
WHEN NEW.updated_at_utc = OLD.updated_at_utc
BEGIN
  UPDATE campaign_club_memberships
     SET updated_at_utc = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
   WHERE membership_id = NEW.membership_id;
END;

-- ----------------------------------------------------------------------------
-- 3. Sieges (immutable ruleset_snapshot + materialized UTC windows)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS campaign_sieges (
  siege_id              TEXT PRIMARY KEY,
  season_id             TEXT NOT NULL REFERENCES campaign_seasons (season_id) ON DELETE RESTRICT,
  week_number           INTEGER NOT NULL CHECK (week_number >= 1),
  division              INTEGER NOT NULL CHECK (division BETWEEN 1 AND 5),
  attacker_club_id      TEXT NOT NULL,
  defender_club_id      TEXT NOT NULL,
  ruleset_snapshot      TEXT NOT NULL CHECK (json_valid(ruleset_snapshot) AND json_type(ruleset_snapshot) = 'object'),
  freeze_at_utc         TEXT NOT NULL,
  opens_at_utc          TEXT NOT NULL,
  closes_at_utc         TEXT NOT NULL,
  status                TEXT NOT NULL CHECK (status IN ('SCHEDULED', 'FROZEN', 'OPEN', 'RESOLVING', 'CLOSED')),
  attacker_points       INTEGER NOT NULL DEFAULT 0 CHECK (attacker_points >= 0),
  defender_points       INTEGER NOT NULL DEFAULT 0 CHECK (defender_points >= 0),
  winner_club_id        TEXT,
  closed_at_utc         TEXT,
  created_at_utc        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at_utc        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (attacker_club_id <> defender_club_id),
  CHECK (freeze_at_utc <= opens_at_utc AND opens_at_utc < closes_at_utc),
  CHECK (winner_club_id IS NULL OR winner_club_id IN (attacker_club_id, defender_club_id))
);

CREATE INDEX IF NOT EXISTS ix_campaign_sieges_season_week
  ON campaign_sieges (season_id, week_number, division);

CREATE INDEX IF NOT EXISTS ix_campaign_sieges_status_closes
  ON campaign_sieges (status, closes_at_utc);

CREATE TRIGGER IF NOT EXISTS trg_campaign_sieges_immutable_ruleset
BEFORE UPDATE ON campaign_sieges
WHEN NEW.ruleset_snapshot IS NOT OLD.ruleset_snapshot
BEGIN
  SELECT RAISE(ABORT, 'campaign_sieges.ruleset_snapshot is immutable once created');
END;

CREATE TRIGGER IF NOT EXISTS trg_campaign_sieges_updated_at
AFTER UPDATE ON campaign_sieges
WHEN NEW.updated_at_utc = OLD.updated_at_utc
BEGIN
  UPDATE campaign_sieges
     SET updated_at_utc = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
   WHERE siege_id = NEW.siege_id;
END;

-- ----------------------------------------------------------------------------
-- 4. Frozen Morale Snapshots (immutable per siege + club)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS campaign_siege_morale_snapshots (
  siege_id                    TEXT NOT NULL REFERENCES campaign_sieges (siege_id) ON DELETE CASCADE,
  club_id                     TEXT NOT NULL,
  frozen_at_utc               TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  participation_bonus_pct     REAL NOT NULL CHECK (participation_bonus_pct >= 0 AND participation_bonus_pct <= 3.0),
  objectives_bonus_pct        REAL NOT NULL CHECK (objectives_bonus_pct >= 0 AND objectives_bonus_pct <= 4.0),
  challenge_bonus_pct         REAL NOT NULL CHECK (challenge_bonus_pct >= 0 AND challenge_bonus_pct <= 3.0),
  total_bonus_pct             REAL NOT NULL CHECK (total_bonus_pct >= 0 AND total_bonus_pct <= 10.0),
  hq_structural_hp_bonus_pct  REAL NOT NULL DEFAULT 0 CHECK (hq_structural_hp_bonus_pct >= 0 AND hq_structural_hp_bonus_pct <= 5.0),
  challenge_tier              TEXT NOT NULL CHECK (challenge_tier IN ('NONE', 'BRONZE', 'SILVER', 'GOLD', 'MASTER')),
  snapshot_payload            TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(snapshot_payload) AND json_type(snapshot_payload) = 'object'),
  PRIMARY KEY (siege_id, club_id),
  CHECK (total_bonus_pct <= participation_bonus_pct + objectives_bonus_pct + challenge_bonus_pct + 0.001)
);

CREATE TRIGGER IF NOT EXISTS trg_campaign_morale_immutable_upd
BEFORE UPDATE ON campaign_siege_morale_snapshots
BEGIN
  SELECT RAISE(ABORT, 'campaign_siege_morale_snapshots is immutable once frozen');
END;

CREATE TRIGGER IF NOT EXISTS trg_campaign_morale_immutable_del
BEFORE DELETE ON campaign_siege_morale_snapshots
BEGIN
  SELECT RAISE(ABORT, 'campaign_siege_morale_snapshots is immutable once frozen');
END;

-- ----------------------------------------------------------------------------
-- 5. Siege Board Buildings (per-siege instance with optimistic version)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS campaign_siege_buildings (
  building_id         TEXT PRIMARY KEY,
  siege_id            TEXT NOT NULL REFERENCES campaign_sieges (siege_id) ON DELETE CASCADE,
  owner_club_id       TEXT NOT NULL,
  slot_index          INTEGER NOT NULL CHECK (slot_index >= 0),
  model_key           TEXT NOT NULL,
  variant             TEXT,
  is_hq               INTEGER NOT NULL DEFAULT 0 CHECK (is_hq IN (0, 1)),
  max_hp              INTEGER NOT NULL CHECK (max_hp >= 1),
  current_hp          INTEGER NOT NULL CHECK (current_hp >= 0 AND current_hp <= max_hp),
  points              INTEGER NOT NULL CHECK (points >= 0),
  distance_factor     REAL NOT NULL CHECK (distance_factor > 0),
  aura_type           TEXT CHECK (aura_type IS NULL OR aura_type IN ('ADJACENT_MITIGATION_PCT')),
  aura_value          REAL NOT NULL DEFAULT 0 CHECK (aura_value >= 0 AND aura_value <= 1),
  version             INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  destroyed_at_utc    TEXT,
  created_at_utc      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at_utc      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (siege_id, owner_club_id, slot_index),
  CHECK (destroyed_at_utc IS NULL OR current_hp = 0)
);

CREATE INDEX IF NOT EXISTS ix_campaign_buildings_siege_owner
  ON campaign_siege_buildings (siege_id, owner_club_id);

CREATE TRIGGER IF NOT EXISTS trg_campaign_buildings_updated_at
AFTER UPDATE ON campaign_siege_buildings
WHEN NEW.updated_at_utc = OLD.updated_at_utc
BEGIN
  UPDATE campaign_siege_buildings
     SET updated_at_utc = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
   WHERE building_id = NEW.building_id;
END;

-- ----------------------------------------------------------------------------
-- 6. Building Locks (one active / reconnect-hold lock per building)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS campaign_building_locks (
  lock_id                     TEXT PRIMARY KEY,
  siege_id                    TEXT NOT NULL REFERENCES campaign_sieges (siege_id) ON DELETE CASCADE,
  building_id                 TEXT NOT NULL REFERENCES campaign_siege_buildings (building_id) ON DELETE CASCADE,
  attacker_club_id            TEXT NOT NULL,
  executor_kind               TEXT NOT NULL CHECK (executor_kind IN ('HUMAN', 'WILDCARD_BOT', 'SUBSTITUTE_BOT')),
  executor_id                 TEXT NOT NULL,
  state                       TEXT NOT NULL CHECK (state IN ('ACTIVE', 'RECONNECT_HOLD', 'COMMITTED', 'RELEASED', 'EXPIRED')),
  acquired_at_utc             TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  last_heartbeat_utc          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  reconnect_grace_until_utc   TEXT,
  salvo_grace_until_utc       TEXT,
  grace_expires_at_utc        TEXT NOT NULL,
  hard_lock_expires_at_utc    TEXT NOT NULL,
  released_at_utc             TEXT,
  CHECK (
    grace_expires_at_utc >= acquired_at_utc
    AND hard_lock_expires_at_utc >= acquired_at_utc
    AND hard_lock_expires_at_utc >= grace_expires_at_utc
  ),
  CHECK (
    (state IN ('ACTIVE', 'RECONNECT_HOLD') AND released_at_utc IS NULL)
    OR (state IN ('COMMITTED', 'RELEASED', 'EXPIRED') AND released_at_utc IS NOT NULL)
  )
);

-- Guarantees at most ONE live lock per building under concurrent workers
CREATE UNIQUE INDEX IF NOT EXISTS ux_campaign_active_building_lock
  ON campaign_building_locks (building_id)
  WHERE released_at_utc IS NULL;

CREATE INDEX IF NOT EXISTS ix_campaign_locks_siege_state_expiry
  ON campaign_building_locks (siege_id, state, hard_lock_expires_at_utc);

-- ----------------------------------------------------------------------------
-- 7. Authoritative Attack Log (HUMAN, WILDCARD_BOT, SUBSTITUTE_BOT)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS campaign_siege_attacks (
  attack_id                 TEXT PRIMARY KEY,
  siege_id                  TEXT NOT NULL REFERENCES campaign_sieges (siege_id) ON DELETE CASCADE,
  building_id               TEXT REFERENCES campaign_siege_buildings (building_id) ON DELETE RESTRICT,
  idempotency_key           TEXT NOT NULL,
  attacker_club_id          TEXT NOT NULL,
  defender_club_id          TEXT NOT NULL,
  executor_kind             TEXT NOT NULL CHECK (executor_kind IN ('HUMAN', 'WILDCARD_BOT', 'SUBSTITUTE_BOT')),
  executor_id               TEXT NOT NULL,
  execution_order_rank      INTEGER NOT NULL CHECK (execution_order_rank BETWEEN 1 AND 3),
  shots_fired               INTEGER NOT NULL CHECK (shots_fired >= 0),
  attacker_energy           REAL NOT NULL CHECK (attacker_energy >= 0),
  defender_energy           REAL NOT NULL CHECK (defender_energy >= 0),
  defender_energy_disabled  INTEGER NOT NULL DEFAULT 0 CHECK (defender_energy_disabled IN (0, 1)),
  morale_bonus_pct          REAL NOT NULL CHECK (morale_bonus_pct >= 0 AND morale_bonus_pct <= 10.0),
  aura_mitigation_pct       REAL NOT NULL CHECK (aura_mitigation_pct >= 0 AND aura_mitigation_pct <= 1.0),
  defense_mitigation_pct    REAL NOT NULL CHECK (defense_mitigation_pct >= 0 AND defense_mitigation_pct <= 1.0),
  effective_mitigation_pct  REAL NOT NULL CHECK (effective_mitigation_pct >= 0 AND effective_mitigation_pct <= 1.0),
  raw_damage                REAL NOT NULL CHECK (raw_damage >= 0),
  effective_damage          INTEGER NOT NULL CHECK (effective_damage >= 0),
  hp_before                 INTEGER NOT NULL CHECK (hp_before >= 0),
  hp_after                  INTEGER NOT NULL CHECK (hp_after >= 0 AND hp_after <= hp_before),
  building_destroyed        INTEGER NOT NULL DEFAULT 0 CHECK (building_destroyed IN (0, 1)),
  points_awarded            INTEGER NOT NULL DEFAULT 0 CHECK (points_awarded >= 0),
  fallback_outcome          TEXT CHECK (
    fallback_outcome IS NULL
    OR fallback_outcome IN ('NO_VALID_TARGET_LOW_ENERGY', 'BOARD_CLEARED_NO_OP')
  ),
  resolution_snapshot       TEXT NOT NULL CHECK (json_valid(resolution_snapshot) AND json_type(resolution_snapshot) = 'object'),
  committed_at_utc          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (siege_id, idempotency_key),
  CHECK (
    (executor_kind = 'HUMAN' AND execution_order_rank = 1)
    OR (executor_kind = 'WILDCARD_BOT' AND execution_order_rank = 2)
    OR (executor_kind = 'SUBSTITUTE_BOT' AND execution_order_rank = 3)
  ),
  CHECK (
    (fallback_outcome IS NULL AND building_id IS NOT NULL)
    OR (fallback_outcome IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS ix_campaign_attacks_siege_committed
  ON campaign_siege_attacks (siege_id, committed_at_utc);

CREATE INDEX IF NOT EXISTS ix_campaign_attacks_building
  ON campaign_siege_attacks (building_id, committed_at_utc);

-- ----------------------------------------------------------------------------
-- 8. Season Rewards (strictly zero pay-to-win)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS campaign_season_rewards (
  reward_id           TEXT PRIMARY KEY,
  season_id           TEXT NOT NULL REFERENCES campaign_seasons (season_id) ON DELETE RESTRICT,
  club_id             TEXT NOT NULL,
  player_id           TEXT,
  lane                TEXT NOT NULL CHECK (
    lane IN ('rankingDivision', 'leagueChampionPromotion', 'individualContribution', 'consistency')
  ),
  badge_code          TEXT NOT NULL CHECK (length(badge_code) >= 1 AND badge_code = upper(badge_code)),
  vr_xp_awarded       INTEGER NOT NULL DEFAULT 0 CHECK (vr_xp_awarded >= 0 AND vr_xp_awarded <= 1500),
  competitive_effect  INTEGER NOT NULL DEFAULT 0 CHECK (competitive_effect = 0),
  granted_at_utc      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS ix_campaign_rewards_season_club
  ON campaign_season_rewards (season_id, club_id);

CREATE INDEX IF NOT EXISTS ix_campaign_rewards_player_season
  ON campaign_season_rewards (player_id, season_id)
  WHERE player_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 9. Editable Pre-Siege Club Layouts (unlocked MON-FRI, frozen at freeze_at_utc)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS campaign_club_layouts (
  siege_id              TEXT NOT NULL REFERENCES campaign_sieges (siege_id) ON DELETE CASCADE,
  club_id               TEXT NOT NULL,
  slot_index            INTEGER NOT NULL CHECK (slot_index >= 0),
  model_key             TEXT NOT NULL,
  pos_x                 REAL NOT NULL CHECK (pos_x >= -0.56 AND pos_x <= 0.56),
  pos_z                 REAL NOT NULL CHECK (pos_z >= -0.84 AND pos_z <= -0.10),
  updated_by_player_id  TEXT NOT NULL,
  updated_at_utc        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (siege_id, club_id, slot_index)
);

CREATE INDEX IF NOT EXISTS ix_campaign_layouts_siege_club
  ON campaign_club_layouts (siege_id, club_id);

COMMIT;
