// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/**
 * Runs the load pipeline off the main thread. Protocol: the page posts one
 * PipelineRequest per load; the worker answers with progress messages, then
 * exactly one "done" or "error", each carrying the request's id. Runs can
 * overlap (a load left running when the page navigates away), so the page
 * must ignore messages for other ids.
 */
import {
	type PipelineInput,
	type PipelineProgress,
	type PipelineResult,
	runPipeline,
} from "./pipeline";

export type PipelineRequest = PipelineInput & {
	id: number;
	userNodeId: string;
};

export type PipelineMessage = { id: number } & (
	| ({ type: "progress" } & PipelineProgress)
	| ({ type: "done" } & PipelineResult)
	| { type: "error"; message: string }
);

const post = (message: PipelineMessage) => self.postMessage(message);

self.addEventListener("message", (event: MessageEvent<PipelineRequest>) => {
	const { id, userNodeId, ...input } = event.data;
	runPipeline(input as PipelineInput, userNodeId, (progress) =>
		post({ id, type: "progress", ...progress }),
	).then(
		(result) => post({ id, type: "done", ...result }),
		(error: unknown) =>
			post({
				id,
				type: "error",
				message: error instanceof Error ? error.message : String(error),
			}),
	);
});
