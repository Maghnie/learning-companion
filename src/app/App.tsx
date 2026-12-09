// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { Link, Route, Routes } from "react-router-dom";
import { AboutPage } from "../features/about/AboutPage";
import { DashboardPage } from "../features/dashboard";
import { HelpPage } from "../features/help/HelpPage";
import { Home } from "../features/home/Home";
import { LoadPage } from "../features/load";
import { SettingsPage } from "../features/settings/SettingsPage";
import { SketchArt } from "../ui/SketchArt";
import { APP_STRINGS } from "./app-strings";
import { Layout } from "./Layout";

/**
 * The 404: the tree, and the message beside it, a little below its leaves,
 * as if the learner had sat down under it for a moment.
 */
function NotFound() {
	return (
		<div
			className="min-h-[60vh] flex flex-col md:flex-row items-center md:items-start justify-center gap-6 md:gap-2 py-6"
			data-testid="not-found"
		>
			<SketchArt
				name="tree"
				className="block shrink-0 pointer-events-none"
				imgClassName="w-56 sm:w-72 lg:w-80 h-auto"
			/>
			<div className="max-w-md space-y-4 text-center md:text-start md:mt-40 lg:mt-48">
				<h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-text-primary">
					{APP_STRINGS.NOT_FOUND_TITLE}
				</h1>
				<p className="text-xl sm:text-2xl text-text-secondary leading-relaxed">
					{APP_STRINGS.NOT_FOUND_MESSAGE}
				</p>
				<Link
					to="/"
					className="inline-block text-base font-semibold text-primary hover:text-primary-hover underline decoration-2 decoration-primary/30 underline-offset-4 hover:decoration-primary transition-colors rounded-sm focus-ring"
				>
					{APP_STRINGS.NOT_FOUND_HOME_LINK}
				</Link>
			</div>
		</div>
	);
}

export function App() {
	return (
		<Routes>
			<Route path="/" element={<Layout />}>
				<Route index element={<Home />} />
				<Route path="dashboard" element={<DashboardPage />} />
				<Route path="load" element={<LoadPage />} />
				<Route path="help" element={<HelpPage />} />
				<Route path="about" element={<AboutPage />} />
				<Route path="settings" element={<SettingsPage />} />
				<Route path="*" element={<NotFound />} />
			</Route>
		</Routes>
	);
}
