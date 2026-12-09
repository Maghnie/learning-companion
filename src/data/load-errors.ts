// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/** The errors the load pipeline throws; the Data page shows them as they are. */
export const LOAD_ERRORS = {
	WORKER_STOPPED:
		"The export processor stopped unexpectedly. The export may be too large for this browser.",
	MALFORMED_JSON: (filename: string) =>
		`The file '${filename}' contains malformed JSON. Expected JSON or NDJSON.`,
	INVALID_RECORDS: (filename: string, reason: string) =>
		`The file '${filename}' does not match the export format: ${reason} Load an unmodified export file instead.`,
	NO_VALID_FILES: "No valid .json or .zip export files in your selection.",
	FILE_TOO_LARGE: (filename: string, maxSizeMb: number) =>
		`The file '${filename}' is over the ${maxSizeMb} MB limit.`,
};
