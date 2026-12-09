// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

export const LOAD_STRINGS = {
	PAGE_TITLE: "Load your export",

	SAMPLE_DATA_BADGE: "Demo mode",
	SAMPLE_DATA_NOTICE:
		"Synthetic sample data: a made-up learner, not anyone's real records.",
	PERSONAL_EXPORT_BADGE: "Scrubbed in your browser",
	PERSONAL_EXPORT_NOTICE:
		"Only allowlisted columns were kept. Personal identifiers and telemetry were removed.",

	DROPZONE_TITLE: "Drop your export here",
	DROPZONE_SUBTITLE: "The .zip as downloaded, or .json files from it",
	DROPZONE_OR: "or",
	DROPZONE_BUTTON: "Browse files",

	SAMPLE_DATA_HEADING: "No export yet?",
	SAMPLE_DATA_BUTTON: "Try with synthetic sample data",
	SAMPLE_DATA_DESC:
		"Explore the dashboard with a year of a made-up learner's Brilliant.org data.",
	SAMPLE_DATA_FETCH: "Downloading the sample data...",
	SAMPLE_DATA_FETCH_ERROR: (error: number) =>
		`Could not download the sample data (HTTP ${error}).`,
	SAMPLE_DATA_LOAD_ERROR: "Could not load the sample data.",

	PROCESSING_TITLE: "Scrubbing your export...",
	PROCESSING_SUBTITLE: "In your browser. Nothing is uploaded.",
	EXTRACTING_FILES_MESSAGE: "Extracting files...",
	EXTRACTING_SAMPLE_FILES_MESSAGE: "Extracting sample files...",
	PROGRESS_STAGES: {
		EXTRACTING: "Extracting archive...",
		DOWNLOADING: "Downloading sample...",
		SCRUBBING: "Scrubbing records...",
	},
	ERROR_EXTRACT_ARCHIVE: "Could not read the export.",

	SUMMARY_HEADING: "What was kept",
	KEPT_LABEL: "Allowed",
	KEPT_COLUMNS_LABEL: "Files kept, allowlisted columns only",
	RECORDS: (n: number) => `${n} ${n === 1 ? "record" : "records"}`,
	DROPPED_LABEL: "Removed",
	DROPPED_PII_LABEL: "Identifiers and personal data",
	DROPPED_PII_ITEMS: [
		"User ID (replaced with a random token)",
		"Email address and account name",
		"IP address and location",
		"Stripe ID and payment details",
		"User agent and browser telemetry",
		"Every other column and file",
	],

	DOWNLOAD_BUTTON: "Download scrubbed JSON",
	DOWNLOAD_BUTTON_TITLE:
		"Saves the scrubbed data to your device. The file is made in your browser; nothing is uploaded.",

	EXISTING_DATA_BANNER_TITLE: "Data loaded",
	EXISTING_DATA_BANNER_SUBTITLE: "Your analysis is ready on the dashboard.",
	SAMPLE_DATA_TIMEOUT:
		"The sample data took too long to download. Check your connection and try again.",

	ERROR_TITLE: "Could not load the export",
	RETRY_BUTTON: "Try again",

	DELETE_SUCCESS_NOTIFICATION: "Data cleared from this tab.",
	DELETE_DATA_BUTTON: "Clear data",
	PROCESSING_ARIA_LABEL: "Loading export",
	PROGRESS_LABEL: "Load progress",

	ARIA: {
		DROPZONE: "Drop zone for export files",
		SUMMARY: "Scrub summary",
		ERROR: "Load error",
	},
};
