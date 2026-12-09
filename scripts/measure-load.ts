// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/**
 * Measures the load flow on a local export zip: time from file selection
 * to the review screen, peak and settled memory of the tab, main-thread long
 * tasks, and a hash of the scrubber output.
 *
 *   npm run measure:load -- <export.zip> [--runs 3]
 *
 * Builds the app, serves it with `vite preview` and loads the zip through
 * the file input in headless Chromium, once per run, each in a fresh
 * browser. Paths resolve like measure-payload's. Local only, not in CI:
 * timings and memory depend on the machine.
 *
 * Memory is the private memory of the browser's renderer processes on
 * Linux, and their resident set (RSS) on macOS; Windows is not supported.
 * Set CHROMIUM_PATH to use a Chromium other than Playwright's own.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { type Browser, type CDPSession, chromium } from "@playwright/test";
import { build, preview } from "vite";
import { runPipeline } from "../src/data/pipeline";
import { LOAD_STRINGS } from "../src/features/load/load-strings";
import { resolveExportPath } from "./measure-payload";

const APP_ROOT = path.resolve(
	path.dirname(fileURLToPath(import.meta.url)),
	"..",
);
const SAMPLE_INTERVAL_MS = 25;
const LONG_TASK_LIMIT_MS = 200;

/** One load of the export, measured in a fresh browser. */
export interface RunResult {
	/** From selecting the file to the review screen appearing. */
	seconds: number;
	/** Highest memory of the tab during the load. */
	peakMb: number;
	/** Memory of the tab after the load, once garbage is collected. */
	settledMb: number;
	/** Longest stretch the page's main thread was blocked (UI frozen). */
	longestTaskMs: number;
	/** Number of main-thread blocks longer than LONG_TASK_LIMIT_MS. */
	tasksOverLimit: number;
}

/**
 * SHA-256 fingerprint of what the scrubber produces for `zip`, computed in
 * Node with the app's load pipeline (src/data/pipeline.ts). The pseudonym
 * and `generated_at` are fixed, so the hash changes only when the scrubbed
 * data changes.
 */
export async function hashOutput(zip: ArrayBuffer): Promise<string> {
	const { payload, filteredOutputs, unresolved } = await runPipeline(
		{ zip },
		"User:measure-load",
		() => {},
	);
	const fixedPayload = { ...payload, generated_at: "" };
	return createHash("sha256")
		.update(
			JSON.stringify({ payload: fixedPayload, filteredOutputs, unresolved }),
		)
		.digest("hex");
}

/**
 * Finds the browser's renderer processes, the ones that run the page and so
 * hold the tab's memory. Walks the process tree in `ps -o pid=,ppid=,args=`
 * output down from `rootPid` and keeps the processes started with
 * `--type=renderer`. Playwright starts the browser as a child of this Node
 * process, so `rootPid` is `process.pid`.
 */
export function findRendererPids(psOutput: string, rootPid: number): number[] {
	const rows = psOutput
		.trim()
		.split("\n")
		.map((line) => {
			const [pid, ppid, ...args] = line.trim().split(/\s+/);
			return { pid: Number(pid), ppid: Number(ppid), args: args.join(" ") };
		});
	const tree = new Set([rootPid]);
	for (let grew = true; grew; ) {
		grew = false;
		for (const row of rows) {
			if (tree.has(row.ppid) && !tree.has(row.pid)) {
				tree.add(row.pid);
				grew = true;
			}
		}
	}
	return rows
		.filter((row) => tree.has(row.pid) && row.args.includes("--type=renderer"))
		.map((row) => row.pid);
}

/**
 * Memory in MB that the renderer processes `pids` use right now, summed:
 * private memory on Linux (pages no other process shares, as in Chrome's
 * task manager), resident set size (RSS) on macOS. A process that has exited
 * counts as 0.
 */
function measureRendererMemoryMb(pids: number[]): number {
	if (process.platform === "linux") {
		let kb = 0;
		for (const pid of pids) {
			let rollup: string;
			try {
				// The kernel's memory summary for the process.
				rollup = fs.readFileSync(`/proc/${pid}/smaps_rollup`, "utf8");
			} catch (error) {
				// ENOENT/ESRCH: the process exited between listing and reading.
				const code = (error as NodeJS.ErrnoException).code;
				if (code === "ENOENT" || code === "ESRCH") continue;
				throw error;
			}
			for (const key of ["Private_Clean", "Private_Dirty"]) {
				// Matches a line like "Private_Dirty:   12345 kB" and captures 12345.
				kb += Number(rollup.match(new RegExp(`${key}:\\s+(\\d+)`))?.[1] ?? 0);
			}
		}
		return kb / 1024;
	}
	let rss: string;
	try {
		rss = execFileSync("ps", ["-o", "rss=", "-p", pids.join(",")], {
			encoding: "utf8",
		});
	} catch (error) {
		// `ps` exits with 1 when a listed process has exited; its output still
		// lists the others.
		const failed = error as { status?: number; stdout?: string };
		if (failed.status !== 1 || failed.stdout === undefined) throw error;
		rss = failed.stdout;
	}
	return (
		rss.split("\n").reduce((kb, line) => kb + (Number(line) || 0), 0) / 1024
	);
}

/**
 * Forces garbage collection in the page and in every worker, so settled
 * memory counts only what is still referenced.
 */
async function collectGarbage(
	browser: Browser,
	pageSession: CDPSession,
): Promise<void> {
	await pageSession.send("HeapProfiler.collectGarbage");
	const session = await browser.newBrowserCDPSession();
	const { targetInfos } = await session.send("Target.getTargets");
	for (const target of targetInfos.filter((t) => t.type === "worker")) {
		const { sessionId } = await session.send("Target.attachToTarget", {
			targetId: target.targetId,
		});
		await session.send("Target.sendMessageToTarget", {
			sessionId,
			message: JSON.stringify({ id: 1, method: "HeapProfiler.collectGarbage" }),
		});
	}
	await session.detach();
}

/**
 * Loads `zipPath` once in a fresh headless browser on the app served at
 * `url`, sampling the tab's memory every SAMPLE_INTERVAL_MS and recording
 * main-thread long tasks until the review screen appears.
 */
async function measureRun(url: string, zipPath: string): Promise<RunResult> {
	const browser = await chromium.launch({
		executablePath: process.env.CHROMIUM_PATH || undefined,
	});
	try {
		const page = await browser.newPage();
		await page.addInitScript(() => {
			const durations: number[] = [];
			Object.assign(window, { __longTasks: durations });
			new PerformanceObserver((list) => {
				for (const entry of list.getEntries()) durations.push(entry.duration);
			}).observe({ type: "longtask", buffered: true });
		});
		const cdp = await page.context().newCDPSession(page);
		const fileInput = page.locator('[data-testid="file-input"]');

		await page.goto(new URL("load", url).href);
		await fileInput.waitFor({ state: "attached" });
		await page.waitForLoadState("networkidle");
		const pids = findRendererPids(
			execFileSync("ps", ["-A", "-o", "pid=,ppid=,args="], {
				encoding: "utf8",
			}),
			process.pid,
		);
		if (pids.length === 0) throw new Error("No renderer process found");
		await page.evaluate(() => {
			(window as unknown as { __longTasks: number[] }).__longTasks.length = 0;
		});

		let peakMb = measureRendererMemoryMb(pids);
		const sampler = setInterval(() => {
			peakMb = Math.max(peakMb, measureRendererMemoryMb(pids));
		}, SAMPLE_INTERVAL_MS);
		const start = performance.now();
		await fileInput.setInputFiles(zipPath);
		await page
			.getByText(LOAD_STRINGS.SUMMARY_HEADING)
			.first()
			.waitFor({ timeout: 600_000 });
		const seconds = (performance.now() - start) / 1000;
		clearInterval(sampler);
		peakMb = Math.max(peakMb, measureRendererMemoryMb(pids));

		await collectGarbage(browser, cdp);
		await page.waitForTimeout(500);
		const durations = await page.evaluate(
			() => (window as unknown as { __longTasks: number[] }).__longTasks,
		);
		return {
			seconds,
			peakMb,
			settledMb: measureRendererMemoryMb(pids),
			longestTaskMs: Math.max(0, ...durations),
			tasksOverLimit: durations.filter((d) => d > LONG_TASK_LIMIT_MS).length,
		};
	} finally {
		await browser.close();
	}
}

/** The middle value (the upper middle for an even count). */
const computeMedian = (values: number[]) =>
	[...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

/** One table row per run plus a median row, as Markdown ready to paste into a PR. */
export function formatResults(runs: RunResult[], hash: string): string {
	const formatRow = (label: string, r: RunResult) =>
		`| ${label} | ${r.seconds.toFixed(1)} s | ${r.peakMb.toFixed(0)} MB | ${r.settledMb.toFixed(0)} MB | ${r.longestTaskMs.toFixed(0)} ms | ${r.tasksOverLimit} |`;
	const mid: RunResult = {
		seconds: computeMedian(runs.map((r) => r.seconds)),
		peakMb: computeMedian(runs.map((r) => r.peakMb)),
		settledMb: computeMedian(runs.map((r) => r.settledMb)),
		longestTaskMs: computeMedian(runs.map((r) => r.longestTaskMs)),
		tasksOverLimit: computeMedian(runs.map((r) => r.tasksOverLimit)),
	};
	return [
		`| run | time | peak | settled | longest task | tasks > ${LONG_TASK_LIMIT_MS} ms |`,
		"|---|---|---|---|---|---|",
		...runs.map((r, i) => formatRow(String(i + 1), r)),
		formatRow("**median**", mid),
		"",
		`Memory: ${process.platform === "linux" ? "private" : "RSS"}, renderer processes. Output hash: \`${hash}\``,
		"",
	].join("\n");
}

/**
 * Entry point for `npm run measure:load -- <export.zip> [--runs 3]`: hashes
 * the export, builds and serves the app, measures each run and prints the
 * results. Returns the process exit code.
 */
export async function main(args: string[]): Promise<number> {
	const runsFlag = args.indexOf("--runs");
	const runs = runsFlag === -1 ? 3 : Number(args[runsFlag + 1]);
	const zipArg = args.find(
		(a, i) => !a.startsWith("--") && (runsFlag === -1 || i !== runsFlag + 1),
	);
	if (!zipArg || !Number.isInteger(runs) || runs < 1) {
		console.error("usage: npm run measure:load -- <export.zip> [--runs 3]");
		return 2;
	}
	if (process.platform === "win32") {
		console.error("measure:load needs `ps` (macOS or Linux).");
		return 2;
	}
	const zipPath = resolveExportPath(zipArg);
	if (!fs.existsSync(zipPath)) {
		console.error(`No such file: ${zipPath}`);
		return 1;
	}

	const buffer = fs.readFileSync(zipPath);
	const hash = await hashOutput(
		buffer.buffer.slice(
			buffer.byteOffset,
			buffer.byteOffset + buffer.byteLength,
		),
	);

	const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "measure-load-"));
	await build({
		root: APP_ROOT,
		logLevel: "warn",
		build: { outDir, emptyOutDir: true },
	});
	const server = await preview({
		root: APP_ROOT,
		logLevel: "silent",
		build: { outDir },
		preview: { host: "127.0.0.1", port: 4180 },
	});
	try {
		const url = server.resolvedUrls?.local[0];
		if (!url) throw new Error("vite preview has no local URL");
		const results: RunResult[] = [];
		for (let i = 0; i < runs; i++) results.push(await measureRun(url, zipPath));
		console.log(formatResults(results, hash));
	} finally {
		await server.close();
		fs.rmSync(outDir, { recursive: true, force: true });
	}
	return 0;
}
