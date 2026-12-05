#!/usr/bin/env python3
"""
Strong Tower Consulting 12-Factor Freight AI Governance & TMS Data-Readiness Scoring Engine
Zero-dependency Python 3 implementation (Python >= 3.9) with 100% parity to Node.js ESM engine.

Copyright (c) 2026 Strong Tower Consulting, LLC (Forest City, Iowa | Est. July 29, 2008)
Canonical Advisory: https://strongtoweronline.com/ai-consulting
Interactive Scorecard: https://strongtoweronline.com/calculators/freight-ai-governance-scorecard
License: MIT
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

ENGINE_VERSION = "1.0.0"
METHODOLOGY = (
    "Strong Tower Consulting 12-Factor Freight AI Governance & TMS Data-Readiness Framework"
)

TIERS: Dict[str, str] = {
    "PRODUCTION_READY": "Production-Ready",
    "TARGETED_REMEDIATION": "Targeted Remediation",
    "FOUNDATION_REQUIRED": "Foundation Required",
    "PILOT_HOLD": "Pilot Hold",
}

PILLARS: Tuple[Dict[str, Any], ...] = (
    {
        "id": "data_sql_integrity",
        "name": "Data & SQL Integrity",
        "weight": 30,
        "max_raw_points": 30,
        "factor_ids": ["f01", "f02", "f03"],
    },
    {
        "id": "telemetry_edi_hygiene",
        "name": "Operational Telemetry & EDI Hygiene",
        "weight": 25,
        "max_raw_points": 30,
        "factor_ids": ["f04", "f05", "f06"],
    },
    {
        "id": "security_pii_access",
        "name": "Security, PII & Access Control",
        "weight": 25,
        "max_raw_points": 30,
        "factor_ids": ["f07", "f08", "f09"],
    },
    {
        "id": "financial_gl_hitl",
        "name": "Financial GL Reconciliation & Human-in-the-Loop Controls",
        "weight": 20,
        "max_raw_points": 30,
        "factor_ids": ["f10", "f11", "f12"],
    },
)

FACTORS: Tuple[Dict[str, Any], ...] = (
    {
        "id": "f01",
        "pillar_id": "data_sql_integrity",
        "name": "Relational TMS Schema & Key Normalization",
        "question": "Are orders, stops, legs, drivers, equipment, and invoices linked by enforced SQL keys?",
        "is_gate_factor": False,
        "target_phase": "Days 31-60",
        "remediation_action": (
            "Normalize customer, location, stop, and equipment master tables; enforce foreign keys "
            "and retire free-text note fields for operational attributes."
        ),
        "rubric": {
            "0": "Spreadsheets, Access/FoxPro, or undocumented flat tables with orphan load IDs",
            "3": "Legacy SQL database with duplicate customer/location keys and free-text notes",
            "7": "Normalized SQL Server/MySQL/PostgreSQL schema with minor legacy exceptions",
            "10": "Documented normalized SQL schema with enforced keys and maintained data dictionary",
        },
    },
    {
        "id": "f02",
        "pillar_id": "data_sql_integrity",
        "name": "Read-Replica Isolation & Query Governance",
        "question": "Where do analytics, exports, and AI reads run relative to the live dispatch database?",
        "is_gate_factor": True,
        "target_phase": "Days 1-30",
        "remediation_action": (
            "Provision a lag-monitored SQL read replica with SELECT-only credentials, query timeouts, "
            "and curated read views isolated from live dispatch."
        ),
        "rubric": {
            "0": "Reports or AI tools query or write directly against the live dispatch SQL database",
            "3": "Manual CSV exports or ad-hoc nightly database dumps",
            "7": "Dedicated read replica with SELECT-only credentials and query timeouts",
            "10": "Lag-monitored read replica plus curated warehouse views and row-count checks",
        },
    },
    {
        "id": "f03",
        "pillar_id": "data_sql_integrity",
        "name": "Single-Source Linehaul Tariff & Weekly DOE Fuel Peg Matrix",
        "question": "Does one authoritative rating engine drive quotes, EDI 210 invoices, and customer audits?",
        "is_gate_factor": False,
        "target_phase": "Days 31-60",
        "remediation_action": (
            "Consolidate duplicate rate spreadsheets into version-controlled TMS linehaul matrices "
            "with automated weekly EIA/DOE diesel peg updates."
        ),
        "rubric": {
            "0": "Rates live in scattered spreadsheets/emails; clerks key linehaul and FSC per load",
            "3": "TMS tariffs exist, but duplicate customer tables and manual Monday fuel updates cause overrides",
            "7": "Centralized TMS linehaul and EIA diesel peg tables with effective dates on major accounts",
            "10": "Single versioned rating matrix with automated weekly DOE peg sync and zero duplicate schedules",
        },
    },
    {
        "id": "f04",
        "pillar_id": "telemetry_edi_hygiene",
        "name": "EDI 204/990/214/210 Exception & 997 Hygiene",
        "question": "How reliably do X12 tenders, status updates, and freight invoices clear trading partner maps?",
        "is_gate_factor": False,
        "target_phase": "Days 31-60",
        "remediation_action": (
            "Automate X12 997/824 functional acknowledgment reconciliation, version trading partner maps, "
            "and drive monthly EDI exception rates under 1%."
        ),
        "rubric": {
            "0": "Email/PDF tenders rekeyed manually, or EDI maps break weekly without 997 tracking",
            "3": "Core EDI live, but 5%+ monthly rejects require clerks to patch segments manually",
            "7": "Standardized 204/214/210 maps with 997 alerts and 1% to 5% exception rate",
            "10": "Automated 997/824 reconciliation, versioned partner maps, and under 1% reject rate",
        },
    },
    {
        "id": "f05",
        "pillar_id": "telemetry_edi_hygiene",
        "name": "BOL/POD Imaging Latency & OCR Verification",
        "question": "How quickly are signed BOLs, PODs, and lumper receipts indexed to the exact stop?",
        "is_gate_factor": False,
        "target_phase": "Days 31-60",
        "remediation_action": (
            "Deploy sub-hour mobile POD capture tied to stop keys with confidence-threshold OCR extraction "
            "and clerk exception review queues."
        ),
        "rubric": {
            "0": "Paper trip packs or email PDFs arrive 3+ days late with manual file naming",
            "3": "Mobile scan images arrive in 1 to 3 days and clerks retype dates and totals",
            "7": "Same-day indexed imaging tied to order/stop keys with exception queues",
            "10": "Sub-hour mobile capture, OCR extraction with confidence thresholds, and clerk review",
        },
    },
    {
        "id": "f06",
        "pillar_id": "telemetry_edi_hygiene",
        "name": "ELD GPS/HOS p95 Latency & Yard Geofence Timestamp Completeness",
        "question": "Are ELD GPS/HOS feeds sub-minute and yard geofence arrival/departure stamps audited?",
        "is_gate_factor": False,
        "target_phase": "Days 31-60",
        "remediation_action": (
            "Stream sub-minute ELD/HOS webhooks storing device event time separately from ingest time "
            "and draw polygon geofences on top shipper yards."
        ),
        "rubric": {
            "0": "No live ELD/HOS TMS integration, or pings slower than 15 minutes with under 70% paired stop times",
            "3": "5 to 15 minute polling with default circle geofences and 70% to 85% paired stop times",
            "7": "1 to 5 minute GPS/HOS polling with customer-tuned geofences and 85% to 97% paired stop times",
            "10": "Sub-minute webhook stream (device vs. ingest time) and drawn yard polygons with 97%+ paired timestamps",
        },
    },
    {
        "id": "f07",
        "pillar_id": "security_pii_access",
        "name": "Driver/Shipper PII Masking & Prompt Redaction",
        "question": "Are driver SSNs, CDLs, banking details, and shipper NDA rates scrubbed before AI access?",
        "is_gate_factor": True,
        "target_phase": "Days 1-30",
        "remediation_action": (
            "Enforce an automated PII redaction gateway stripping driver SSNs, CDL numbers, settlement bank info, "
            "and confidential shipper rates prior to model calls."
        ),
        "rubric": {
            "0": "No AI usage policy; staff paste unredacted driver/customer PII or NDA rates into public chatbots",
            "3": "Written policy exists, but no technical PII scrubbing or DLP enforcement on prompts",
            "7": "Approved private AI endpoints with manual redaction SOPs and outbound DLP monitoring",
            "10": "Automated PII redaction proxy, tokenized sensitive columns, and blocked consumer LLM egress",
        },
    },
    {
        "id": "f08",
        "pillar_id": "security_pii_access",
        "name": "Least-Privilege RBAC, MFA & NMFTA Anti-Spoofing Controls",
        "question": "Are MFA, role-based TMS permissions, segmented API keys, and NMFTA anti-spoofing enforced?",
        "is_gate_factor": False,
        "target_phase": "Days 1-30",
        "remediation_action": (
            "Eliminate shared dispatch logins, enforce phishing-resistant MFA, scope service tokens "
            "to least-privilege roles, and apply NMFTA carrier verification."
        ),
        "rubric": {
            "0": "Shared dispatch logins, no MFA, and broad admin API credentials across integrations",
            "3": "Individual logins exist, but MFA gaps and overly broad TMS/API permissions persist",
            "7": "Enforced MFA, role-based TMS permissions, and NMFTA carrier-verification checks",
            "10": "Strict least-privilege RBAC, segmented API keys, enforced MFA, and NMFTA anti-spoofing workflows",
        },
    },
    {
        "id": "f09",
        "pillar_id": "security_pii_access",
        "name": "Vendor Zero-Training Terms, Data Ownership & Immutable Audit Logs",
        "question": "Do vendor contracts ban training on your freight rates and enforce immutable AI action logs?",
        "is_gate_factor": True,
        "target_phase": "Days 1-30",
        "remediation_action": (
            "Execute binding zero-training and carrier data-ownership contract addenda, verify SQL/API export rights, "
            "and store immutable prompt/action logs internally."
        ),
        "rubric": {
            "0": "Vendor AI training clauses unreviewed, unclear data export rights, and zero prompt/action logging",
            "3": "Export available on request, but vendor sub-processor and retention terms remain vague",
            "7": "Contract confirms carrier data ownership and zero-training terms with basic vendor logs",
            "10": "Signed zero-training addendum, documented API/SQL export rights, and immutable internal audit logs",
        },
    },
    {
        "id": "f10",
        "pillar_id": "financial_gl_hitl",
        "name": "TMS-to-GL Invoice & Driver Settlement Reconciliation",
        "question": "How cleanly do TMS freight bills, fuel card deductions, and driver settlements tie to the GL?",
        "is_gate_factor": True,
        "target_phase": "Days 1-30",
        "remediation_action": (
            "Implement automated daily TMS-to-GL posting with strict chart-of-accounts validation "
            "and zero-variance tie-out on AR invoices and AP settlements."
        ),
        "rubric": {
            "0": "Manual month-end spreadsheets and plug journal entries between TMS and accounting",
            "3": "Batch CSV exports to QuickBooks/Sage/NetSuite with recurring unmapped GL codes",
            "7": "API sync for AR invoices and AP settlements reconciled weekly with low variance",
            "10": "Automated daily TMS-to-GL posting with strict chart-of-accounts validation and zero-variance tie-out",
        },
    },
    {
        "id": "f11",
        "pillar_id": "financial_gl_hitl",
        "name": "Structured Accessorial & Detention/Lumper Audit Trail",
        "question": "Are contract free-time, detention, layover, and lumper rules structured and audited in the TMS?",
        "is_gate_factor": False,
        "target_phase": "Days 31-60",
        "remediation_action": (
            "Encode customer free-time, detention, layover, and lumper rules in structured TMS tables "
            "with incurred-to-billed variance auditing above 90%."
        ),
        "rubric": {
            "0": "Free-time rules sit in PDF contracts; share of unbilled detention and lumpers is unknown",
            "3": "Under 60% of incurred accessorials are logged against the stop before invoicing",
            "7": "Structured accessorial codes capturing 60% to 90% of incurred detention and lumpers",
            "10": "Contract free-time rules encoded per customer/stop with 90%+ incurred-to-billed audit trail",
        },
    },
    {
        "id": "f12",
        "pillar_id": "financial_gl_hitl",
        "name": "Human-in-the-Loop Tier 0-3 Approval Gates & Rollback Controls",
        "question": "What stops an AI workflow from silently issuing invoices, paying carriers, or emailing shippers?",
        "is_gate_factor": True,
        "target_phase": "Days 1-30",
        "remediation_action": (
            "Enforce Tier 0-3 approval gates (read-only autonomous, draft-only external comms, "
            "dual-control GL/settlement posting, dollar caps, and rollback)."
        ),
        "rubric": {
            "0": "No written approval tiers, or considering autonomous billing/dispatch writes without review",
            "3": "Informal supervisor spot checks after transactions have already posted",
            "7": "Draft-only AI mode requiring named human approval before external emails or billing",
            "10": "Enforced Tier 0-3 approval gates, dollar caps, dual control on GL/settlements, and deterministic rollback",
        },
    },
)

BLOCKING_GATES: Tuple[Dict[str, Any], ...] = (
    {
        "id": "GATE_DIRECT_LIVE_SQL_WRITE",
        "factor_id": "f02",
        "flag_key": "direct_llm_write_to_live_tms_sql",
        "pillar_id": "data_sql_integrity",
        "severity": "CRITICAL",
        "title": "Live TMS SQL Isolation Breach",
        "reason": (
            "AI or reporting workloads query or write directly against the live production TMS SQL database "
            "without SELECT-only read-replica isolation."
        ),
        "action": (
            "Provision a lag-monitored SQL read replica with SELECT-only credentials, statement timeouts, "
            "and curated read views before connecting any AI tool."
        ),
    },
    {
        "id": "GATE_PII_UNMASKED",
        "factor_id": "f07",
        "flag_key": "pii_unmasked_in_prompts",
        "pillar_id": "security_pii_access",
        "severity": "CRITICAL",
        "title": "Unmasked Driver & Shipper PII Exposure",
        "reason": (
            "Driver SSNs, CDL numbers, settlement bank accounts, or shipper NDA rates are exposed unredacted "
            "to external LLM prompts."
        ),
        "action": (
            "Deploy an automated PII redaction proxy, block unapproved public chatbots, and strip SSN, CDL, "
            "bank, and NDA rate fields prior to any model call."
        ),
    },
    {
        "id": "GATE_VENDOR_TRAINING_EXPOSURE",
        "factor_id": "f09",
        "flag_key": "vendor_trains_on_carrier_data",
        "pillar_id": "security_pii_access",
        "severity": "CRITICAL",
        "title": "Unprotected Vendor AI Training Rights",
        "reason": (
            "Vendor agreements lack binding zero-training addenda, data export guarantees, or immutable "
            "internal prompt and action audit logs."
        ),
        "action": (
            "Execute a written zero-training and carrier data-ownership addendum, verify raw SQL/API export rights, "
            "and enable immutable internal AI audit logging."
        ),
    },
    {
        "id": "GATE_UNRECONCILED_GL",
        "factor_id": "f10",
        "flag_key": "unreconciled_gl_subledger",
        "pillar_id": "financial_gl_hitl",
        "severity": "CRITICAL",
        "title": "Unreconciled TMS-to-GL Subledger",
        "reason": (
            "TMS freight invoices, fuel card deductions, and driver settlements rely on manual month-end "
            "spreadsheets and plug journal entries."
        ),
        "action": (
            "Establish automated daily or weekly TMS-to-GL subledger reconciliation with validated "
            "chart-of-accounts mapping before any billing AI rollout."
        ),
    },
    {
        "id": "GATE_AUTONOMOUS_FINANCIAL_WRITE",
        "factor_id": "f12",
        "flag_key": "autonomous_billing_or_dispatch_writes",
        "pillar_id": "financial_gl_hitl",
        "severity": "CRITICAL",
        "title": "Missing Human-in-the-Loop Financial Guardrails",
        "reason": (
            "No enforced approval tiers prevent autonomous AI workflows from posting GL entries, "
            "issuing carrier payouts, or emailing shippers without human sign-off."
        ),
        "action": (
            "Enforce Tier 0-3 approval gates (read-only autonomous, draft-only external comms, "
            "dual-control GL/settlement posting, and deterministic rollback)."
        ),
    },
)

PILLAR_BY_ID: Dict[str, Dict[str, Any]] = {p["id"]: p for p in PILLARS}
FACTOR_BY_ID: Dict[str, Dict[str, Any]] = {f["id"]: f for f in FACTORS}
VALID_FLAG_KEYS = {g["flag_key"] for g in BLOCKING_GATES}
PROFILE_ID_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{1,63}$")


def round_div_2dp(numerator: int, denominator: int) -> float:
    """Exact non-negative integer ratio rounded half-up to 2 decimal places."""
    if (
        isinstance(numerator, bool)
        or isinstance(denominator, bool)
        or not isinstance(numerator, int)
        or not isinstance(denominator, int)
        or denominator <= 0
    ):
        raise ValueError(
            "round_div_2dp requires non-negative integer numerator and positive integer denominator"
        )
    if numerator < 0:
        raise ValueError("round_div_2dp requires non-negative numerator")
    return ((numerator * 200 + denominator) // (2 * denominator)) / 100.0


def validate_assessment_input(assessment: Any) -> Dict[str, Any]:
    """Validate raw fleet assessment payload against the 12-Factor schema rules."""
    errors: List[str] = []
    if not isinstance(assessment, dict):
        return {"valid": False, "errors": ["Assessment payload must be a JSON object."]}

    profile_id = assessment.get("profile_id")
    if not isinstance(profile_id, str) or not PROFILE_ID_RE.match(profile_id):
        errors.append("profile_id must be a lowercase slug matching ^[a-z0-9][a-z0-9_-]{1,63}$.")

    org_name = assessment.get("organization_name")
    if not isinstance(org_name, str) or len(org_name.strip()) < 2:
        errors.append("organization_name must be a non-empty string (min 2 chars).")

    factors = assessment.get("factors")
    if not isinstance(factors, dict):
        errors.append("factors must be an object containing integer scores f01 through f12.")
    else:
        for factor in FACTORS:
            fid = factor["id"]
            if fid not in factors:
                errors.append(f"Missing required factor: {fid}")
                continue
            val = factors[fid]
            if isinstance(val, bool) or not isinstance(val, int) or val < 0 or val > 10:
                errors.append(
                    f"Factor {fid} must be an integer between 0 and 10 (got {json.dumps(val)})."
                )
        for key in factors.keys():
            if key not in FACTOR_BY_ID:
                errors.append(f"Unknown factor key: {key}")

    if "gate_flags" in assessment and assessment["gate_flags"] is not None:
        gate_flags = assessment["gate_flags"]
        if not isinstance(gate_flags, dict):
            errors.append("gate_flags must be an object of boolean flags when provided.")
        else:
            for key, val in gate_flags.items():
                if key not in VALID_FLAG_KEYS:
                    errors.append(f"Unknown gate_flag key: {key}")
                elif not isinstance(val, bool):
                    errors.append(f"gate_flags.{key} must be a boolean (got {json.dumps(val)}).")

    return {"valid": len(errors) == 0, "errors": errors}


def evaluate_assessment(assessment: Dict[str, Any]) -> Dict[str, Any]:
    """Evaluate a 12-Factor Freight AI Governance assessment profile."""
    validation = validate_assessment_input(assessment)
    if not validation["valid"]:
        raise ValueError(f"Invalid assessment profile: {'; '.join(validation['errors'])}")

    factors_input: Dict[str, int] = assessment["factors"]
    flags_input: Dict[str, bool] = assessment.get("gate_flags") or {}

    pillar_results: List[Dict[str, Any]] = []
    total_raw_points = 0
    composite_numerator = 0

    for idx, pillar in enumerate(PILLARS):
        pillar_raw = sum(factors_input[fid] for fid in pillar["factor_ids"])
        total_raw_points += pillar_raw
        composite_numerator += pillar_raw * pillar["weight"]

        pillar_score = round_div_2dp(pillar_raw * 100, pillar["max_raw_points"])
        weighted_contribution = round_div_2dp(pillar_raw * pillar["weight"], pillar["max_raw_points"])

        pillar_results.append(
            {
                "id": pillar["id"],
                "name": pillar["name"],
                "weight_pct": pillar["weight"],
                "raw_points": pillar_raw,
                "max_raw_points": pillar["max_raw_points"],
                "score": pillar_score,
                "weighted_contribution": weighted_contribution,
                "meets_pilot_floor": pillar_score >= 70.0,
                "_order": idx,
            }
        )

    composite_score = round_div_2dp(composite_numerator, 30)
    min_pillar_score = min(p["score"] for p in pillar_results)

    sorted_weakest = sorted(
        pillar_results, key=lambda p: (p["score"], -p["weight_pct"], p["_order"])
    )
    sorted_strongest = sorted(
        pillar_results, key=lambda p: (-p["score"], -p["weight_pct"], p["_order"])
    )

    weakest_pillar = {
        "id": sorted_weakest[0]["id"],
        "name": sorted_weakest[0]["name"],
        "score": sorted_weakest[0]["score"],
    }
    strongest_pillar = {
        "id": sorted_strongest[0]["id"],
        "name": sorted_strongest[0]["name"],
        "score": sorted_strongest[0]["score"],
    }

    clean_pillars = [
        {k: v for k, v in p.items() if k != "_order"} for p in pillar_results
    ]

    triggered_gates: List[Dict[str, Any]] = []
    gated_factor_ids = set()

    for gate in BLOCKING_GATES:
        factor_score = factors_input[gate["factor_id"]]
        flag_tripped = flags_input.get(gate["flag_key"]) is True
        score_tripped = factor_score == 0
        if score_tripped or flag_tripped:
            trigger_sources: List[str] = []
            if score_tripped:
                trigger_sources.append(f"factor:{gate['factor_id']}=0")
            if flag_tripped:
                trigger_sources.append(f"flag:{gate['flag_key']}=true")
            triggered_gates.append(
                {
                    "id": gate["id"],
                    "severity": gate["severity"],
                    "title": gate["title"],
                    "factor_id": gate["factor_id"],
                    "pillar_id": gate["pillar_id"],
                    "trigger_sources": trigger_sources,
                    "reason": gate["reason"],
                    "remediation_action": gate["action"],
                }
            )
            gated_factor_ids.add(gate["factor_id"])

    if composite_score >= 80.0 and min_pillar_score >= 70.0:
        uncapped_tier = TIERS["PRODUCTION_READY"]
    elif composite_score >= 60.0:
        uncapped_tier = TIERS["TARGETED_REMEDIATION"]
    else:
        uncapped_tier = TIERS["FOUNDATION_REQUIRED"]

    gate_hold_active = len(triggered_gates) > 0
    final_tier = TIERS["PILOT_HOLD"] if gate_hold_active else uncapped_tier

    factor_breakdown: List[Dict[str, Any]] = []
    for factor in FACTORS:
        score = factors_input[factor["id"]]
        pillar = PILLAR_BY_ID[factor["pillar_id"]]
        potential_gain = round_div_2dp((10 - score) * pillar["weight"], pillar["max_raw_points"])
        status = "PASS" if score >= 7 else ("ATTENTION" if score >= 4 else "DEFICIENT")
        factor_breakdown.append(
            {
                "id": factor["id"],
                "name": factor["name"],
                "pillar_id": factor["pillar_id"],
                "score": score,
                "max_score": 10,
                "status": status,
                "is_gate_factor": factor["is_gate_factor"],
                "gate_triggered": factor["id"] in gated_factor_ids,
                "potential_composite_gain": potential_gain,
            }
        )

    roadmap: List[Dict[str, Any]] = []
    roadmap_added_factors = set()

    # P0: All triggered critical blocking gates first (Days 1-30)
    for gate in triggered_gates:
        factor = FACTOR_BY_ID[gate["factor_id"]]
        pillar = PILLAR_BY_ID[gate["pillar_id"]]
        score = factors_input[gate["factor_id"]]
        roadmap.append(
            {
                "priority": "P0",
                "phase": "Days 1-30: Critical Gate Closure & Security Containment",
                "code": gate["id"],
                "factor_id": gate["factor_id"],
                "pillar_id": gate["pillar_id"],
                "title": gate["title"],
                "current_score": score,
                "potential_composite_gain": round_div_2dp(
                    (10 - score) * pillar["weight"], pillar["max_raw_points"]
                ),
                "blocking_gate": True,
                "action": gate["remediation_action"],
            }
        )
        roadmap_added_factors.add(factor["id"])

    # P0 secondary: non-gate Days 1-30 security/governance factors scoring <= 3
    p0_secondary = []
    for f in FACTORS:
        if f["id"] not in roadmap_added_factors and f["target_phase"] == "Days 1-30" and factors_input[f["id"]] <= 3:
            pillar = PILLAR_BY_ID[f["pillar_id"]]
            score = factors_input[f["id"]]
            p0_secondary.append(
                {
                    "priority": "P0",
                    "phase": "Days 1-30: Critical Gate Closure & Security Containment",
                    "code": f"REMEDIATE_{f['id'].upper()}",
                    "factor_id": f["id"],
                    "pillar_id": f["pillar_id"],
                    "title": f["name"],
                    "current_score": score,
                    "potential_composite_gain": round_div_2dp(
                        (10 - score) * pillar["weight"], pillar["max_raw_points"]
                    ),
                    "blocking_gate": False,
                    "action": f["remediation_action"],
                }
            )
    p0_secondary.sort(key=lambda item: (-item["potential_composite_gain"], item["factor_id"]))
    for item in p0_secondary:
        roadmap.append(item)
        roadmap_added_factors.add(item["factor_id"])

    # P1: Remaining factors scoring < 7 (Days 31-60)
    p1_items = []
    for f in FACTORS:
        if f["id"] not in roadmap_added_factors and factors_input[f["id"]] < 7:
            pillar = PILLAR_BY_ID[f["pillar_id"]]
            score = factors_input[f["id"]]
            p1_items.append(
                {
                    "priority": "P1",
                    "phase": "Days 31-60: Core TMS Data, EDI & Telemetry Normalization",
                    "code": f"REMEDIATE_{f['id'].upper()}",
                    "factor_id": f["id"],
                    "pillar_id": f["pillar_id"],
                    "title": f["name"],
                    "current_score": score,
                    "potential_composite_gain": round_div_2dp(
                        (10 - score) * pillar["weight"], pillar["max_raw_points"]
                    ),
                    "blocking_gate": False,
                    "action": f["remediation_action"],
                }
            )
    p1_items.sort(key=lambda item: (-item["potential_composite_gain"], item["factor_id"]))
    for item in p1_items:
        roadmap.append(item)
        roadmap_added_factors.add(item["factor_id"])

    # P2: Hardening items scoring 7..9 (Days 61-90)
    p2_items = []
    for f in FACTORS:
        if f["id"] not in roadmap_added_factors and factors_input[f["id"]] < 10:
            pillar = PILLAR_BY_ID[f["pillar_id"]]
            score = factors_input[f["id"]]
            p2_items.append(
                {
                    "priority": "P2",
                    "phase": "Days 61-90: Hardening & Scoped Single-Workflow Pilot",
                    "code": f"OPTIMIZE_{f['id'].upper()}",
                    "factor_id": f["id"],
                    "pillar_id": f["pillar_id"],
                    "title": f["name"],
                    "current_score": score,
                    "potential_composite_gain": round_div_2dp(
                        (10 - score) * pillar["weight"], pillar["max_raw_points"]
                    ),
                    "blocking_gate": False,
                    "action": f["remediation_action"],
                }
            )
    p2_items.sort(key=lambda item: (-item["potential_composite_gain"], item["factor_id"]))
    for item in p2_items:
        roadmap.append(item)
        roadmap_added_factors.add(item["factor_id"])

    if final_tier == TIERS["PILOT_HOLD"]:
        recommended_pilot_scope = (
            "Read-only offline sandbox only. Resolve all P0 critical blocking gates "
            "before connecting any live TMS, EDI, or accounting workflow."
        )
    elif final_tier == TIERS["FOUNDATION_REQUIRED"]:
        recommended_pilot_scope = (
            "Internal read-replica analytics and data cleanup only. Complete Days 1-60 "
            "normalization before launching a production AI pilot."
        )
    elif final_tier == TIERS["TARGETED_REMEDIATION"]:
        recommended_pilot_scope = (
            f"Draft-only, human-approved single-workflow pilot anchored on strongest pillar "
            f"({strongest_pillar['name']}) while closing P1 gaps."
        )
    else:
        recommended_pilot_scope = (
            f"Approved for controlled production AI pilot with Tier 0-3 HITL approval gates, "
            f"starting on strongest pillar ({strongest_pillar['name']})."
        )

    return {
        "engine_version": ENGINE_VERSION,
        "methodology": METHODOLOGY,
        "profile_id": assessment["profile_id"],
        "organization_name": assessment["organization_name"],
        "assessment_date": assessment.get("assessment_date") or None,
        "composite_score": composite_score,
        "raw_points": total_raw_points,
        "max_raw_points": 120,
        "tier": final_tier,
        "uncapped_tier": uncapped_tier,
        "gate_hold_active": gate_hold_active,
        "blocking_gate_count": len(triggered_gates),
        "blocking_gates": triggered_gates,
        "weakest_pillar": weakest_pillar,
        "strongest_pillar": strongest_pillar,
        "pillars": clean_pillars,
        "factors": factor_breakdown,
        "remediation_roadmap": roadmap,
        "recommended_pilot_scope": recommended_pilot_scope,
    }


def format_text_report(result: Dict[str, Any]) -> str:
    """Render a concise human-readable terminal report matching Node.js formatting."""
    lines: List[str] = []
    lines.append("========================================================================")
    lines.append(
        f"Strong Tower Consulting | 12-Factor Freight AI Governance Audit v{result['engine_version']}"
    )
    lines.append("========================================================================")
    lines.append(f"Profile:         {result['organization_name']} ({result['profile_id']})")
    lines.append(
        f"Composite Score: {result['composite_score']:.2f} / 100.00 "
        f"({result['raw_points']} / {result['max_raw_points']} raw pts)"
    )
    hold_suffix = (
        f" (Gate Hold Override; Uncapped: {result['uncapped_tier']})"
        if result["gate_hold_active"]
        else ""
    )
    lines.append(f"Readiness Tier:  {result['tier']}{hold_suffix}")
    lines.append(f"Blocking Gates:  {result['blocking_gate_count']}")
    lines.append(
        f"Weakest Pillar:  {result['weakest_pillar']['name']} ({result['weakest_pillar']['score']:.2f}%)"
    )
    lines.append(
        f"Strongest Pillar: {result['strongest_pillar']['name']} ({result['strongest_pillar']['score']:.2f}%)"
    )
    lines.append("")
    lines.append("Weighted Pillars:")
    for p in result["pillars"]:
        lines.append(
            f"  - {p['name']} ({p['weight_pct']}%): {p['score']:.2f}% "
            f"[{p['raw_points']}/{p['max_raw_points']} pts | +{p['weighted_contribution']:.2f} weighted]"
        )
    if result["blocking_gates"]:
        lines.append("")
        lines.append("CRITICAL BLOCKING GATES:")
        for g in result["blocking_gates"]:
            lines.append(
                f"  [CRITICAL] {g['id']}: {g['title']} ({', '.join(g['trigger_sources'])})"
            )
            lines.append(f"             Reason: {g['reason']}")
    lines.append("")
    lines.append(f"Prioritized Remediation Roadmap ({len(result['remediation_roadmap'])} items):")
    for item in result["remediation_roadmap"][:8]:
        lines.append(
            f"  [{item['priority']}] {item['factor_id'].upper()} "
            f"({item['current_score']}/10, +{item['potential_composite_gain']:.2f} pts): {item['title']}"
        )
        lines.append(f"       -> {item['action']}")
    lines.append("")
    lines.append(f"Recommended Scope: {result['recommended_pilot_scope']}")
    lines.append("Advisory Reference: https://strongtoweronline.com/ai-consulting")
    return "\n".join(lines)


def load_profile_from_file(file_path: str | Path) -> Dict[str, Any]:
    return json.loads(Path(file_path).read_text(encoding="utf-8"))


def _read_json_input(target: str) -> Any:
    if target == "-":
        return json.loads(sys.stdin.read())
    return load_profile_from_file(target)


def _print_usage() -> None:
    print(
        """freight-ai-gov-py (Strong Tower Consulting 12-Factor Freight AI Governance CLI)

Commands:
  score <file.json|-> [--json] [--strict]   Score a fleet assessment profile
  batch <dir> [--json]                      Score all *.json profiles in a directory
  validate <file.json|->                    Validate a profile against schema rules
  factors [--json]                          List the 4 pillars and 12 governance factors

Exit Codes:
  0  Success
  1  Validation, I/O, or CLI usage error
  2  Strict mode failure (Pilot Hold or Foundation Required)
"""
    )


def main(argv: Optional[List[str]] = None) -> int:
    args = sys.argv[1:] if argv is None else argv
    if not args or "-h" in args or "--help" in args:
        _print_usage()
        return 0

    cmd = args[0]
    as_json = "--json" in args
    strict = "--strict" in args
    positional = [a for a in args[1:] if not a.startswith("--") or a == "-"]

    try:
        if cmd == "factors":
            payload = {"pillars": list(PILLARS), "factors": list(FACTORS)}
            if as_json:
                print(json.dumps(payload, indent=2))
            else:
                for p in PILLARS:
                    print(f"\n[{p['id']}] {p['name']} (Weight: {p['weight']}%)")
                    for f in FACTORS:
                        if f["pillar_id"] == p["id"]:
                            suffix = " [CRITICAL GATE]" if f["is_gate_factor"] else ""
                            print(f"  - {f['id'].upper()}: {f['name']}{suffix}")
            return 0

        if cmd == "validate":
            if len(positional) < 1:
                print("Error: validate requires a file path or '-' for stdin.", file=sys.stderr)
                return 1
            data = _read_json_input(positional[0])
            res = validate_assessment_input(data)
            if as_json:
                print(json.dumps(res, indent=2))
            elif res["valid"]:
                print(f"VALID: {data['profile_id']} ({data['organization_name']})")
            else:
                print("INVALID:\n- " + "\n- ".join(res["errors"]), file=sys.stderr)
            return 0 if res["valid"] else 1

        if cmd == "score":
            if len(positional) < 1:
                print("Error: score requires a file path or '-' for stdin.", file=sys.stderr)
                return 1
            data = _read_json_input(positional[0])
            result = evaluate_assessment(data)
            if as_json:
                print(json.dumps(result, indent=2))
            else:
                print(format_text_report(result))
            if strict and result["tier"] in (
                TIERS["PILOT_HOLD"],
                TIERS["FOUNDATION_REQUIRED"],
            ):
                return 2
            return 0

        if cmd == "batch":
            if len(positional) < 1:
                print("Error: batch requires a directory path.", file=sys.stderr)
                return 1
            directory = Path(positional[0])
            files = sorted(directory.glob("*.json"))
            results = [evaluate_assessment(load_profile_from_file(fp)) for fp in files]
            if as_json:
                print(json.dumps(results, indent=2))
            else:
                for r in results:
                    print(
                        f"{r['profile_id']:<28} | {r['composite_score']:6.2f} / 100 | "
                        f"{r['tier']:<20} | Gates: {r['blocking_gate_count']}"
                    )
            return 0

        print(f"Unknown command: {cmd}", file=sys.stderr)
        _print_usage()
        return 1
    except Exception as exc:  # noqa: BLE001
        print(f"Error: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
