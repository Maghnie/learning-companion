// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/**
 * The learner's data for this tab, held in memory only. Nothing here is sent
 * anywhere or written to the device: reloading or closing the tab clears it.
 */
import {
	type FilteredOutput,
	type GraphPayload,
	generatePseudonymToken,
	getPseudonymousUserNodeId,
	type UnresolvedCounts,
} from "../scrubber";
import { setAnalysisReady } from "./analysisReady";
import { buildLearnerIndex, type LearnerIndex } from "./analytics";
import { createEmitter } from "./setting";

/** What a load keeps, plus the analytics index built from it. */
export interface ExportData {
	payload: GraphPayload;
	filteredOutputs: FilteredOutput[];
	unresolved: UnresolvedCounts;
	/** The built-in sample rather than the learner's own export. */
	isSampleData?: boolean;
	index: LearnerIndex;
}

/** One pseudonym per tab session; every load in the session uses it. */
const pseudonymToken = generatePseudonymToken();

let exportData: ExportData | null = null;
const { subscribe, emit } = createEmitter();

/** Calls `listener` whenever the kept data is replaced or cleared. */
export const subscribeToExportData = subscribe;

/** The User node id loads in this session are scrubbed with. */
export function getSessionUserNodeId(): string {
	return getPseudonymousUserNodeId(pseudonymToken);
}

/**
 * Replaces the kept data with a load's: loading again replaces, not merges.
 *
 * @returns The stored data, with its index built.
 */
export function setExportData(data: Omit<ExportData, "index">): ExportData {
	exportData = { ...data, index: buildLearnerIndex(data.payload) };
	emit();
	return exportData;
}

/** @returns The kept data, or null when nothing is loaded. */
export function getExportData(): ExportData | null {
	return exportData;
}

/** @returns Whether there was data to clear. */
export function clearExportData(): boolean {
	const had = exportData !== null;
	exportData = null;
	setAnalysisReady(false);
	if (had) emit();
	return had;
}
