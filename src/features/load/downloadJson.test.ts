// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { downloadJson, scrubPayloadFilename } from "./downloadJson";

// jsdom's Blob has no text(), so read it the way a browser page would.
function readBlob(blob: Blob): Promise<string> {
	return new Promise((resolve) => {
		const reader = new FileReader();
		reader.onload = () => resolve(reader.result as string);
		reader.readAsText(blob);
	});
}

describe("downloadJson", () => {
	const { createObjectURL, revokeObjectURL } = URL;

	afterEach(() => {
		URL.createObjectURL = createObjectURL;
		URL.revokeObjectURL = revokeObjectURL;
		vi.restoreAllMocks();
	});

	it("saves the data as a local blob download and revokes the URL", async () => {
		let blob: Blob | undefined;
		URL.createObjectURL = vi.fn((b: Blob) => {
			blob = b;
			return "blob:test";
		}) as typeof URL.createObjectURL;
		URL.revokeObjectURL = vi.fn();
		const click = vi
			.spyOn(HTMLAnchorElement.prototype, "click")
			.mockImplementation(function (this: HTMLAnchorElement) {
				expect(this.href).toBe("blob:test");
				expect(this.download).toBe("out.json");
			});
		const fetchSpy = vi.spyOn(globalThis, "fetch");

		downloadJson({ a: 1 }, "out.json");

		expect(click).toHaveBeenCalledOnce();
		expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test");
		expect(blob?.type).toBe("application/json");
		expect(JSON.parse(await readBlob(blob as Blob))).toEqual({ a: 1 });
		expect(fetchSpy).not.toHaveBeenCalled();
		expect(document.querySelector("a[download]")).toBeNull();
	});
});

describe("scrubPayloadFilename", () => {
	it("makes the timestamp filename-safe", () => {
		expect(scrubPayloadFilename("2026-10-14T00:00:00.000Z")).toBe(
			"scrubbed-payload-2026-10-14T00-00-00-000Z.json",
		);
	});
});
