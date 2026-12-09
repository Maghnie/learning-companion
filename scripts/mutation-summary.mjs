// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

// Prints a Markdown table of mutation scores per file from Stryker's JSON
// report, for the mutation-testing workflow's job summary.
//
// Usage: node scripts/mutation-summary.mjs [reports/mutation/mutation.json]

import { readFileSync } from "node:fs";

const reportPath = process.argv[2] ?? "reports/mutation/mutation.json";
const report = JSON.parse(readFileSync(reportPath, "utf8"));

function tally(mutants) {
	const count = (status) => mutants.filter((m) => m.status === status).length;
	const killed = count("Killed");
	const timeout = count("Timeout");
	const survived = count("Survived");
	const noCoverage = count("NoCoverage");
	// Timeouts count as detected, as in Stryker's own score.
	const valid = killed + timeout + survived + noCoverage;
	const score = valid === 0 ? Number.NaN : ((killed + timeout) / valid) * 100;
	return { killed, timeout, survived, noCoverage, score };
}

function formatScore(score) {
	return Number.isNaN(score) ? "n/a" : `${score.toFixed(2)}%`;
}

const rows = [];
const all = [];
for (const [file, { mutants }] of Object.entries(report.files).sort()) {
	all.push(...mutants);
	rows.push([file, tally(mutants)]);
}
rows.push(["**All files**", tally(all)]);

const lines = [
	"| File | Score | Killed | Timeout | Survived | No coverage |",
	"|---|---:|---:|---:|---:|---:|",
	...rows.map(
		([file, t]) =>
			`| ${file} | ${formatScore(t.score)} | ${t.killed} | ${t.timeout} | ${t.survived} | ${t.noCoverage} |`,
	),
];
console.log(lines.join("\n"));
