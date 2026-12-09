// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

// Prints a Markdown table of the overall test coverage from Vitest's
// json-summary report, for the CI workflow's job summary.
//
// Usage: node scripts/coverage-summary.mjs [reports/coverage/coverage-summary.json]

import { readFileSync } from "node:fs";

const reportPath = process.argv[2] ?? "reports/coverage/coverage-summary.json";
const { total } = JSON.parse(readFileSync(reportPath, "utf8"));

const METRICS = [
	["Statements", "statements"],
	["Branches", "branches"],
	["Functions", "functions"],
	["Lines", "lines"],
];

const lines = [
	"| Metric | Coverage | Covered | Total |",
	"|---|---:|---:|---:|",
	...METRICS.map(([label, key]) => {
		const { pct, covered, total: count } = total[key];
		return `| ${label} | ${pct.toFixed(2)}% | ${covered} | ${count} |`;
	}),
];
console.log(lines.join("\n"));
