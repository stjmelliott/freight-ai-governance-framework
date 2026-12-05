import json
import os
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from python.governance_engine import (  # noqa: E402
    BLOCKING_GATES,
    FACTORS,
    PILLARS,
    TIERS,
    evaluate_assessment,
    format_text_report,
    load_profile_from_file,
    round_div_2dp,
    validate_assessment_input,
)

PROFILES_DIR = ROOT / "profiles"
NODE_CLI = ROOT / "bin" / "cli.mjs"
PY_ENGINE = ROOT / "python" / "governance_engine.py"
NODE_BIN = os.environ.get("NODE_BIN", "node")


def make_profile(factors_override=None, flags_override=None, profile_id="test_fleet_profile"):
    factors = {f"f{i:02d}": 7 for i in range(1, 13)}
    if factors_override:
        factors.update(factors_override)
    gate_flags = {
        "direct_llm_write_to_live_tms_sql": False,
        "pii_unmasked_in_prompts": False,
        "vendor_trains_on_carrier_data": False,
        "unreconciled_gl_subledger": False,
        "autonomous_billing_or_dispatch_writes": False,
    }
    if flags_override:
        gate_flags.update(flags_override)
    return {
        "profile_id": profile_id,
        "organization_name": "Synthetic Freight Test Carrier",
        "assessment_date": "2026-12-05",
        "factors": factors,
        "gate_flags": gate_flags,
    }


class TestFreightAIGovernanceEngine(unittest.TestCase):
    def test_01_model_topology(self):
        self.assertEqual(len(PILLARS), 4)
        self.assertEqual(len(FACTORS), 12)
        self.assertEqual(len(BLOCKING_GATES), 5)
        self.assertEqual(sum(p["weight"] for p in PILLARS), 100)
        pillar_factors = [fid for p in PILLARS for fid in p["factor_ids"]]
        self.assertEqual(pillar_factors, [f["id"] for f in FACTORS])

    def test_02_exact_half_up_rounding(self):
        self.assertEqual(round_div_2dp(1, 3), 0.33)
        self.assertEqual(round_div_2dp(2, 3), 0.67)
        self.assertEqual(round_div_2dp(1, 200), 0.01)
        self.assertEqual(round_div_2dp(3, 200), 0.02)
        self.assertEqual(round_div_2dp(2015, 30), 67.17)
        self.assertEqual(round_div_2dp(1920, 30), 64.0)
        with self.assertRaises(ValueError):
            round_div_2dp(-1, 10)
        with self.assertRaises(ValueError):
            round_div_2dp(1, 0)

    def test_03_profile_mid_sized_asset_carrier(self):
        profile = load_profile_from_file(PROFILES_DIR / "mid_sized_asset_carrier.json")
        res = evaluate_assessment(profile)
        self.assertEqual(res["composite_score"], 64.0)
        self.assertEqual(res["raw_points"], 76)
        self.assertEqual(res["tier"], TIERS["TARGETED_REMEDIATION"])
        self.assertEqual(res["uncapped_tier"], TIERS["TARGETED_REMEDIATION"])
        self.assertFalse(res["gate_hold_active"])
        self.assertEqual(res["blocking_gate_count"], 0)
        self.assertEqual(res["weakest_pillar"]["id"], "telemetry_edi_hygiene")
        self.assertEqual(res["strongest_pillar"]["id"], "data_sql_integrity")
        p1_factors = [r["factor_id"] for r in res["remediation_roadmap"] if r["priority"] == "P1"]
        self.assertEqual(p1_factors, ["f05", "f11"])

    def test_04_profile_hybrid_brokerage_fleet(self):
        profile = load_profile_from_file(PROFILES_DIR / "hybrid_brokerage_fleet.json")
        res = evaluate_assessment(profile)
        self.assertEqual(res["composite_score"], 67.17)
        self.assertEqual(res["raw_points"], 80)
        self.assertEqual(res["uncapped_tier"], TIERS["TARGETED_REMEDIATION"])
        self.assertEqual(res["tier"], TIERS["PILOT_HOLD"])
        self.assertTrue(res["gate_hold_active"])
        self.assertEqual(res["blocking_gate_count"], 1)
        self.assertEqual(res["blocking_gates"][0]["id"], "GATE_PII_UNMASKED")
        self.assertEqual(
            res["blocking_gates"][0]["trigger_sources"],
            ["factor:f07=0", "flag:pii_unmasked_in_prompts=true"],
        )

    def test_05_profile_legacy_sybase_tms_carrier(self):
        profile = load_profile_from_file(PROFILES_DIR / "legacy_sybase_tms_carrier.json")
        res = evaluate_assessment(profile)
        self.assertEqual(res["composite_score"], 18.0)
        self.assertEqual(res["raw_points"], 21)
        self.assertEqual(res["uncapped_tier"], TIERS["FOUNDATION_REQUIRED"])
        self.assertEqual(res["tier"], TIERS["PILOT_HOLD"])
        self.assertEqual(res["blocking_gate_count"], 4)
        self.assertEqual(
            [g["id"] for g in res["blocking_gates"]],
            [
                "GATE_DIRECT_LIVE_SQL_WRITE",
                "GATE_VENDOR_TRAINING_EXPOSURE",
                "GATE_UNRECONCILED_GL",
                "GATE_AUTONOMOUS_FINANCIAL_WRITE",
            ],
        )

    def test_06_profile_enterprise_ai_ready_fleet(self):
        profile = load_profile_from_file(PROFILES_DIR / "enterprise_ai_ready_fleet.json")
        res = evaluate_assessment(profile)
        self.assertEqual(res["composite_score"], 95.5)
        self.assertEqual(res["raw_points"], 114)
        self.assertEqual(res["tier"], TIERS["PRODUCTION_READY"])
        self.assertFalse(res["gate_hold_active"])
        self.assertEqual(res["blocking_gate_count"], 0)
        self.assertEqual(len(res["remediation_roadmap"]), 2)
        self.assertTrue(all(r["priority"] == "P2" for r in res["remediation_roadmap"]))

    def test_07_foundation_required_without_gates(self):
        profile = make_profile({f"f{i:02d}": 3 for i in range(1, 13)})
        res = evaluate_assessment(profile)
        self.assertEqual(res["composite_score"], 30.0)
        self.assertEqual(res["tier"], TIERS["FOUNDATION_REQUIRED"])
        self.assertFalse(res["gate_hold_active"])

    def test_08_pillar_floor_caps_production_ready(self):
        profile = make_profile(
            {
                "f01": 10, "f02": 10, "f03": 10,
                "f04": 10, "f05": 10, "f06": 10,
                "f07": 10, "f08": 10, "f09": 10,
                "f10": 3, "f11": 3, "f12": 3,
            }
        )
        res = evaluate_assessment(profile)
        self.assertEqual(res["composite_score"], 86.0)
        self.assertEqual(res["tier"], TIERS["TARGETED_REMEDIATION"])

    def test_09_all_five_gate_flags_individually(self):
        all_tens = {f"f{i:02d}": 10 for i in range(1, 13)}
        for gate in BLOCKING_GATES:
            profile = make_profile(all_tens, {gate["flag_key"]: True})
            res = evaluate_assessment(profile)
            self.assertEqual(res["composite_score"], 100.0)
            self.assertEqual(res["uncapped_tier"], TIERS["PRODUCTION_READY"])
            self.assertEqual(res["tier"], TIERS["PILOT_HOLD"])
            self.assertEqual(res["blocking_gates"][0]["id"], gate["id"])

    def test_10_validation_errors(self):
        self.assertFalse(validate_assessment_input(None)["valid"])
        bad_range = make_profile({"f01": 11})
        self.assertFalse(validate_assessment_input(bad_range)["valid"])
        with self.assertRaises(ValueError):
            evaluate_assessment(bad_range)
        bool_score = make_profile({"f02": True})
        self.assertFalse(validate_assessment_input(bool_score)["valid"])
        bad_flag = make_profile(flags_override={"unknown_flag": True})
        self.assertFalse(validate_assessment_input(bad_flag)["valid"])

    def test_11_text_report(self):
        profile = load_profile_from_file(PROFILES_DIR / "hybrid_brokerage_fleet.json")
        text = format_text_report(evaluate_assessment(profile))
        self.assertIn("Strong Tower Consulting", text)
        self.assertIn("67.17 / 100.00", text)
        self.assertIn("GATE_PII_UNMASKED", text)
        self.assertIn("https://strongtoweronline.com/ai-consulting", text)

    def test_12_python_cli_commands(self):
        ent = str(PROFILES_DIR / "enterprise_ai_ready_fleet.json")
        leg = str(PROFILES_DIR / "legacy_sybase_tms_carrier.json")

        cp = subprocess.run(
            [sys.executable, str(PY_ENGINE), "score", ent, "--json", "--strict"],
            capture_output=True,
            text=True,
            check=True,
        )
        self.assertEqual(json.loads(cp.stdout)["tier"], TIERS["PRODUCTION_READY"])

        cp_strict = subprocess.run(
            [sys.executable, str(PY_ENGINE), "score", leg, "--strict"],
            capture_output=True,
            text=True,
        )
        self.assertEqual(cp_strict.returncode, 2)

        cp_batch = subprocess.run(
            [sys.executable, str(PY_ENGINE), "batch", str(PROFILES_DIR), "--json"],
            capture_output=True,
            text=True,
            check=True,
        )
        self.assertEqual(len(json.loads(cp_batch.stdout)), 4)

        cp_val = subprocess.run(
            [sys.executable, str(PY_ENGINE), "validate", ent],
            capture_output=True,
            text=True,
            check=True,
        )
        self.assertIn("VALID: enterprise_ai_ready_fleet", cp_val.stdout)

    def test_13_cross_engine_parity_with_node_cli(self):
        profile_files = sorted(PROFILES_DIR.glob("*.json"))
        self.assertEqual(len(profile_files), 4)
        for fp in profile_files:
            py_result = evaluate_assessment(load_profile_from_file(fp))
            cp_node = subprocess.run(
                [NODE_BIN, str(NODE_CLI), "score", str(fp), "--json"],
                capture_output=True,
                text=True,
                check=True,
            )
            node_result = json.loads(cp_node.stdout)
            self.assertEqual(py_result, node_result, f"Parity mismatch on {fp.name}")


if __name__ == "__main__":
    unittest.main()
