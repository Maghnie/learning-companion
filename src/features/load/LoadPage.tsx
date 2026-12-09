// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { type DragEvent, type MouseEvent, useRef, useState } from "react";
import { setAnalysisReady } from "../../data/analysisReady";
import type { PipelineInput } from "../../data/pipeline";
import { processExport } from "../../data/pipelineClient";
import { getExportData, setExportData } from "../../data/store";
import { useExportData } from "../../data/useAnalytics";
import { SketchIcon } from "../../ui/icons/SketchIcon";
import { useClearData } from "../../ui/useClearData";
import { downloadJson, scrubPayloadFilename } from "./downloadJson";
import { LOAD_STRINGS } from "./load-strings";
import { ProgressBar } from "./ProgressBar";
import { ScrubSummary } from "./ScrubSummary";

export type LoadState =
	| { status: "idle" }
	| {
			status: "processing";
			message: string;
			percent?: number;
			stage?: string;
			currentFile?: string;
	  }
	/** Loaded and analyzed: the summary comes from the store (getExportData). */
	| { status: "loaded" }
	| { status: "error"; message: string };

const SAMPLE_FETCH_TIMEOUT_MS = 20_000;

export function LoadPage() {
	// Coming back to this page with data loaded shows its summary again.
	const [state, setState] = useState<LoadState>(() =>
		getExportData() ? { status: "loaded" } : { status: "idle" },
	);
	const [isDragOver, setIsDragOver] = useState(false);
	const fileInputRef = useRef<HTMLInputElement>(null);

	const loaded = useExportData();
	const [statusNotification, setStatusNotification] = useState<string | null>(
		null,
	);

	/**
	 * Scrubs `input` in the pipeline worker and keeps the result in this tab,
	 * replacing any earlier load.
	 *
	 * @param extractingMessage - Shown while the files are extracted.
	 * @param fallbackError - Shown when the pipeline fails without a message.
	 */
	async function processInput(
		input: PipelineInput,
		isSampleData: boolean,
		extractingMessage: string,
		fallbackError: string,
	) {
		try {
			const result = await processExport(input, (progress) =>
				setState({
					status: "processing",
					message:
						progress.stage === "extracting"
							? extractingMessage
							: LOAD_STRINGS.PROCESSING_TITLE,
					...progress,
				}),
			);
			setExportData({ ...result, isSampleData });
			setAnalysisReady(true);
			setState({ status: "loaded" });
		} catch (err) {
			setState({
				status: "error",
				message: (err instanceof Error && err.message) || fallbackError,
			});
		}
	}

	async function handleFilesSelected(files: File[]) {
		setStatusNotification(null);
		if (files.length === 0) return;
		setState({
			status: "processing",
			message: LOAD_STRINGS.EXTRACTING_FILES_MESSAGE,
			percent: 0,
			stage: "extracting",
		});
		await processInput(
			{ files },
			false,
			LOAD_STRINGS.EXTRACTING_FILES_MESSAGE,
			LOAD_STRINGS.ERROR_EXTRACT_ARCHIVE,
		);
	}

	async function handleSampleData() {
		setStatusNotification(null);
		setState({
			status: "processing",
			message: LOAD_STRINGS.SAMPLE_DATA_FETCH,
			percent: 0,
			stage: "fetching",
		});

		let zip: ArrayBuffer;
		try {
			// A stalled download fails with a message instead of spinning forever.
			const response = await fetch("/sample_export.zip", {
				signal: AbortSignal.timeout(SAMPLE_FETCH_TIMEOUT_MS),
			});
			if (!response.ok) {
				throw new Error(LOAD_STRINGS.SAMPLE_DATA_FETCH_ERROR(response.status));
			}
			zip = await response.arrayBuffer();
		} catch (err) {
			setState({
				status: "error",
				message:
					err instanceof DOMException && err.name === "TimeoutError"
						? LOAD_STRINGS.SAMPLE_DATA_TIMEOUT
						: err instanceof Error
							? err.message
							: LOAD_STRINGS.SAMPLE_DATA_LOAD_ERROR,
			});
			return;
		}

		await processInput(
			{ zip },
			true,
			LOAD_STRINGS.EXTRACTING_SAMPLE_FILES_MESSAGE,
			LOAD_STRINGS.SAMPLE_DATA_LOAD_ERROR,
		);
	}

	const clearData = useClearData(() => {
		setState({ status: "idle" });
		setStatusNotification(LOAD_STRINGS.DELETE_SUCCESS_NOTIFICATION);
	});

	function handleDragOver(e: DragEvent<HTMLDivElement>) {
		e.preventDefault();
		e.stopPropagation();
		setIsDragOver(true);
	}

	function handleDragLeave(e: DragEvent<HTMLDivElement>) {
		e.preventDefault();
		e.stopPropagation();
		setIsDragOver(false);
	}

	function handleDrop(e: DragEvent<HTMLDivElement>) {
		e.preventDefault();
		e.stopPropagation();
		setIsDragOver(false);

		const droppedFiles = Array.from(e.dataTransfer.files);
		if (droppedFiles.length > 0) {
			handleFilesSelected(droppedFiles);
		}
	}

	/**
	 * The whole drop zone opens the file picker, not only its "Browse files"
	 * label. Clicks on the label (and the input it forwards to) already do.
	 */
	function handleDropZoneClick(e: MouseEvent<HTMLElement>) {
		if ((e.target as Element).closest("label")) return;
		fileInputRef.current?.click();
	}

	const deleteButton = (
		<button
			type="button"
			onClick={clearData.request}
			className="inline-flex items-center gap-2 px-3 py-1.5 bg-status-error/10 hover:bg-status-error/20 text-status-error text-xs font-medium rounded-button transition-colors"
		>
			<SketchIcon name="trash" className="w-4 h-4" />
			{LOAD_STRINGS.DELETE_DATA_BUTTON}
		</button>
	);
	// With the summary shown, clearing sits at the foot of the summary card,
	// away from the download; without it, next to the download.
	const loadedBanner = (withDelete: boolean) => (
		<div className="p-4 bg-surface-muted rounded-card border border-surface-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-text-secondary">
			<div>
				<span className="font-semibold text-text-primary block text-sm">
					{LOAD_STRINGS.EXISTING_DATA_BANNER_TITLE}
				</span>
				<p className="mt-0.5">{LOAD_STRINGS.EXISTING_DATA_BANNER_SUBTITLE}</p>
			</div>
			<div className="flex flex-wrap items-center gap-2 shrink-0">
				{withDelete && deleteButton}
				{loaded && (
					<button
						type="button"
						onClick={() =>
							downloadJson(
								loaded.payload,
								scrubPayloadFilename(loaded.payload.generated_at),
							)
						}
						title={LOAD_STRINGS.DOWNLOAD_BUTTON_TITLE}
						className="inline-flex items-center gap-2 px-3 py-1.5 bg-primary hover:bg-primary-hover text-text-inverted font-medium rounded-button transition-colors"
					>
						<SketchIcon name="download" className="w-4 h-4" />
						{LOAD_STRINGS.DOWNLOAD_BUTTON}
					</button>
				)}
			</div>
		</div>
	);

	return (
		<div className="space-y-6 max-w-4xl mx-auto my-4">
			<div className="border-b border-dashed border-surface-border pb-4">
				<h1 className="sketch-title text-2xl font-bold text-text-primary tracking-tight">
					{LOAD_STRINGS.PAGE_TITLE}
				</h1>
			</div>

			{statusNotification && (
				<div
					className="p-4 bg-status-success/10 text-status-success rounded-card border border-status-success/20 text-sm font-medium"
					role="status"
					aria-live="polite"
				>
					{statusNotification}
				</div>
			)}

			{/* Processing */}
			{state.status === "processing" && (
				<div
					aria-label={LOAD_STRINGS.PROCESSING_ARIA_LABEL}
					role="status"
					className="p-10 text-center bg-surface rounded-card border border-surface-border shadow-sm space-y-4 max-w-lg mx-auto"
				>
					{/* An open book, still, inside the turning ring. */}
					<div className="relative inline-flex items-center justify-center h-12 w-12 text-primary">
						<div className="absolute inset-0 animate-spin rounded-full border-4 border-primary border-t-transparent motion-reduce:animate-none" />
						<SketchIcon name="book" className="w-6 h-6" />
					</div>
					<div>
						<h2 className="text-lg font-bold text-text-primary">
							{state.message}
						</h2>
						<p className="text-xs text-text-secondary mt-1">
							{LOAD_STRINGS.PROCESSING_SUBTITLE}
						</p>
					</div>

					{typeof state.percent === "number" && (
						<ProgressBar
							percent={state.percent}
							currentFile={state.currentFile}
							stage={state.stage}
						/>
					)}
				</div>
			)}

			{/* Loaded and analyzed */}
			{state.status === "loaded" && loaded && (
				<div className="space-y-6">
					{loadedBanner(false)}
					<ScrubSummary
						filteredOutputs={loaded.filteredOutputs}
						isSampleData={Boolean(loaded.isSampleData)}
						footer={deleteButton}
					/>
				</div>
			)}

			{/* Error */}
			{state.status === "error" && (
				<div
					aria-label={LOAD_STRINGS.ARIA.ERROR}
					role="alert"
					className="p-6 bg-surface border border-status-error/30 rounded-card space-y-4 text-center shadow-sm"
				>
					<h2 className="text-lg font-bold text-status-error">
						{LOAD_STRINGS.ERROR_TITLE}
					</h2>
					<p className="text-sm text-text-secondary max-w-lg mx-auto">
						{state.message}
					</p>
					<button
						type="button"
						onClick={() => setState({ status: "idle" })}
						className="inline-flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary-hover text-text-inverted text-sm font-medium rounded-button transition-colors focus:outline-hidden focus:ring-2 focus:ring-primary focus:ring-offset-2"
					>
						<SketchIcon name="retry" className="w-4 h-4" />
						{LOAD_STRINGS.RETRY_BUTTON}
					</button>
				</div>
			)}

			{/* Idle: sample data and drop zone */}
			{state.status === "idle" && (
				<div className="space-y-6">
					{loaded && loadedBanner(true)}

					<div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
						<div className="bg-surface p-5 sm:p-8 rounded-card border border-surface-border shadow-sm flex flex-col justify-between space-y-4">
							<div className="space-y-3">
								<div className="w-12 h-12 mx-auto rounded-full bg-accent-light text-accent flex items-center justify-center font-bold text-xl">
									<SketchIcon name="box" className="w-7 h-7" />
								</div>
								<div className="space-y-1">
									<h2 className="text-base font-bold text-text-primary">
										{LOAD_STRINGS.SAMPLE_DATA_HEADING}
									</h2>
									<p className="text-xs text-text-secondary leading-relaxed">
										{LOAD_STRINGS.SAMPLE_DATA_DESC}
									</p>
								</div>
							</div>

							<button
								type="button"
								onClick={handleSampleData}
								className="w-full px-4 py-2.5 bg-accent hover:bg-accent-hover active:bg-accent/90 text-text-inverted text-sm font-medium rounded-button transition-colors shadow-sm whitespace-nowrap focus:outline-hidden focus:ring-2 focus:ring-accent focus:ring-offset-2"
							>
								{LOAD_STRINGS.SAMPLE_DATA_BUTTON}
							</button>
						</div>

						{/* biome-ignore lint/a11y/useKeyWithClickEvents: keyboard users reach the file input itself */}
						<section
							aria-label={LOAD_STRINGS.ARIA.DROPZONE}
							onDragOver={handleDragOver}
							onDragLeave={handleDragLeave}
							onDrop={handleDrop}
							onClick={handleDropZoneClick}
							className={`p-5 sm:p-8 border-2 border-dashed rounded-card text-center transition-colors cursor-pointer bg-surface flex flex-col items-center justify-center ${
								isDragOver
									? "border-primary bg-primary-light/20"
									: "border-surface-border hover:border-primary/50"
							}`}
						>
							<div className="max-w-md mx-auto space-y-4">
								<div className="w-12 h-12 mx-auto rounded-full bg-primary-light text-primary flex items-center justify-center font-bold text-xl">
									<SketchIcon name="folder" className="w-7 h-7" />
								</div>
								<div>
									<p className="text-base font-bold text-text-primary">
										{LOAD_STRINGS.DROPZONE_TITLE}
									</p>
									<p className="text-xs text-text-secondary mt-1">
										{LOAD_STRINGS.DROPZONE_SUBTITLE}
									</p>
								</div>

								<div className="flex items-center justify-center gap-2 text-xs text-text-muted">
									<span className="h-px w-12 bg-surface-border" />
									<span>{LOAD_STRINGS.DROPZONE_OR}</span>
									<span className="h-px w-12 bg-surface-border" />
								</div>

								<label className="inline-block px-4 py-2 bg-surface border border-surface-border text-text-primary hover:bg-surface-muted text-sm font-medium rounded-button transition-colors cursor-pointer shadow-sm focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2">
									<span>{LOAD_STRINGS.DROPZONE_BUTTON}</span>
									<input
										ref={fileInputRef}
										type="file"
										data-testid="file-input"
										aria-label={LOAD_STRINGS.DROPZONE_BUTTON}
										accept=".zip,.json"
										multiple
										className="sr-only"
										onChange={(e) => {
											if (e.target.files) {
												handleFilesSelected(Array.from(e.target.files));
											}
										}}
									/>
								</label>
							</div>
						</section>
					</div>
				</div>
			)}

			{clearData.modal}
		</div>
	);
}
