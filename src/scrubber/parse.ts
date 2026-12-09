// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { filterJsonStream } from "./filter";
import type { ExportSchema, FilteredOutput } from "./types";

/**
 * Scrubs one export file, parsing it once.
 *
 * @returns The scrubbed output; `isValidJson`: whether the file parsed as
 * JSON records, always false for a file the schema does not list; and
 * `hasInvalidRecords`: whether a record or nested value is malformed. Callers
 * reject the file on either without parsing it again.
 */
export function parseExportFile(
	filename: string,
	jsonText: string,
	schema: ExportSchema,
): {
	output: FilteredOutput;
	isValidJson: boolean;
	hasInvalidRecords: boolean;
} {
	const fileSchema = schema.files[filename];
	if (!fileSchema) {
		return {
			output: {
				filename,
				data: [],
				warnings: [`Schema not found for file: ${filename}`],
			},
			isValidJson: false,
			hasInvalidRecords: false,
		};
	}

	const { data, warnings, isValidJson, hasInvalidRecords } = filterJsonStream(
		jsonText,
		fileSchema,
	);

	return {
		output: {
			filename,
			data,
			warnings: warnings.length > 0 ? warnings : undefined,
		},
		isValidJson,
		hasInvalidRecords,
	};
}
