// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import JSZip from "jszip";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isAnalysisReady } from "../../data/analysisReady";
import { LOAD_ERRORS } from "../../data/load-errors";
import { getExportData } from "../../data/store";
import { loadSampleExport, resetLocalStore } from "../../data/testUtils";
import { useCourseCompletions } from "../../data/useAnalytics";
import { DELETE_MODAL_STRINGS } from "../../ui/delete-modal-strings";
import { LoadPage } from "./LoadPage";
import { LOAD_STRINGS } from "./load-strings";

async function createMockSampleZipBuffer(): Promise<ArrayBuffer> {
	const zip = new JSZip();
	zip.file(
		"production/courses_courseuserstate.json",
		'{"course_info_id": 101, "course_version_id": 1, "percent_complete": 50}\n',
	);
	zip.file(
		"production/categories_categoryuserstate.json",
		'{"category_info_id": 5, "level_number": 2}\n',
	);
	zip.file(
		"analytics/stg_events__student_action.json",
		'{"student_action_id": "sa-1", "action": "test_action", "created_at": "2026-08-23T00:00:00Z"}\n',
	);
	return zip.generateAsync({ type: "arraybuffer" });
}

/** Load at /load, and a stand-in dashboard. */
function renderLoad() {
	return render(
		<MemoryRouter initialEntries={["/load"]}>
			<Routes>
				<Route path="/load" element={<LoadPage />} />
				<Route path="/dashboard" element={<h1>Dashboard page</h1>} />
			</Routes>
		</MemoryRouter>,
	);
}

/** Stands in for a page already showing the data when a load finishes. */
function CourseCount() {
	return (
		<output data-testid="course-count">
			{useCourseCompletions().data?.length}
		</output>
	);
}

describe("Load Component", () => {
	beforeEach(() => {
		vi.stubGlobal(
			"fetch",
			vi.fn((url: string) => {
				if (url === "/sample_export.zip") {
					return createMockSampleZipBuffer().then(
						(buffer) =>
							({
								ok: true,
								status: 200,
								arrayBuffer: () => Promise.resolve(buffer),
							}) as unknown as Response,
					);
				}
				return Promise.reject(new Error(`Unexpected fetch: ${url}`));
			}),
		);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		resetLocalStore();
	});

	it("opens the file picker from anywhere on the drop zone", async () => {
		renderLoad();

		const input = await screen.findByTestId<HTMLInputElement>("file-input");
		const picker = vi.spyOn(input, "click");
		fireEvent.click(screen.getByText(LOAD_STRINGS.DROPZONE_TITLE));
		expect(picker).toHaveBeenCalledTimes(1);

		// The label opens it by itself; the zone does not open it again.
		picker.mockClear();
		fireEvent.click(screen.getByText(LOAD_STRINGS.DROPZONE_BUTTON));
		expect(picker).not.toHaveBeenCalled();
	});

	it("renders idle load dropzone and sample data option", async () => {
		renderLoad();

		await waitFor(() => {
			expect(screen.getByText(LOAD_STRINGS.DROPZONE_TITLE)).toBeInTheDocument();
		});
		expect(
			screen.getByRole("heading", { name: LOAD_STRINGS.PAGE_TITLE }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: LOAD_STRINGS.SAMPLE_DATA_BUTTON }),
		).toBeInTheDocument();
		expect(
			screen.queryByText(LOAD_STRINGS.EXISTING_DATA_BANNER_TITLE),
		).not.toBeInTheDocument();
	});

	it("shows loaded data and clears it from the tab", async () => {
		loadSampleExport();
		renderLoad();

		const clearBtn = await screen.findByRole("button", {
			name: LOAD_STRINGS.DELETE_DATA_BUTTON,
		});
		expect(
			screen.getByText(LOAD_STRINGS.EXISTING_DATA_BANNER_TITLE),
		).toBeInTheDocument();

		fireEvent.click(clearBtn);
		await screen.findByText(DELETE_MODAL_STRINGS.TITLE);
		fireEvent.click(
			screen.getByRole("button", { name: DELETE_MODAL_STRINGS.CONFIRM_BUTTON }),
		);

		await waitFor(() => {
			expect(
				screen.getByText(LOAD_STRINGS.DELETE_SUCCESS_NOTIFICATION),
			).toBeInTheDocument();
		});
		expect(getExportData()).toBeNull();
	});

	it("runs the sample data pathway: scrub and analyze at once, no Analyze button", async () => {
		renderLoad();

		fireEvent.click(
			await screen.findByRole("button", {
				name: LOAD_STRINGS.SAMPLE_DATA_BUTTON,
			}),
		);

		await screen.findByText(LOAD_STRINGS.SUMMARY_HEADING);
		expect(
			screen.getAllByText(LOAD_STRINGS.SAMPLE_DATA_BADGE)[0],
		).toBeInTheDocument();
		expect(
			screen.getByText(LOAD_STRINGS.SAMPLE_DATA_NOTICE),
		).toBeInTheDocument();
		expect(
			screen.getAllByText("courses_courseuserstate.json")[0],
		).toBeInTheDocument();
		// Download and load-another live in the "Data loaded" banner
		expect(
			screen.getByRole("button", { name: LOAD_STRINGS.DOWNLOAD_BUTTON }),
		).toBeInTheDocument();

		// Already analyzed: kept in the tab, flagged for the navbar, and the
		// page stays here.
		const kept = getExportData();
		expect(kept?.payload.nodes.map((node) => node.type)).toContain("Course");
		expect(kept?.filteredOutputs.map((o) => o.filename)).toContain(
			"courses_courseuserstate.json",
		);
		expect(kept?.isSampleData).toBe(true);
		expect(isAnalysisReady()).toBe(true);
		expect(screen.queryByRole("button", { name: /analyze/i })).toBeNull();
		expect(
			screen.queryByRole("heading", { name: "Dashboard page" }),
		).toBeNull();
		// Only the sample bundle was fetched: nothing was uploaded.
		expect(vi.mocked(fetch).mock.calls.map(([url]) => url)).toEqual([
			"/sample_export.zip",
		]);
	});

	it("processes a user's file and keeps it right away", async () => {
		renderLoad();

		const file = new File(
			[
				'{"course_info_id": 202, "percent_complete": 100}\n{"invalid_json": true}\n',
			],
			"courses_courseuserstate.json",
			{ type: "application/json" },
		);
		fireEvent.change(await screen.findByTestId("file-input"), {
			target: { files: [file] },
		});

		await screen.findByText(LOAD_STRINGS.SUMMARY_HEADING);
		expect(
			screen.getByText(LOAD_STRINGS.PERSONAL_EXPORT_BADGE),
		).toBeInTheDocument();
		expect(getExportData()?.payload.nodes.map((node) => node.id)).toContain(
			"Course:202",
		);
	});

	it("remembers the summary and the download after leaving the page", async () => {
		renderLoad();
		fireEvent.click(
			await screen.findByRole("button", {
				name: LOAD_STRINGS.SAMPLE_DATA_BUTTON,
			}),
		);
		await screen.findByText(LOAD_STRINGS.SUMMARY_HEADING);
		// Leaving unmounts the page; the data stays in the tab.
		cleanup();

		renderLoad();
		expect(
			await screen.findByText(LOAD_STRINGS.SUMMARY_HEADING),
		).toBeInTheDocument();
		expect(
			screen.getAllByText(LOAD_STRINGS.SAMPLE_DATA_BADGE)[0],
		).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: LOAD_STRINGS.DOWNLOAD_BUTTON }),
		).toBeInTheDocument();
		expect(
			screen.getByText(LOAD_STRINGS.EXISTING_DATA_BANNER_TITLE),
		).toBeInTheDocument();
	});

	it("drops the cleared message once new data is loaded", async () => {
		loadSampleExport();
		renderLoad();
		fireEvent.click(
			await screen.findByRole("button", {
				name: LOAD_STRINGS.DELETE_DATA_BUTTON,
			}),
		);
		await screen.findByText(DELETE_MODAL_STRINGS.TITLE);
		fireEvent.click(
			screen.getByRole("button", { name: DELETE_MODAL_STRINGS.CONFIRM_BUTTON }),
		);
		await screen.findByText(LOAD_STRINGS.DELETE_SUCCESS_NOTIFICATION);

		const file = new File(
			['{"course_info_id": 303, "percent_complete": 10}\n'],
			"courses_courseuserstate.json",
			{ type: "application/json" },
		);
		fireEvent.change(screen.getByTestId("file-input"), {
			target: { files: [file] },
		});
		await screen.findByText(LOAD_STRINGS.PERSONAL_EXPORT_BADGE);
		expect(
			screen.queryByText(LOAD_STRINGS.DELETE_SUCCESS_NOTIFICATION),
		).toBeNull();
		const ids = getExportData()?.payload.nodes.map((node) => node.id) ?? [];
		expect(ids).toContain("Course:303");
	});

	it("renders progress bar during processing state", async () => {
		renderLoad();

		fireEvent.click(
			await screen.findByRole("button", {
				name: LOAD_STRINGS.SAMPLE_DATA_BUTTON,
			}),
		);

		await waitFor(() => {
			expect(
				screen.getByRole("progressbar", { name: "Load progress" }),
			).toBeInTheDocument();
		});
	});

	it("shows the no-valid-files error for a zip of CSV files, which are skipped", async () => {
		renderLoad();

		const zip = new JSZip();
		zip.file(
			"production/courses_courseuserstate.csv",
			"course_info_id,percent_complete\n101,50\n",
		);
		const zipFile = new File(
			[await zip.generateAsync({ type: "blob" })],
			"heavy.zip",
			{ type: "application/zip" },
		);
		fireEvent.change(await screen.findByTestId("file-input"), {
			target: { files: [zipFile] },
		});

		await screen.findByText(LOAD_STRINGS.ERROR_TITLE);
		expect(screen.getByText(LOAD_ERRORS.NO_VALID_FILES)).toBeInTheDocument();
	});

	it("updates what is already on screen when a load finishes", async () => {
		render(
			<MemoryRouter>
				<LoadPage />
				<CourseCount />
			</MemoryRouter>,
		);
		expect(screen.getByTestId("course-count")).toHaveTextContent("0");

		fireEvent.click(
			await screen.findByRole("button", {
				name: LOAD_STRINGS.SAMPLE_DATA_BUTTON,
			}),
		);
		await screen.findByText(LOAD_STRINGS.SUMMARY_HEADING);
		expect(screen.getByTestId("course-count")).toHaveTextContent("1");
	});

	it("shows a timeout message when the sample download stalls", async () => {
		vi.mocked(fetch).mockImplementationOnce(() =>
			Promise.reject(new DOMException("signal timed out", "TimeoutError")),
		);
		renderLoad();
		fireEvent.click(
			await screen.findByRole("button", {
				name: LOAD_STRINGS.SAMPLE_DATA_BUTTON,
			}),
		);
		expect(
			await screen.findByText(LOAD_STRINGS.SAMPLE_DATA_TIMEOUT),
		).toBeInTheDocument();
	});
});
