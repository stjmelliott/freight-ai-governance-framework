import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  BLOCKING_GATES,
  FACTORS,
  PILLARS,
  TIERS,
  evaluateAssessment,
  formatTextReport,
  loadProfileFromFile,
  roundDiv2dp,
  validateAssessmentInput,
} from "../src/governance_engine.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PROFILES_DIR = path.join(ROOT, "profiles");
const NODE_CLI = path.join(ROOT, "bin", "cli.mjs");
const PY_ENGINE = path.join(ROOT, "python", "governance_engine.py");
const PYTHON_BIN = process.env.PYTHON_BIN || "python";

function makeProfile(overrides = {}) {
  return {
    profile_id: "test_fleet_profile",
    organization_name: "Synthetic Freight Test Carrier",
    assessment_date: "2026-12-05",
    factors: {
      f01: 7,
      f02: 7,
      f03: 7,
      f04: 7,
      f05: 7,
      f06: 7,
      f07: 7,
      f08: 7,
      f09: 7,
      f10: 7,
      f11: 7,
      f12: 7,
      ...(overrides.factors || {}),
    },
    gate_flags: {
      direct_llm_write_to_live_tms_sql: false,
      pii_unmasked_in_prompts: false,
      vendor_trains_on_carrier_data: false,
      unreconciled_gl_subledger: false,
      autonomous_billing_or_dispatch_writes: false,
      ...(overrides.gate_flags || {}),
    },
  };
}

test("1. Model topology has 4 pillars summing to 100% weight and 12 factors", () => {
  assert.equal(PILLARS.length, 4);
  assert.equal(FACTORS.length, 12);
  assert.equal(BLOCKING_GATES.length, 5);
  const weightSum = PILLARS.reduce((acc, p) => acc + p.weight, 0);
  assert.equal(weightSum, 100);
  const factorIdsFromPillars = PILLARS.flatMap((p) => p.factor_ids);
  assert.deepEqual(
    factorIdsFromPillars,
    FACTORS.map((f) => f.id)
  );
});

test("2. Exact deterministic half-up integer ratio rounding", () => {
  assert.equal(roundDiv2dp(1, 3), 0.33);
  assert.equal(roundDiv2dp(2, 3), 0.67);
  assert.equal(roundDiv2dp(1, 200), 0.01);
  assert.equal(roundDiv2dp(3, 200), 0.02);
  assert.equal(roundDiv2dp(2015, 30), 67.17);
  assert.equal(roundDiv2dp(1920, 30), 64.0);
  assert.throws(() => roundDiv2dp(-1, 10), RangeError);
  assert.throws(() => roundDiv2dp(1, 0), RangeError);
});

test("3. Profile: mid_sized_asset_carrier -> Targeted Remediation (64.00, 0 gates)", () => {
  const profile = loadProfileFromFile(path.join(PROFILES_DIR, "mid_sized_asset_carrier.json"));
  const res = evaluateAssessment(profile);
  assert.equal(res.composite_score, 64.0);
  assert.equal(res.raw_points, 76);
  assert.equal(res.tier, TIERS.TARGETED_REMEDIATION);
  assert.equal(res.uncapped_tier, TIERS.TARGETED_REMEDIATION);
  assert.equal(res.gate_hold_active, false);
  assert.equal(res.blocking_gate_count, 0);
  assert.equal(res.weakest_pillar.id, "telemetry_edi_hygiene");
  assert.equal(res.strongest_pillar.id, "data_sql_integrity");
  const p1Factors = res.remediation_roadmap.filter((r) => r.priority === "P1").map((r) => r.factor_id);
  assert.deepEqual(p1Factors, ["f05", "f11"]);
});

test("4. Profile: hybrid_brokerage_fleet -> Pilot Hold via GATE_PII_UNMASKED override", () => {
  const profile = loadProfileFromFile(path.join(PROFILES_DIR, "hybrid_brokerage_fleet.json"));
  const res = evaluateAssessment(profile);
  assert.equal(res.composite_score, 67.17);
  assert.equal(res.raw_points, 80);
  assert.equal(res.uncapped_tier, TIERS.TARGETED_REMEDIATION);
  assert.equal(res.tier, TIERS.PILOT_HOLD);
  assert.equal(res.gate_hold_active, true);
  assert.equal(res.blocking_gate_count, 1);
  assert.equal(res.blocking_gates[0].id, "GATE_PII_UNMASKED");
  assert.deepEqual(res.blocking_gates[0].trigger_sources, [
    "factor:f07=0",
    "flag:pii_unmasked_in_prompts=true",
  ]);
  assert.equal(res.remediation_roadmap[0].priority, "P0");
  assert.equal(res.remediation_roadmap[0].code, "GATE_PII_UNMASKED");
});

test("5. Profile: legacy_sybase_tms_carrier -> Pilot Hold with 4 critical blocking gates", () => {
  const profile = loadProfileFromFile(path.join(PROFILES_DIR, "legacy_sybase_tms_carrier.json"));
  const res = evaluateAssessment(profile);
  assert.equal(res.composite_score, 18.0);
  assert.equal(res.raw_points, 21);
  assert.equal(res.uncapped_tier, TIERS.FOUNDATION_REQUIRED);
  assert.equal(res.tier, TIERS.PILOT_HOLD);
  assert.equal(res.blocking_gate_count, 4);
  assert.deepEqual(
    res.blocking_gates.map((g) => g.id),
    [
      "GATE_DIRECT_LIVE_SQL_WRITE",
      "GATE_VENDOR_TRAINING_EXPOSURE",
      "GATE_UNRECONCILED_GL",
      "GATE_AUTONOMOUS_FINANCIAL_WRITE",
    ]
  );
  const p0Count = res.remediation_roadmap.filter((r) => r.priority === "P0").length;
  assert.equal(p0Count, 6);
});

test("6. Profile: enterprise_ai_ready_fleet -> Production-Ready (95.50, 0 gates)", () => {
  const profile = loadProfileFromFile(path.join(PROFILES_DIR, "enterprise_ai_ready_fleet.json"));
  const res = evaluateAssessment(profile);
  assert.equal(res.composite_score, 95.5);
  assert.equal(res.raw_points, 114);
  assert.equal(res.tier, TIERS.PRODUCTION_READY);
  assert.equal(res.uncapped_tier, TIERS.PRODUCTION_READY);
  assert.equal(res.gate_hold_active, false);
  assert.equal(res.blocking_gate_count, 0);
  assert.equal(res.remediation_roadmap.length, 2);
  assert.equal(res.remediation_roadmap[0].priority, "P2");
  assert.equal(res.remediation_roadmap[1].priority, "P2");
});

test("7. Foundation Required tier without blocking gates", () => {
  const profile = makeProfile({
    factors: {
      f01: 3, f02: 3, f03: 3,
      f04: 3, f05: 3, f06: 3,
      f07: 3, f08: 3, f09: 3,
      f10: 3, f11: 3, f12: 3,
    },
  });
  const res = evaluateAssessment(profile);
  assert.equal(res.composite_score, 30.0);
  assert.equal(res.tier, TIERS.FOUNDATION_REQUIRED);
  assert.equal(res.gate_hold_active, false);
  assert.equal(res.blocking_gate_count, 0);
});

test("8. Pillar floor (<70%) caps >=80 composite score to Targeted Remediation", () => {
  const profile = makeProfile({
    factors: {
      f01: 10, f02: 10, f03: 10,
      f04: 10, f05: 10, f06: 10,
      f07: 10, f08: 10, f09: 10,
      f10: 3, f11: 3, f12: 3,
    },
  });
  const res = evaluateAssessment(profile);
  assert.equal(res.composite_score, 86.0);
  assert.equal(res.tier, TIERS.TARGETED_REMEDIATION);
  assert.equal(res.weakest_pillar.id, "financial_gl_hitl");
  assert.equal(res.weakest_pillar.score, 30.0);
});

test("9. Explicit boolean gate_flags override even when all numeric factors equal 10", () => {
  for (const gate of BLOCKING_GATES) {
    const profile = makeProfile({
      factors: {
        f01: 10, f02: 10, f03: 10,
        f04: 10, f05: 10, f06: 10,
        f07: 10, f08: 10, f09: 10,
        f10: 10, f11: 10, f12: 10,
      },
      gate_flags: { [gate.flag_key]: true },
    });
    const res = evaluateAssessment(profile);
    assert.equal(res.composite_score, 100.0);
    assert.equal(res.uncapped_tier, TIERS.PRODUCTION_READY);
    assert.equal(res.tier, TIERS.PILOT_HOLD);
    assert.equal(res.blocking_gate_count, 1);
    assert.equal(res.blocking_gates[0].id, gate.id);
    assert.deepEqual(res.blocking_gates[0].trigger_sources, [`flag:${gate.flag_key}=true`]);
  }
});

test("10. Input validation rejects malformed profiles cleanly", () => {
  assert.equal(validateAssessmentInput(null).valid, false);
  assert.equal(validateAssessmentInput({ profile_id: "BAD SLUG", organization_name: "X", factors: {} }).valid, false);

  const outOfRange = makeProfile({ factors: { f01: 11 } });
  const v1 = validateAssessmentInput(outOfRange);
  assert.equal(v1.valid, false);
  assert.throws(() => evaluateAssessment(outOfRange), /Invalid assessment profile/);

  const badFlag = makeProfile({ gate_flags: { non_existent_flag: true } });
  assert.equal(validateAssessmentInput(badFlag).valid, false);

  const floatScore = makeProfile({ factors: { f04: 7.5 } });
  assert.equal(validateAssessmentInput(floatScore).valid, false);
});

test("11. Text formatter includes key executive governance details", () => {
  const profile = loadProfileFromFile(path.join(PROFILES_DIR, "hybrid_brokerage_fleet.json"));
  const report = formatTextReport(evaluateAssessment(profile));
  assert.match(report, /Strong Tower Consulting/);
  assert.match(report, /67\.17 \/ 100\.00/);
  assert.match(report, /Pilot Hold/);
  assert.match(report, /GATE_PII_UNMASKED/);
  assert.match(report, /https:\/\/strongtoweronline\.com\/ai-consulting/);
});

test("12. Node CLI commands (score, --strict, batch, validate, factors, stdin)", () => {
  const entPath = path.join(PROFILES_DIR, "enterprise_ai_ready_fleet.json");
  const legPath = path.join(PROFILES_DIR, "legacy_sybase_tms_carrier.json");

  const outEnt = execFileSync(process.execPath, [NODE_CLI, "score", entPath, "--json", "--strict"], {
    encoding: "utf8",
  });
  const parsedEnt = JSON.parse(outEnt);
  assert.equal(parsedEnt.tier, TIERS.PRODUCTION_READY);

  let strictExit = 0;
  try {
    execFileSync(process.execPath, [NODE_CLI, "score", legPath, "--strict"], { encoding: "utf8" });
  } catch (err) {
    strictExit = err.status;
  }
  assert.equal(strictExit, 2);

  const batchOut = execFileSync(process.execPath, [NODE_CLI, "batch", PROFILES_DIR, "--json"], {
    encoding: "utf8",
  });
  const batchArr = JSON.parse(batchOut);
  assert.equal(batchArr.length, 4);

  const valOut = execFileSync(process.execPath, [NODE_CLI, "validate", entPath], { encoding: "utf8" });
  assert.match(valOut, /VALID: enterprise_ai_ready_fleet/);

  const factorsOut = execFileSync(process.execPath, [NODE_CLI, "factors", "--json"], { encoding: "utf8" });
  assert.equal(JSON.parse(factorsOut).factors.length, 12);

  const stdinProfile = JSON.stringify(makeProfile());
  const stdinOut = execFileSync(process.execPath, [NODE_CLI, "score", "-", "--json"], {
    input: stdinProfile,
    encoding: "utf8",
  });
  assert.equal(JSON.parse(stdinOut).composite_score, 70.0);
});

test("13. 100% JSON parity between Node.js engine and Python engine across all 4 profiles + edge cases", () => {
  const profileFiles = [
    "enterprise_ai_ready_fleet.json",
    "hybrid_brokerage_fleet.json",
    "legacy_sybase_tms_carrier.json",
    "mid_sized_asset_carrier.json",
  ];

  for (const file of profileFiles) {
    const fullPath = path.join(PROFILES_DIR, file);
    const nodeResult = evaluateAssessment(loadProfileFromFile(fullPath));
    const pyStdout = execFileSync(PYTHON_BIN, [PY_ENGINE, "score", fullPath, "--json"], {
      encoding: "utf8",
    });
    const pyResult = JSON.parse(pyStdout);
    assert.deepStrictEqual(nodeResult, pyResult, `Parity mismatch on ${file}`);
  }

  // Also check synthetic edge cases via stdin to Python
  const edgeCases = [
    makeProfile({
      profile_id: "edge_foundation_only",
      factors: {
        f01: 4, f02: 5, f03: 4,
        f04: 5, f05: 4, f06: 5,
        f07: 5, f08: 4, f09: 5,
        f10: 5, f11: 4, f12: 5,
      },
    }),
    makeProfile({
      profile_id: "edge_flag_override",
      factors: {
        f01: 10, f02: 10, f03: 10,
        f04: 9, f05: 8, f06: 9,
        f07: 10, f08: 9, f09: 10,
        f10: 10, f11: 9, f12: 10,
      },
      gate_flags: { direct_llm_write_to_live_tms_sql: true },
    }),
  ];

  for (const tc of edgeCases) {
    const nodeResult = evaluateAssessment(tc);
    const pyStdout = execFileSync(PYTHON_BIN, [PY_ENGINE, "score", "-", "--json"], {
      input: JSON.stringify(tc),
      encoding: "utf8",
    });
    const pyResult = JSON.parse(pyStdout);
    assert.deepStrictEqual(nodeResult, pyResult, `Parity mismatch on ${tc.profile_id}`);
  }
});
