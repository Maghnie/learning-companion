// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/**
 * Saves `data` as a pretty-printed JSON file entirely in the browser.
 * The file is built from an in-memory Blob, so nothing is sent over the network.
 */
export function downloadJson(data: unknown, filename: string): void {
	const blob = new Blob([JSON.stringify(data, null, 2)], {
		type: "application/json",
	});
	const url = URL.createObjectURL(blob);
	const anchor = document.createElement("a");
	anchor.href = url;
	anchor.download = filename;
	document.body.appendChild(anchor);
	anchor.click();
	anchor.remove();
	URL.revokeObjectURL(url);
}

/** Filename for a downloaded scrub payload, stamped with its generation time. */
export function scrubPayloadFilename(generatedAt: string): string {
	const stamp = generatedAt.replace(/[:.]/g, "-");
	return `scrubbed-payload-${stamp}.json`;
}
