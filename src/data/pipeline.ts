// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/**
 * The load pipeline: read the listed files of the selection one at a time,
 * scrub each one, build the graph payload. Runs in pipeline.worker.ts so the page stays responsive;
 * pure, so tests and scripts can run it directly.
 */
import rawSchema from "../../schemas/export-schema.json";
import {
	buildGraph,
	type ExportSchema,
	type FilteredOutput,
	type GraphPayload,
	parseExportFile,
	type UnresolvedCounts,
} from "../scrubber";
import { LOAD_ERRORS } from "./load-errors";
import { listInputEntries, listZipEntries, readEntryText } from "./zipUtils";

const schema = rawSchema as ExportSchema;

/** Files the user selected, or a zip already in memory (the sample export). */
export type PipelineInput = { files: File[] } | { zip: ArrayBuffer };

export interface PipelineProgress {
	stage: "extracting" | "scrubbing";
	/** Overall progress, 0 to 100. */
	percent: number;
	currentFile?: string;
}

export interface PipelineResult {
	payload: GraphPayload;
	filteredOutputs: FilteredOutput[];
	unresolved: UnresolvedCounts;
}

/**
 * Runs the pipeline on `input`, one file at a time: each listed file is read,
 * checked and scrubbed, and its text dropped, before the next is read.
 * Progress runs 0–100 % over the files.
 *
 * @param userNodeId - The User node id the payload is scrubbed with.
 * @throws Error with a message for the user: an invalid or empty export, or a
 * scrubbing failure.
 */
export async function runPipeline(
	input: PipelineInput,
	userNodeId: string,
	onProgress: (progress: PipelineProgress) => void,
): Promise<PipelineResult> {
	onProgress({ stage: "extracting", percent: 0 });
	const entries =
		"files" in input
			? await listInputEntries(input.files)
			: await listZipEntries(input.zip);

	const filteredOutputs: FilteredOutput[] = [];
	for (const [i, entry] of entries.entries()) {
		onProgress({
			stage: "scrubbing",
			percent: Math.round((i / entries.length) * 100),
			currentFile: entry.filename,
		});
		const text = await readEntryText(entry);
		const { output, isValidJson, hasInvalidRecords } = parseExportFile(
			entry.filename,
			text,
			schema,
		);
		if (!isValidJson)
			throw new Error(LOAD_ERRORS.MALFORMED_JSON(entry.filename));
		// One faulty record rejects the whole load: the user loads a valid
		// export instead of seeing results built from part of a file.
		if (hasInvalidRecords)
			throw new Error(
				LOAD_ERRORS.INVALID_RECORDS(entry.filename, output.warnings?.[0] ?? ""),
			);
		filteredOutputs.push(output);
	}
	if (filteredOutputs.length === 0) throw new Error(LOAD_ERRORS.NO_VALID_FILES);
	onProgress({ stage: "scrubbing", percent: 100 });

	const { payload, unresolved } = buildGraph(filteredOutputs, userNodeId);
	return { payload, filteredOutputs, unresolved };
}
