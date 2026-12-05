#!/usr/bin/env node
/**
 * CLI for Strong Tower Consulting 12-Factor Freight AI Governance & TMS Data-Readiness Engine
 * Usage:
 *   node bin/cli.mjs score <profile.json|-> [--json] [--strict]
 *   node bin/cli.mjs batch <profiles_dir> [--json]
 *   node bin/cli.mjs validate <profile.json|->
 *   node bin/cli.mjs factors [--json]
 */

import fs from "node:fs";
import path from "node:path";
import {
  FACTORS,
  PILLARS,
  TIERS,
  evaluateAssessment,
  formatTextReport,
  validateAssessmentInput,
} from "../src/governance_engine.mjs";

function readJsonInput(target) {
  const raw = target === "-" ? fs.readFileSync(0, "utf8") : fs.readFileSync(target, "utf8");
  return JSON.parse(raw);
}

function printUsage() {
  console.log(`freight-ai-gov (Strong Tower Consulting 12-Factor Freight AI Governance CLI)

Commands:
  score <file.json|-> [--json] [--strict]   Score a fleet assessment profile
  batch <dir> [--json]                      Score all *.json profiles in a directory
  validate <file.json|->                    Validate a profile against schema rules
  factors [--json]                          List the 4 pillars and 12 governance factors

Exit Codes:
  0  Success
  1  Validation, I/O, or CLI usage error
  2  Strict mode failure (Pilot Hold or Foundation Required)
`);
}

function main(argv) {
  const args = argv.slice(2);
  if (args.length === 0 || args.includes("-h") || args.includes("--help")) {
    printUsage();
    return 0;
  }

  const cmd = args[0];
  const asJson = args.includes("--json");
  const strict = args.includes("--strict");
  const positional = args.slice(1).filter((a) => !a.startsWith("--") || a === "-");

  try {
    if (cmd === "factors") {
      const payload = { pillars: PILLARS, factors: FACTORS };
      if (asJson) {
        console.log(JSON.stringify(payload, null, 2));
      } else {
        for (const p of PILLARS) {
          console.log(`\n[${p.id}] ${p.name} (Weight: ${p.weight}%)`);
          for (const f of FACTORS.filter((item) => item.pillar_id === p.id)) {
            console.log(`  - ${f.id.toUpperCase()}: ${f.name}${f.is_gate_factor ? " [CRITICAL GATE]" : ""}`);
          }
        }
      }
      return 0;
    }

    if (cmd === "validate") {
      if (positional.length < 1) {
        console.error("Error: validate requires a file path or '-' for stdin.");
        return 1;
      }
      const data = readJsonInput(positional[0]);
      const res = validateAssessmentInput(data);
      if (asJson) {
        console.log(JSON.stringify(res, null, 2));
      } else if (res.valid) {
        console.log(`VALID: ${data.profile_id} (${data.organization_name})`);
      } else {
        console.error(`INVALID:\n- ${res.errors.join("\n- ")}`);
      }
      return res.valid ? 0 : 1;
    }

    if (cmd === "score") {
      if (positional.length < 1) {
        console.error("Error: score requires a file path or '-' for stdin.");
        return 1;
      }
      const data = readJsonInput(positional[0]);
      const result = evaluateAssessment(data);
      if (asJson) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        console.log(formatTextReport(result));
      }
      if (strict && (result.tier === TIERS.PILOT_HOLD || result.tier === TIERS.FOUNDATION_REQUIRED)) {
        return 2;
      }
      return 0;
    }

    if (cmd === "batch") {
      if (positional.length < 1) {
        console.error("Error: batch requires a directory path.");
        return 1;
      }
      const dir = positional[0];
      const files = fs
        .readdirSync(dir)
        .filter((f) => f.endsWith(".json"))
        .sort();
      const results = files.map((file) => {
        const data = readJsonInput(path.join(dir, file));
        return evaluateAssessment(data);
      });
      if (asJson) {
        console.log(JSON.stringify(results, null, 2));
      } else {
        for (const r of results) {
          console.log(
            `${r.profile_id.padEnd(28)} | ${r.composite_score.toFixed(2).padStart(6)} / 100 | ${r.tier.padEnd(20)} | Gates: ${r.blocking_gate_count}`
          );
        }
      }
      return 0;
    }

    console.error(`Unknown command: ${cmd}`);
    printUsage();
    return 1;
  } catch (err) {
    console.error(`Error: ${err.message}`);
    return 1;
  }
}

process.exitCode = main(process.argv);
