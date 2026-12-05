/**
 * Strong Tower Consulting 12-Factor Freight AI Governance & TMS Data-Readiness Scoring Engine
 * Zero-dependency ESM module (Node.js >= 18)
 *
 * Copyright (c) 2026 Strong Tower Consulting, LLC (Forest City, Iowa | Est. July 29, 2008)
 * Canonical Advisory: https://strongtoweronline.com/ai-consulting
 * Interactive Scorecard: https://strongtoweronline.com/calculators/freight-ai-governance-scorecard
 * License: MIT
 */

import fs from "node:fs";

export const ENGINE_VERSION = "1.0.0";
export const METHODOLOGY =
  "Strong Tower Consulting 12-Factor Freight AI Governance & TMS Data-Readiness Framework";

export const TIERS = Object.freeze({
  PRODUCTION_READY: "Production-Ready",
  TARGETED_REMEDIATION: "Targeted Remediation",
  FOUNDATION_REQUIRED: "Foundation Required",
  PILOT_HOLD: "Pilot Hold",
});

export const PILLARS = Object.freeze([
  Object.freeze({
    id: "data_sql_integrity",
    name: "Data & SQL Integrity",
    weight: 30,
    max_raw_points: 30,
    factor_ids: Object.freeze(["f01", "f02", "f03"]),
  }),
  Object.freeze({
    id: "telemetry_edi_hygiene",
    name: "Operational Telemetry & EDI Hygiene",
    weight: 25,
    max_raw_points: 30,
    factor_ids: Object.freeze(["f04", "f05", "f06"]),
  }),
  Object.freeze({
    id: "security_pii_access",
    name: "Security, PII & Access Control",
    weight: 25,
    max_raw_points: 30,
    factor_ids: Object.freeze(["f07", "f08", "f09"]),
  }),
  Object.freeze({
    id: "financial_gl_hitl",
    name: "Financial GL Reconciliation & Human-in-the-Loop Controls",
    weight: 20,
    max_raw_points: 30,
    factor_ids: Object.freeze(["f10", "f11", "f12"]),
  }),
]);

export const FACTORS = Object.freeze([
  Object.freeze({
    id: "f01",
    pillar_id: "data_sql_integrity",
    name: "Relational TMS Schema & Key Normalization",
    question: "Are orders, stops, legs, drivers, equipment, and invoices linked by enforced SQL keys?",
    is_gate_factor: false,
    target_phase: "Days 31-60",
    remediation_action:
      "Normalize customer, location, stop, and equipment master tables; enforce foreign keys and retire free-text note fields for operational attributes.",
    rubric: Object.freeze({
      "0": "Spreadsheets, Access/FoxPro, or undocumented flat tables with orphan load IDs",
      "3": "Legacy SQL database with duplicate customer/location keys and free-text notes",
      "7": "Normalized SQL Server/MySQL/PostgreSQL schema with minor legacy exceptions",
      "10": "Documented normalized SQL schema with enforced keys and maintained data dictionary",
    }),
  }),
  Object.freeze({
    id: "f02",
    pillar_id: "data_sql_integrity",
    name: "Read-Replica Isolation & Query Governance",
    question: "Where do analytics, exports, and AI reads run relative to the live dispatch database?",
    is_gate_factor: true,
    target_phase: "Days 1-30",
    remediation_action:
      "Provision a lag-monitored SQL read replica with SELECT-only credentials, query timeouts, and curated read views isolated from live dispatch.",
    rubric: Object.freeze({
      "0": "Reports or AI tools query or write directly against the live dispatch SQL database",
      "3": "Manual CSV exports or ad-hoc nightly database dumps",
      "7": "Dedicated read replica with SELECT-only credentials and query timeouts",
      "10": "Lag-monitored read replica plus curated warehouse views and row-count checks",
    }),
  }),
  Object.freeze({
    id: "f03",
    pillar_id: "data_sql_integrity",
    name: "Single-Source Linehaul Tariff & Weekly DOE Fuel Peg Matrix",
    question: "Does one authoritative rating engine drive quotes, EDI 210 invoices, and customer audits?",
    is_gate_factor: false,
    target_phase: "Days 31-60",
    remediation_action:
      "Consolidate duplicate rate spreadsheets into version-controlled TMS linehaul matrices with automated weekly EIA/DOE diesel peg updates.",
    rubric: Object.freeze({
      "0": "Rates live in scattered spreadsheets/emails; clerks key linehaul and FSC per load",
      "3": "TMS tariffs exist, but duplicate customer tables and manual Monday fuel updates cause overrides",
      "7": "Centralized TMS linehaul and EIA diesel peg tables with effective dates on major accounts",
      "10": "Single versioned rating matrix with automated weekly DOE peg sync and zero duplicate schedules",
    }),
  }),
  Object.freeze({
    id: "f04",
    pillar_id: "telemetry_edi_hygiene",
    name: "EDI 204/990/214/210 Exception & 997 Hygiene",
    question: "How reliably do X12 tenders, status updates, and freight invoices clear trading partner maps?",
    is_gate_factor: false,
    target_phase: "Days 31-60",
    remediation_action:
      "Automate X12 997/824 functional acknowledgment reconciliation, version trading partner maps, and drive monthly EDI exception rates under 1%.",
    rubric: Object.freeze({
      "0": "Email/PDF tenders rekeyed manually, or EDI maps break weekly without 997 tracking",
      "3": "Core EDI live, but 5%+ monthly rejects require clerks to patch segments manually",
      "7": "Standardized 204/214/210 maps with 997 alerts and 1% to 5% exception rate",
      "10": "Automated 997/824 reconciliation, versioned partner maps, and under 1% reject rate",
    }),
  }),
  Object.freeze({
    id: "f05",
    pillar_id: "telemetry_edi_hygiene",
    name: "BOL/POD Imaging Latency & OCR Verification",
    question: "How quickly are signed BOLs, PODs, and lumper receipts indexed to the exact stop?",
    is_gate_factor: false,
    target_phase: "Days 31-60",
    remediation_action:
      "Deploy sub-hour mobile POD capture tied to stop keys with confidence-threshold OCR extraction and clerk exception review queues.",
    rubric: Object.freeze({
      "0": "Paper trip packs or email PDFs arrive 3+ days late with manual file naming",
      "3": "Mobile scan images arrive in 1 to 3 days and clerks retype dates and totals",
      "7": "Same-day indexed imaging tied to order/stop keys with exception queues",
      "10": "Sub-hour mobile capture, OCR extraction with confidence thresholds, and clerk review",
    }),
  }),
  Object.freeze({
    id: "f06",
    pillar_id: "telemetry_edi_hygiene",
    name: "ELD GPS/HOS p95 Latency & Yard Geofence Timestamp Completeness",
    question: "Are ELD GPS/HOS feeds sub-minute and yard geofence arrival/departure stamps audited?",
    is_gate_factor: false,
    target_phase: "Days 31-60",
    remediation_action:
      "Stream sub-minute ELD/HOS webhooks storing device event time separately from ingest time and draw polygon geofences on top shipper yards.",
    rubric: Object.freeze({
      "0": "No live ELD/HOS TMS integration, or pings slower than 15 minutes with under 70% paired stop times",
      "3": "5 to 15 minute polling with default circle geofences and 70% to 85% paired stop times",
      "7": "1 to 5 minute GPS/HOS polling with customer-tuned geofences and 85% to 97% paired stop times",
      "10": "Sub-minute webhook stream (device vs. ingest time) and drawn yard polygons with 97%+ paired timestamps",
    }),
  }),
  Object.freeze({
    id: "f07",
    pillar_id: "security_pii_access",
    name: "Driver/Shipper PII Masking & Prompt Redaction",
    question: "Are driver SSNs, CDLs, banking details, and shipper NDA rates scrubbed before AI access?",
    is_gate_factor: true,
    target_phase: "Days 1-30",
    remediation_action:
      "Enforce an automated PII redaction gateway stripping driver SSNs, CDL numbers, settlement bank info, and confidential shipper rates prior to model calls.",
    rubric: Object.freeze({
      "0": "No AI usage policy; staff paste unredacted driver/customer PII or NDA rates into public chatbots",
      "3": "Written policy exists, but no technical PII scrubbing or DLP enforcement on prompts",
      "7": "Approved private AI endpoints with manual redaction SOPs and outbound DLP monitoring",
      "10": "Automated PII redaction proxy, tokenized sensitive columns, and blocked consumer LLM egress",
    }),
  }),
  Object.freeze({
    id: "f08",
    pillar_id: "security_pii_access",
    name: "Least-Privilege RBAC, MFA & NMFTA Anti-Spoofing Controls",
    question: "Are MFA, role-based TMS permissions, segmented API keys, and NMFTA anti-spoofing enforced?",
    is_gate_factor: false,
    target_phase: "Days 1-30",
    remediation_action:
      "Eliminate shared dispatch logins, enforce phishing-resistant MFA, scope service tokens to least-privilege roles, and apply NMFTA carrier verification.",
    rubric: Object.freeze({
      "0": "Shared dispatch logins, no MFA, and broad admin API credentials across integrations",
      "3": "Individual logins exist, but MFA gaps and overly broad TMS/API permissions persist",
      "7": "Enforced MFA, role-based TMS permissions, and NMFTA carrier-verification checks",
      "10": "Strict least-privilege RBAC, segmented API keys, enforced MFA, and NMFTA anti-spoofing workflows",
    }),
  }),
  Object.freeze({
    id: "f09",
    pillar_id: "security_pii_access",
    name: "Vendor Zero-Training Terms, Data Ownership & Immutable Audit Logs",
    question: "Do vendor contracts ban training on your freight rates and enforce immutable AI action logs?",
    is_gate_factor: true,
    target_phase: "Days 1-30",
    remediation_action:
      "Execute binding zero-training and carrier data-ownership contract addenda, verify SQL/API export rights, and store immutable prompt/action logs internally.",
    rubric: Object.freeze({
      "0": "Vendor AI training clauses unreviewed, unclear data export rights, and zero prompt/action logging",
      "3": "Export available on request, but vendor sub-processor and retention terms remain vague",
      "7": "Contract confirms carrier data ownership and zero-training terms with basic vendor logs",
      "10": "Signed zero-training addendum, documented API/SQL export rights, and immutable internal audit logs",
    }),
  }),
  Object.freeze({
    id: "f10",
    pillar_id: "financial_gl_hitl",
    name: "TMS-to-GL Invoice & Driver Settlement Reconciliation",
    question: "How cleanly do TMS freight bills, fuel card deductions, and driver settlements tie to the GL?",
    is_gate_factor: true,
    target_phase: "Days 1-30",
    remediation_action:
      "Implement automated daily TMS-to-GL posting with strict chart-of-accounts validation and zero-variance tie-out on AR invoices and AP settlements.",
    rubric: Object.freeze({
      "0": "Manual month-end spreadsheets and plug journal entries between TMS and accounting",
      "3": "Batch CSV exports to QuickBooks/Sage/NetSuite with recurring unmapped GL codes",
      "7": "API sync for AR invoices and AP settlements reconciled weekly with low variance",
      "10": "Automated daily TMS-to-GL posting with strict chart-of-accounts validation and zero-variance tie-out",
    }),
  }),
  Object.freeze({
    id: "f11",
    pillar_id: "financial_gl_hitl",
    name: "Structured Accessorial & Detention/Lumper Audit Trail",
    question: "Are contract free-time, detention, layover, and lumper rules structured and audited in the TMS?",
    is_gate_factor: false,
    target_phase: "Days 31-60",
    remediation_action:
      "Encode customer free-time, detention, layover, and lumper rules in structured TMS tables with incurred-to-billed variance auditing above 90%.",
    rubric: Object.freeze({
      "0": "Free-time rules sit in PDF contracts; share of unbilled detention and lumpers is unknown",
      "3": "Under 60% of incurred accessorials are logged against the stop before invoicing",
      "7": "Structured accessorial codes capturing 60% to 90% of incurred detention and lumpers",
      "10": "Contract free-time rules encoded per customer/stop with 90%+ incurred-to-billed audit trail",
    }),
  }),
  Object.freeze({
    id: "f12",
    pillar_id: "financial_gl_hitl",
    name: "Human-in-the-Loop Tier 0-3 Approval Gates & Rollback Controls",
    question: "What stops an AI workflow from silently issuing invoices, paying carriers, or emailing shippers?",
    is_gate_factor: true,
    target_phase: "Days 1-30",
    remediation_action:
      "Enforce Tier 0-3 approval gates (read-only autonomous, draft-only external comms, dual-control GL/settlement posting, dollar caps, and rollback).",
    rubric: Object.freeze({
      "0": "No written approval tiers, or considering autonomous billing/dispatch writes without review",
      "3": "Informal supervisor spot checks after transactions have already posted",
      "7": "Draft-only AI mode requiring named human approval before external emails or billing",
      "10": "Enforced Tier 0-3 approval gates, dollar caps, dual control on GL/settlements, and deterministic rollback",
    }),
  }),
]);

export const BLOCKING_GATES = Object.freeze([
  Object.freeze({
    id: "GATE_DIRECT_LIVE_SQL_WRITE",
    factor_id: "f02",
    flag_key: "direct_llm_write_to_live_tms_sql",
    pillar_id: "data_sql_integrity",
    severity: "CRITICAL",
    title: "Live TMS SQL Isolation Breach",
    reason:
      "AI or reporting workloads query or write directly against the live production TMS SQL database without SELECT-only read-replica isolation.",
    action:
      "Provision a lag-monitored SQL read replica with SELECT-only credentials, statement timeouts, and curated read views before connecting any AI tool.",
  }),
  Object.freeze({
    id: "GATE_PII_UNMASKED",
    factor_id: "f07",
    flag_key: "pii_unmasked_in_prompts",
    pillar_id: "security_pii_access",
    severity: "CRITICAL",
    title: "Unmasked Driver & Shipper PII Exposure",
    reason:
      "Driver SSNs, CDL numbers, settlement bank accounts, or shipper NDA rates are exposed unredacted to external LLM prompts.",
    action:
      "Deploy an automated PII redaction proxy, block unapproved public chatbots, and strip SSN, CDL, bank, and NDA rate fields prior to any model call.",
  }),
  Object.freeze({
    id: "GATE_VENDOR_TRAINING_EXPOSURE",
    factor_id: "f09",
    flag_key: "vendor_trains_on_carrier_data",
    pillar_id: "security_pii_access",
    severity: "CRITICAL",
    title: "Unprotected Vendor AI Training Rights",
    reason:
      "Vendor agreements lack binding zero-training addenda, data export guarantees, or immutable internal prompt and action audit logs.",
    action:
      "Execute a written zero-training and carrier data-ownership addendum, verify raw SQL/API export rights, and enable immutable internal AI audit logging.",
  }),
  Object.freeze({
    id: "GATE_UNRECONCILED_GL",
    factor_id: "f10",
    flag_key: "unreconciled_gl_subledger",
    pillar_id: "financial_gl_hitl",
    severity: "CRITICAL",
    title: "Unreconciled TMS-to-GL Subledger",
    reason:
      "TMS freight invoices, fuel card deductions, and driver settlements rely on manual month-end spreadsheets and plug journal entries.",
    action:
      "Establish automated daily or weekly TMS-to-GL subledger reconciliation with validated chart-of-accounts mapping before any billing AI rollout.",
  }),
  Object.freeze({
    id: "GATE_AUTONOMOUS_FINANCIAL_WRITE",
    factor_id: "f12",
    flag_key: "autonomous_billing_or_dispatch_writes",
    pillar_id: "financial_gl_hitl",
    severity: "CRITICAL",
    title: "Missing Human-in-the-Loop Financial Guardrails",
    reason:
      "No enforced approval tiers prevent autonomous AI workflows from posting GL entries, issuing carrier payouts, or emailing shippers without human sign-off.",
    action:
      "Enforce Tier 0-3 approval gates (read-only autonomous, draft-only external comms, dual-control GL/settlement posting, and deterministic rollback).",
  }),
]);

const PILLAR_BY_ID = Object.fromEntries(PILLARS.map((p) => [p.id, p]));
const FACTOR_BY_ID = Object.fromEntries(FACTORS.map((f) => [f.id, f]));
const VALID_FLAG_KEYS = new Set(BLOCKING_GATES.map((g) => g.flag_key));

/**
 * Exact non-negative integer ratio rounded half-up to 2 decimal places.
 * Guarantees 100% numeric parity across Node.js, Python, and browser JS.
 */
export function roundDiv2dp(numerator, denominator) {
  if (!Number.isInteger(numerator) || !Number.isInteger(denominator) || denominator <= 0) {
    throw new RangeError("roundDiv2dp requires non-negative integer numerator and positive integer denominator");
  }
  if (numerator < 0) {
    throw new RangeError("roundDiv2dp requires non-negative numerator");
  }
  return Math.floor((numerator * 200 + denominator) / (2 * denominator)) / 100;
}

/**
 * Validate raw fleet assessment payload against the 12-Factor schema rules.
 */
export function validateAssessmentInput(assessment) {
  const errors = [];
  if (!assessment || typeof assessment !== "object" || Array.isArray(assessment)) {
    return { valid: false, errors: ["Assessment payload must be a JSON object."] };
  }

  if (typeof assessment.profile_id !== "string" || !/^[a-z0-9][a-z0-9_-]{1,63}$/.test(assessment.profile_id)) {
    errors.push("profile_id must be a lowercase slug matching ^[a-z0-9][a-z0-9_-]{1,63}$.");
  }
  if (typeof assessment.organization_name !== "string" || assessment.organization_name.trim().length < 2) {
    errors.push("organization_name must be a non-empty string (min 2 chars).");
  }

  if (!assessment.factors || typeof assessment.factors !== "object" || Array.isArray(assessment.factors)) {
    errors.push("factors must be an object containing integer scores f01 through f12.");
  } else {
    const providedKeys = Object.keys(assessment.factors);
    for (const factor of FACTORS) {
      if (!(factor.id in assessment.factors)) {
        errors.push(`Missing required factor: ${factor.id}`);
        continue;
      }
      const val = assessment.factors[factor.id];
      if (typeof val !== "number" || !Number.isInteger(val) || val < 0 || val > 10) {
        errors.push(`Factor ${factor.id} must be an integer between 0 and 10 (got ${JSON.stringify(val)}).`);
      }
    }
    for (const key of providedKeys) {
      if (!(key in FACTOR_BY_ID)) {
        errors.push(`Unknown factor key: ${key}`);
      }
    }
  }

  if (assessment.gate_flags !== undefined) {
    if (!assessment.gate_flags || typeof assessment.gate_flags !== "object" || Array.isArray(assessment.gate_flags)) {
      errors.push("gate_flags must be an object of boolean flags when provided.");
    } else {
      for (const [key, val] of Object.entries(assessment.gate_flags)) {
        if (!VALID_FLAG_KEYS.has(key)) {
          errors.push(`Unknown gate_flag key: ${key}`);
        } else if (typeof val !== "boolean") {
          errors.push(`gate_flags.${key} must be a boolean (got ${JSON.stringify(val)}).`);
        }
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Evaluate a 12-Factor Freight AI Governance assessment profile.
 */
export function evaluateAssessment(assessment) {
  const validation = validateAssessmentInput(assessment);
  if (!validation.valid) {
    throw new Error(`Invalid assessment profile: ${validation.errors.join("; ")}`);
  }

  const factorsInput = assessment.factors;
  const flagsInput = assessment.gate_flags || {};

  const pillarResults = [];
  let totalRawPoints = 0;
  let compositeNumerator = 0;

  for (let idx = 0; idx < PILLARS.length; idx += 1) {
    const pillar = PILLARS[idx];
    let pillarRaw = 0;
    for (const fid of pillar.factor_ids) {
      pillarRaw += factorsInput[fid];
    }
    totalRawPoints += pillarRaw;
    compositeNumerator += pillarRaw * pillar.weight;

    const pillarScore = roundDiv2dp(pillarRaw * 100, pillar.max_raw_points);
    const weightedContribution = roundDiv2dp(pillarRaw * pillar.weight, pillar.max_raw_points);

    pillarResults.push({
      id: pillar.id,
      name: pillar.name,
      weight_pct: pillar.weight,
      raw_points: pillarRaw,
      max_raw_points: pillar.max_raw_points,
      score: pillarScore,
      weighted_contribution: weightedContribution,
      meets_pilot_floor: pillarScore >= 70.0,
      _order: idx,
    });
  }

  const compositeScore = roundDiv2dp(compositeNumerator, 30);
  const minPillarScore = Math.min(...pillarResults.map((p) => p.score));

  const sortedWeakest = [...pillarResults].sort((a, b) => {
    if (a.score !== b.score) return a.score - b.score;
    if (a.weight_pct !== b.weight_pct) return b.weight_pct - a.weight_pct;
    return a._order - b._order;
  });

  const sortedStrongest = [...pillarResults].sort((a, b) => {
    if (a.score !== b.score) return b.score - a.score;
    if (a.weight_pct !== b.weight_pct) return b.weight_pct - a.weight_pct;
    return a._order - b._order;
  });

  const weakestPillar = {
    id: sortedWeakest[0].id,
    name: sortedWeakest[0].name,
    score: sortedWeakest[0].score,
  };
  const strongestPillar = {
    id: sortedStrongest[0].id,
    name: sortedStrongest[0].name,
    score: sortedStrongest[0].score,
  };

  // Strip internal _order key from public pillar objects
  const cleanPillars = pillarResults.map(({ _order, ...rest }) => rest);

  // Evaluate 5 critical blocking gates
  const triggeredGates = [];
  const gatedFactorIds = new Set();

  for (const gate of BLOCKING_GATES) {
    const factorScore = factorsInput[gate.factor_id];
    const flagTripped = flagsInput[gate.flag_key] === true;
    const scoreTripped = factorScore === 0;
    if (scoreTripped || flagTripped) {
      const triggerSources = [];
      if (scoreTripped) triggerSources.push(`factor:${gate.factor_id}=0`);
      if (flagTripped) triggerSources.push(`flag:${gate.flag_key}=true`);
      triggeredGates.push({
        id: gate.id,
        severity: gate.severity,
        title: gate.title,
        factor_id: gate.factor_id,
        pillar_id: gate.pillar_id,
        trigger_sources: triggerSources,
        reason: gate.reason,
        remediation_action: gate.action,
      });
      gatedFactorIds.add(gate.factor_id);
    }
  }

  let uncappedTier;
  if (compositeScore >= 80.0 && minPillarScore >= 70.0) {
    uncappedTier = TIERS.PRODUCTION_READY;
  } else if (compositeScore >= 60.0) {
    uncappedTier = TIERS.TARGETED_REMEDIATION;
  } else {
    uncappedTier = TIERS.FOUNDATION_REQUIRED;
  }

  const gateHoldActive = triggeredGates.length > 0;
  const finalTier = gateHoldActive ? TIERS.PILOT_HOLD : uncappedTier;

  // Build factor breakdown
  const factorBreakdown = FACTORS.map((factor) => {
    const score = factorsInput[factor.id];
    const pillar = PILLAR_BY_ID[factor.pillar_id];
    const potentialGain = roundDiv2dp((10 - score) * pillar.weight, pillar.max_raw_points);
    const status = score >= 7 ? "PASS" : score >= 4 ? "ATTENTION" : "DEFICIENT";
    return {
      id: factor.id,
      name: factor.name,
      pillar_id: factor.pillar_id,
      score,
      max_score: 10,
      status,
      is_gate_factor: factor.is_gate_factor,
      gate_triggered: gatedFactorIds.has(factor.id),
      potential_composite_gain: potentialGain,
    };
  });

  // Build prioritized 90-day remediation roadmap
  const roadmap = [];
  const roadmapAddedFactors = new Set();

  // P0: All triggered critical blocking gates first (Days 1-30)
  for (const gate of triggeredGates) {
    const factor = FACTOR_BY_ID[gate.factor_id];
    const pillar = PILLAR_BY_ID[gate.pillar_id];
    const score = factorsInput[gate.factor_id];
    roadmap.push({
      priority: "P0",
      phase: "Days 1-30: Critical Gate Closure & Security Containment",
      code: gate.id,
      factor_id: gate.factor_id,
      pillar_id: gate.pillar_id,
      title: gate.title,
      current_score: score,
      potential_composite_gain: roundDiv2dp((10 - score) * pillar.weight, pillar.max_raw_points),
      blocking_gate: true,
      action: gate.remediation_action,
    });
    roadmapAddedFactors.add(factor.id);
  }

  // P0 (non-gate Days 1-30 security/governance factors scoring <= 3)
  const p0Secondary = FACTORS.filter(
    (f) => !roadmapAddedFactors.has(f.id) && f.target_phase === "Days 1-30" && factorsInput[f.id] <= 3
  )
    .map((f) => {
      const pillar = PILLAR_BY_ID[f.pillar_id];
      const score = factorsInput[f.id];
      return {
        priority: "P0",
        phase: "Days 1-30: Critical Gate Closure & Security Containment",
        code: `REMEDIATE_${f.id.toUpperCase()}`,
        factor_id: f.id,
        pillar_id: f.pillar_id,
        title: f.name,
        current_score: score,
        potential_composite_gain: roundDiv2dp((10 - score) * pillar.weight, pillar.max_raw_points),
        blocking_gate: false,
        action: f.remediation_action,
      };
    })
    .sort((a, b) => b.potential_composite_gain - a.potential_composite_gain || a.factor_id.localeCompare(b.factor_id));

  for (const item of p0Secondary) {
    roadmap.push(item);
    roadmapAddedFactors.add(item.factor_id);
  }

  // P1: Any remaining factor scoring < 7 (Days 31-60)
  const p1Items = FACTORS.filter((f) => !roadmapAddedFactors.has(f.id) && factorsInput[f.id] < 7)
    .map((f) => {
      const pillar = PILLAR_BY_ID[f.pillar_id];
      const score = factorsInput[f.id];
      return {
        priority: "P1",
        phase: "Days 31-60: Core TMS Data, EDI & Telemetry Normalization",
        code: `REMEDIATE_${f.id.toUpperCase()}`,
        factor_id: f.id,
        pillar_id: f.pillar_id,
        title: f.name,
        current_score: score,
        potential_composite_gain: roundDiv2dp((10 - score) * pillar.weight, pillar.max_raw_points),
        blocking_gate: false,
        action: f.remediation_action,
      };
    })
    .sort((a, b) => b.potential_composite_gain - a.potential_composite_gain || a.factor_id.localeCompare(b.factor_id));

  for (const item of p1Items) {
    roadmap.push(item);
    roadmapAddedFactors.add(item.factor_id);
  }

  // P2: Hardening items scoring 7..9 (Days 61-90)
  const p2Items = FACTORS.filter((f) => !roadmapAddedFactors.has(f.id) && factorsInput[f.id] < 10)
    .map((f) => {
      const pillar = PILLAR_BY_ID[f.pillar_id];
      const score = factorsInput[f.id];
      return {
        priority: "P2",
        phase: "Days 61-90: Hardening & Scoped Single-Workflow Pilot",
        code: `OPTIMIZE_${f.id.toUpperCase()}`,
        factor_id: f.id,
        pillar_id: f.pillar_id,
        title: f.name,
        current_score: score,
        potential_composite_gain: roundDiv2dp((10 - score) * pillar.weight, pillar.max_raw_points),
        blocking_gate: false,
        action: f.remediation_action,
      };
    })
    .sort((a, b) => b.potential_composite_gain - a.potential_composite_gain || a.factor_id.localeCompare(b.factor_id));

  for (const item of p2Items) {
    roadmap.push(item);
    roadmapAddedFactors.add(item.factor_id);
  }

  let recommendedPilotScope;
  if (finalTier === TIERS.PILOT_HOLD) {
    recommendedPilotScope =
      "Read-only offline sandbox only. Resolve all P0 critical blocking gates before connecting any live TMS, EDI, or accounting workflow.";
  } else if (finalTier === TIERS.FOUNDATION_REQUIRED) {
    recommendedPilotScope =
      "Internal read-replica analytics and data cleanup only. Complete Days 1-60 normalization before launching a production AI pilot.";
  } else if (finalTier === TIERS.TARGETED_REMEDIATION) {
    recommendedPilotScope = `Draft-only, human-approved single-workflow pilot anchored on strongest pillar (${strongestPillar.name}) while closing P1 gaps.`;
  } else {
    recommendedPilotScope = `Approved for controlled production AI pilot with Tier 0-3 HITL approval gates, starting on strongest pillar (${strongestPillar.name}).`;
  }

  return {
    engine_version: ENGINE_VERSION,
    methodology: METHODOLOGY,
    profile_id: assessment.profile_id,
    organization_name: assessment.organization_name,
    assessment_date: assessment.assessment_date || null,
    composite_score: compositeScore,
    raw_points: totalRawPoints,
    max_raw_points: 120,
    tier: finalTier,
    uncapped_tier: uncappedTier,
    gate_hold_active: gateHoldActive,
    blocking_gate_count: triggeredGates.length,
    blocking_gates: triggeredGates,
    weakest_pillar: weakestPillar,
    strongest_pillar: strongestPillar,
    pillars: cleanPillars,
    factors: factorBreakdown,
    remediation_roadmap: roadmap,
    recommended_pilot_scope: recommendedPilotScope,
  };
}

/**
 * Render a concise human-readable terminal report.
 */
export function formatTextReport(result) {
  const lines = [];
  lines.push("========================================================================");
  lines.push(`Strong Tower Consulting | 12-Factor Freight AI Governance Audit v${result.engine_version}`);
  lines.push("========================================================================");
  lines.push(`Profile:         ${result.organization_name} (${result.profile_id})`);
  lines.push(`Composite Score: ${result.composite_score.toFixed(2)} / 100.00 (${result.raw_points} / ${result.max_raw_points} raw pts)`);
  lines.push(`Readiness Tier:  ${result.tier}${result.gate_hold_active ? ` (Gate Hold Override; Uncapped: ${result.uncapped_tier})` : ""}`);
  lines.push(`Blocking Gates:  ${result.blocking_gate_count}`);
  lines.push(`Weakest Pillar:  ${result.weakest_pillar.name} (${result.weakest_pillar.score.toFixed(2)}%)`);
  lines.push(`Strongest Pillar:${" "}${result.strongest_pillar.name} (${result.strongest_pillar.score.toFixed(2)}%)`);
  lines.push("");
  lines.push("Weighted Pillars:");
  for (const p of result.pillars) {
    lines.push(
      `  - ${p.name} (${p.weight_pct}%): ${p.score.toFixed(2)}% [${p.raw_points}/${p.max_raw_points} pts | +${p.weighted_contribution.toFixed(2)} weighted]`
    );
  }
  if (result.blocking_gates.length > 0) {
    lines.push("");
    lines.push("CRITICAL BLOCKING GATES:");
    for (const g of result.blocking_gates) {
      lines.push(`  [CRITICAL] ${g.id}: ${g.title} (${g.trigger_sources.join(", ")})`);
      lines.push(`             Reason: ${g.reason}`);
    }
  }
  lines.push("");
  lines.push(`Prioritized Remediation Roadmap (${result.remediation_roadmap.length} items):`);
  for (const item of result.remediation_roadmap.slice(0, 8)) {
    lines.push(
      `  [${item.priority}] ${item.factor_id.toUpperCase()} (${item.current_score}/10, +${item.potential_composite_gain.toFixed(2)} pts): ${item.title}`
    );
    lines.push(`       -> ${item.action}`);
  }
  lines.push("");
  lines.push(`Recommended Scope: ${result.recommended_pilot_scope}`);
  lines.push("Advisory Reference: https://strongtoweronline.com/ai-consulting");
  return lines.join("\n");
}

export function loadProfileFromFile(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  return JSON.parse(raw);
}
