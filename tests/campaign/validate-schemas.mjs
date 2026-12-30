import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Ajv = require('ajv');

const root = process.cwd();
const schemaDir = path.join(root, 'docs', 'campaign', 'schemas');
const configDir = path.join(root, 'config', 'campaign', 'v1.2.0');

function readJson(filePath) {
  const rawBuf = fs.readFileSync(filePath);
  const hasBom = rawBuf.length >= 3 && rawBuf[0] === 0xef && rawBuf[1] === 0xbb && rawBuf[2] === 0xbf;
  const text = hasBom ? rawBuf.slice(3).toString('utf8') : rawBuf.toString('utf8');
  return { data: JSON.parse(text), hasBom };
}

const ajv = new Ajv({ allErrors: true, strictDefaults: false });

// 1. Load and compile all 6 draft-07 schemas
const schemaFiles = [
  'ruleset.schema.json',
  'combat_curve.schema.json',
  'morale.schema.json',
  'rewards_season.schema.json',
  'division.schema.json',
  'art_pipeline.schema.json',
];

const validators = new Map();
for (const file of schemaFiles) {
  const { data: schema, hasBom } = readJson(path.join(schemaDir, file));
  if (hasBom) throw new Error(`Schema unexpectedly has UTF-8 BOM: ${file}`);
  const validate = ajv.compile(schema);
  validators.set(file, validate);
  console.log(`[SCHEMA OK] ${file}`);
}

// 2. Validate all 9 seed JSON files
const seedPairs = [
  ['ruleset.json', 'ruleset.schema.json'],
  ['combat_curve.json', 'combat_curve.schema.json'],
  ['morale.json', 'morale.schema.json'],
  ['rewards_season.json', 'rewards_season.schema.json'],
  ['divisions/div_5.json', 'division.schema.json'],
  ['divisions/div_4.json', 'division.schema.json'],
  ['divisions/div_3.json', 'division.schema.json'],
  ['divisions/div_2.json', 'division.schema.json'],
  ['divisions/div_1.json', 'division.schema.json'],
];

const seeds = new Map();
const bomFiles = [];

for (const [relPath, schemaFile] of seedPairs) {
  const fullPath = path.join(configDir, relPath);
  const { data, hasBom } = readJson(fullPath);
  if (hasBom) bomFiles.push(relPath);
  const validate = validators.get(schemaFile);
  const ok = validate(data);
  if (!ok) {
    console.error(`[SEED FAIL] ${relPath}:`, JSON.stringify(validate.errors, null, 2));
    process.exit(1);
  }
  seeds.set(relPath, data);
  console.log(`[SEED OK] ${relPath}${hasBom ? ' (UTF-8 BOM stripped)' : ''}`);
}

// 3. Cross-file semantic assertions
const ruleset = seeds.get('ruleset.json');
assert.ok(
  ruleset.timers.reconnectGraceSeconds < ruleset.timers.salvoGraceSeconds &&
    ruleset.timers.salvoGraceSeconds < ruleset.timers.graceSeconds &&
    ruleset.timers.graceSeconds < ruleset.timers.hardLockCeilingSeconds,
  'ruleset timers must satisfy reconnect < salvo < grace < hardLockCeiling',
);
console.log('[SEMANTIC OK] ruleset timer ordering 10s < 18s < 60s < 90s');

const combat = seeds.get('combat_curve.json');
const weightSum =
  combat.defenderEnergy.weights.defensiveBot +
  combat.defenderEnergy.weights.structuralMitigation +
  combat.defenderEnergy.weights.salvoWear;
assert.ok(Math.abs(weightSum - 1.0) < 1e-9, `defenderEnergy weights must sum to 1.0 (got ${weightSum})`);
assert.deepEqual(combat.botTargeting.executionOrder, ['HUMAN', 'WILDCARD_BOT', 'SUBSTITUTE_BOT']);
console.log(`[SEMANTIC OK] combat_curve weights sum=${weightSum.toFixed(2)}, executionOrder=HUMAN->WILDCARD_BOT->SUBSTITUTE_BOT`);

const morale = seeds.get('morale.json');
const moraleSum =
  morale.participation.maxBonusPct +
  morale.objectives.maxBonusPct +
  morale.challengeMoral.maxBonusPct;
assert.ok(Math.abs(moraleSum - morale.maxTotalBonusPct) < 1e-9, `morale max bonus sum mismatch (${moraleSum} vs ${morale.maxTotalBonusPct})`);
console.log(`[SEMANTIC OK] morale maxTotalBonusPct=${moraleSum.toFixed(1)}% (3.0+4.0+3.0)`);

// Division inheritance resolution div_5 -> div_4 -> div_3 -> div_2 -> div_1
function resolveDivision(divKey, visiting = new Set()) {
  if (visiting.has(divKey)) throw new Error(`Cycle detected at ${divKey}`);
  visiting.add(divKey);
  const def = seeds.get(`divisions/${divKey}.json`);
  assert.ok(def, `Missing division ${divKey}`);
  let map;
  if (!def.extends) {
    map = new Map();
    for (const b of def.buildings) {
      if (map.has(b.modelKey)) throw new Error(`Duplicate modelKey ${b.modelKey} in ${divKey}`);
      map.set(b.modelKey, { ...b });
    }
  } else {
    map = resolveDivision(def.extends, visiting);
    for (const b of def.addedBuildings) {
      if (map.has(b.modelKey)) throw new Error(`Duplicate added modelKey ${b.modelKey} in ${divKey}`);
      map.set(b.modelKey, { ...b });
    }
    for (const ov of def.overrides) {
      if (!map.has(ov.modelKey)) throw new Error(`Orphan override ${ov.modelKey} in ${divKey}`);
      map.set(ov.modelKey, { ...map.get(ov.modelKey), ...ov });
    }
  }
  return map;
}

const expectedCounts = { div_5: 6, div_4: 7, div_3: 8, div_2: 9, div_1: 10 };
for (const [key, expected] of Object.entries(expectedCounts)) {
  const resolved = resolveDivision(key);
  assert.equal(resolved.size, expected, `${key} expected ${expected} buildings, got ${resolved.size}`);
  console.log(`[INHERITANCE OK] ${key} => ${resolved.size} buildings`);
}

// 4. Negative schema checks (fail-closed invariants)
const rewards = seeds.get('rewards_season.json');
assert.equal(validators.get('rewards_season.schema.json')({ ...rewards, payToWinAllowed: true }), false, 'Must reject payToWinAllowed=true');
assert.equal(
  validators.get('rewards_season.schema.json')({
    ...rewards,
    lanes: { ...rewards.lanes, rankingDivision: { enabled: true, competitiveEffect: true } },
  }),
  false,
  'Must reject competitiveEffect=true',
);
assert.equal(
  validators.get('combat_curve.schema.json')({
    ...combat,
    optionalMicroAim: { maxAngleDeg: 6, affectsCompetitiveResult: true },
  }),
  false,
  'Must reject optionalMicroAim.affectsCompetitiveResult=true',
);
assert.equal(
  validators.get('morale.schema.json')({
    ...morale,
    challengeMoral: { ...morale.challengeMoral, freezeAtSiegeOpen: false },
  }),
  false,
  'Must reject freezeAtSiegeOpen=false',
);
assert.equal(
  validators.get('division.schema.json')({
    ...seeds.get('divisions/div_4.json'),
    buildings: seeds.get('divisions/div_5.json').buildings,
  }),
  false,
  'Must reject division mixing extends + buildings',
);
console.log('[NEGATIVE TESTS OK] 5/5 invariant violations rejected');

if (bomFiles.length > 0) {
  console.log(`[AUDIT NOTE] ${bomFiles.length}/9 seed JSON files contain UTF-8 BOM: ${bomFiles.join(', ')}`);
}
console.log('ALL_SCHEMA_VALIDATIONS_OK (6 schemas, 9 seeds, 5 inheritance levels, 5 negative checks)');
