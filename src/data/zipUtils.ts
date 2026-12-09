// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import JSZip from "jszip";
import exportSchema from "../../schemas/export-schema.json";
import { LOAD_ERRORS } from "./load-errors";

const MAX_FILE_MB = 200;
const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;

export interface ExtractedJsonFile {
	filename: string;
	jsonText: string;
}

/** The export files the schema lists; every other file is skipped unread. */
const LISTED_FILES: ReadonlySet<string> = new Set(
	Object.keys(exportSchema.files),
);

export function isListedFile(filename: string): boolean {
	return LISTED_FILES.has(filename);
}

/**
 * An export file to read: its text is only decompressed or read when the
 * pipeline asks for it, so one file's text is held at a time.
 */
export interface ExportEntry {
	filename: string;
	readText: () => Promise<string>;
}

/** The listed files of a `.zip` archive, in archive order; others are skipped. */
export async function listZipEntries(
	input: Blob | ArrayBuffer,
): Promise<ExportEntry[]> {
	const zip = await JSZip.loadAsync(input);
	const entries: ExportEntry[] = [];
	for (const [relativePath, file] of Object.entries(zip.files)) {
		if (file.dir) continue;
		const filename = relativePath.split("/").pop() || relativePath;
		if (!isListedFile(filename)) continue;
		entries.push({ filename, readText: () => file.async("string") });
	}
	return entries;
}

/**
 * The listed files of the user's selection, in selection order: `.zip`
 * archives are opened, loose files kept as they are.
 *
 * @throws Error for the user when a zip or listed file is over the size limit.
 */
export async function listInputEntries(files: File[]): Promise<ExportEntry[]> {
	const entries: ExportEntry[] = [];
	for (const file of files) {
		const isZip = file.name.toLowerCase().endsWith(".zip");
		if (!isZip && !isListedFile(file.name)) continue;
		if (file.size > MAX_FILE_BYTES)
			throw new Error(LOAD_ERRORS.FILE_TOO_LARGE(file.name, MAX_FILE_MB));
		if (isZip) entries.push(...(await listZipEntries(file)));
		else entries.push({ filename: file.name, readText: () => file.text() });
	}
	return entries;
}

/** @throws Error for the user when the file's text is over the size limit. */
export async function readEntryText(entry: ExportEntry): Promise<string> {
	const text = await entry.readText();
	if (text.length > MAX_FILE_BYTES)
		throw new Error(LOAD_ERRORS.FILE_TOO_LARGE(entry.filename, MAX_FILE_MB));
	return text;
}

/** Reads every listed file of a `.zip` archive; the scrub checks the format. */
export async function extractJsonFilesFromZip(
	input: Blob | ArrayBuffer,
): Promise<ExtractedJsonFile[]> {
	const results: ExtractedJsonFile[] = [];
	for (const entry of await listZipEntries(input)) {
		results.push({
			filename: entry.filename,
			jsonText: await readEntryText(entry),
		});
	}
	return results;
}
