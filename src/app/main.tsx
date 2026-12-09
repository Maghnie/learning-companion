// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { startPipelineWorker } from "../data/pipelineClient.ts";
import { getExportData } from "../data/store.ts";
import { initFontWidth } from "../features/settings/fontWidth.ts";
import { initTheme, ThemeProvider } from "../ui/theme/ThemeContext.tsx";
import { App } from "./App.tsx";
import "./index.css";

// Before the first paint, so neither flashes.
initTheme();
initFontWidth();

// Started now so it is fetched while online: loads must work offline later.
startPipelineWorker();

// The export data lives only in this tab: ask before a reload or close drops it.
window.addEventListener("beforeunload", (event) => {
	if (getExportData() !== null) event.preventDefault();
});

const rootElement = document.getElementById("root");
if (rootElement) {
	createRoot(rootElement).render(
		<StrictMode>
			<BrowserRouter>
				<ThemeProvider>
					<App />
				</ThemeProvider>
			</BrowserRouter>
		</StrictMode>,
	);
}
