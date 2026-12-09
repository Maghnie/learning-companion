// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

// Runs a TypeScript script through Vite's module runner, so scripts can
// import src/ modules (extensionless imports, JSON imports) without a
// separate build step or extra dependency:
//   node scripts/run-ts.mjs scripts/<name>.ts [args...]
// The script must export `main(args: string[])`.
import path from "node:path";
import { runnerImport } from "vite";

const [script, ...args] = process.argv.slice(2);
if (!script) {
	console.error("usage: node scripts/run-ts.mjs <script.ts> [args...]");
	process.exit(2);
}
const { module } = await runnerImport(path.resolve(script));
process.exitCode = (await module.main(args)) ?? 0;
