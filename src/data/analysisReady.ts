// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/**
 * Whether a freshly loaded export's analysis is waiting to be looked at: set
 * when a load finishes, cleared when the dashboard opens, the hint is
 * dismissed, or the data is cleared. In memory only, like the data itself.
 */
import { useSyncExternalStore } from "react";
import { createEmitter } from "./setting";

let ready = false;
const { subscribe, emit } = createEmitter();

export function setAnalysisReady(value: boolean): void {
	if (ready === value) return;
	ready = value;
	emit();
}

export function isAnalysisReady(): boolean {
	return ready;
}

export function useAnalysisReady(): boolean {
	return useSyncExternalStore(subscribe, isAnalysisReady);
}
