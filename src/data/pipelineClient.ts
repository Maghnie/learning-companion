// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/**
 * The page's side of pipeline.worker.ts. The worker is started once, at app
 * load, so the app keeps working offline: starting it later would fetch its
 * script.
 */
import { LOAD_ERRORS } from "./load-errors";
import type {
	PipelineInput,
	PipelineProgress,
	PipelineResult,
} from "./pipeline";
import type { PipelineMessage, PipelineRequest } from "./pipeline.worker";
import { getSessionUserNodeId } from "./store";

let worker: Worker | null = null;
let lastRequestId = 0;

/**
 * Starts the worker if it is not running. Call at app load. A worker that
 * fails while no export is being processed (its script did not load, or it
 * crashed between runs) is dropped, so the next run starts a new one instead
 * of waiting forever for an answer.
 */
export function startPipelineWorker(): Worker {
	if (worker) return worker;
	const started = new Worker(new URL("./pipeline.worker.ts", import.meta.url), {
		type: "module",
	});
	started.addEventListener("error", () => {
		started.terminate();
		if (worker === started) worker = null;
	});
	worker = started;
	return started;
}

/**
 * Scrubs `input` in the worker with this session's pseudonym. Messages of
 * other runs, such as one left running by a page the user navigated away
 * from, are ignored.
 *
 * @throws Error with a message for the user when the pipeline fails, or when
 * the worker crashes. A crashed worker is replaced, which needs the network.
 */
export function processExport(
	input: PipelineInput,
	onProgress: (progress: PipelineProgress) => void,
): Promise<PipelineResult> {
	const current = startPipelineWorker();
	const id = ++lastRequestId;
	return new Promise((resolve, reject) => {
		const stopListening = () => {
			current.removeEventListener("message", onMessage);
			current.removeEventListener("error", onError);
		};
		const onMessage = (event: MessageEvent<PipelineMessage>) => {
			const message = event.data;
			if (message.id !== id) return;
			if (message.type === "progress") {
				const { id: _id, type: _, ...progress } = message;
				onProgress(progress);
				return;
			}
			stopListening();
			if (message.type === "done") {
				const { id: _id, type: _, ...result } = message;
				resolve(result);
			} else {
				reject(new Error(message.message));
			}
		};
		const onError = () => {
			stopListening();
			current.terminate();
			worker = null;
			reject(new Error(LOAD_ERRORS.WORKER_STOPPED));
		};
		current.addEventListener("message", onMessage);
		current.addEventListener("error", onError);
		current.postMessage({
			...input,
			id,
			userNodeId: getSessionUserNodeId(),
		} satisfies PipelineRequest);
	});
}
