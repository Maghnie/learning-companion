// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import {
	type ReactNode,
	useCallback,
	useEffect,
	useId,
	useRef,
	useState,
} from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { setAnalysisReady, useAnalysisReady } from "../data/analysisReady";
import { SketchIcon } from "../ui/icons/SketchIcon";
import { SketchArt } from "../ui/SketchArt";
import { ThemeToggle } from "../ui/theme/ThemeToggle";
import { useDismiss } from "../ui/useDismiss";
import { APP_STRINGS } from "./app-strings";
import { SiteFooter } from "./SiteFooter";

interface LayoutProps {
	children?: ReactNode;
}

/**
 * Each link is underlined, when active, with a ribbon cut from a different
 * gore of the balloon drawing (see index.css, .sketch-ribbon).
 */
const NAV_ITEMS: Array<{
	to: string;
	label: string;
	ribbon: string;
	end?: boolean;
}> = [
	{ to: "/", label: APP_STRINGS.NAV.HOME, ribbon: "ribbon-shapes", end: true },
	{ to: "/load", label: APP_STRINGS.NAV.LOAD, ribbon: "ribbon-ops" },
	{
		to: "/dashboard",
		label: APP_STRINGS.NAV.DASHBOARD,
		ribbon: "ribbon-numbers",
	},
	{ to: "/help", label: APP_STRINGS.NAV.HELP, ribbon: "ribbon-shapes" },
	{ to: "/about", label: APP_STRINGS.NAV.ABOUT, ribbon: "ribbon-numbers" },
];

const SITE_ORIGIN = "https://learn.maghnie.com";

/** The path without a trailing slash; "/" for the home page. */
const toRoute = (pathname: string) => pathname.replace(/\/+$/, "") || "/";
const INDEXABLE_PATHS = new Set(NAV_ITEMS.map((i) => i.to).concat("/settings"));

/**
 * Points search engines at one URL per page, whatever the host (www, preview
 * deployments), trailing slash or query string the page was reached by. Pages
 * that are not real routes (the 404) get no canonical.
 */
function useCanonicalUrl(pathname: string) {
	useEffect(() => {
		const path = toRoute(pathname);
		let link = document.head.querySelector<HTMLLinkElement>(
			'link[rel="canonical"]',
		);
		if (!INDEXABLE_PATHS.has(path)) {
			link?.remove();
			return;
		}
		if (!link) {
			link = document.createElement("link");
			link.rel = "canonical";
			document.head.appendChild(link);
		}
		link.href = SITE_ORIGIN + path;
	}, [pathname]);
}

/** Page names for the tab title; the home page uses the app name alone. */
const PAGE_NAMES = new Map<string, string>([
	...NAV_ITEMS.filter((i) => i.to !== "/").map(
		(i) => [i.to, i.label] as [string, string],
	),
	["/settings", APP_STRINGS.SETTINGS_LABEL],
]);

/**
 * Names each page in the browser tab ("Dashboard · Learning Companion"), so
 * bookmarks, history, search results and screen readers can tell pages apart.
 */
function useDocumentTitle(pathname: string) {
	useEffect(() => {
		const path = toRoute(pathname);
		const page = PAGE_NAMES.get(path);
		document.title =
			path === "/"
				? APP_STRINGS.APP_NAME
				: APP_STRINGS.PAGE_TITLE(page ?? APP_STRINGS.NOT_FOUND_PAGE);
	}, [pathname]);
}

const SIDE_LINK =
	"text-sm font-medium text-text-secondary hover:text-text-primary underline decoration-2 decoration-primary/30 underline-offset-4 hover:decoration-primary transition-colors rounded-sm";

const FOCUS_RING = "focus-ring focus-visible:ring-offset-surface";

/**
 * A callout beside the Dashboard link once a load has been analyzed, until
 * the learner opens the dashboard or dismisses it. Under the link on the
 * top bar; to its side in the desktop sidebar.
 */
function AnalysisReadyHint() {
	return (
		<div
			role="status"
			className="relative z-20 w-max max-w-[16rem] mt-2 ms-3 sm:absolute sm:ms-0 sm:top-full sm:start-1/2 sm:-translate-x-1/2 lg:top-1/2 lg:mt-0 lg:start-full lg:ms-3 lg:translate-x-0 lg:-translate-y-1/2"
		>
			{/* The arrow, pointing at the link. */}
			<span
				aria-hidden="true"
				className="absolute w-3 h-3 rotate-45 bg-accent -top-1.5 start-4 sm:start-1/2 sm:-translate-x-1/2 lg:top-1/2 lg:-start-1.5 lg:translate-x-0 lg:-translate-y-1/2"
			/>
			<div className="relative flex items-center gap-2 ps-3 pe-1.5 py-1.5 rounded-button bg-accent text-text-inverted text-xs font-medium shadow-card">
				<span>{APP_STRINGS.ANALYSIS_READY}</span>
				<button
					type="button"
					onClick={() => setAnalysisReady(false)}
					aria-label={APP_STRINGS.ANALYSIS_READY_DISMISS}
					className="px-1.5 rounded-sm hover:bg-text-inverted/20 focus:outline-hidden focus:ring-2 focus:ring-text-inverted"
				>
					×
				</button>
			</div>
		</div>
	);
}

/** Pop-over sheet the narrow top bar's menu opens into. */
const MENU_SHEET =
	"absolute top-full end-4 mt-2 z-30 min-w-48 flex-col gap-1 p-3 bg-surface-card border border-surface-border rounded-card shadow-card";

/**
 * Opens and closes the top bar's menu; it closes on navigation, Escape and
 * a click outside the header.
 */
function useMenu(pathname: string) {
	const [open, setOpen] = useState(false);
	const ref = useRef<HTMLElement>(null);
	const close = useCallback(() => setOpen(false), []);
	// biome-ignore lint/correctness/useExhaustiveDependencies: close on every navigation
	useEffect(close, [pathname]);
	useDismiss(ref, open, close);
	return { open, setOpen, ref };
}

/**
 * The app is a sketchbook: on wide screens the navigation is its bound edge,
 * a sidebar with the spiral binding photographed from the drawings and the
 * balloon, drifting gently, as the mark. On narrow screens the same header
 * folds into a one-row top bar bound along its lower edge, and whatever does
 * not fit on it goes into the tray menu: on phones every link, on tablets
 * the mode and settings. The sketchbook ends in a bottom edge, and the
 * footer sits on the desk below.
 */
export function Layout({ children }: LayoutProps) {
	const { pathname } = useLocation();
	useCanonicalUrl(pathname);
	useDocumentTitle(pathname);
	const analysisReady = useAnalysisReady();
	const onDashboard = pathname.startsWith("/dashboard");
	// Home draws its own balloon (from sm up), so the mark steps aside.
	const onHome = toRoute(pathname) === "/";
	const menu = useMenu(pathname);
	const menuId = useId();
	const showHint = analysisReady && !onDashboard;
	// Opening the dashboard is what the hint asks for, so it is done then.
	useEffect(() => {
		if (onDashboard) setAnalysisReady(false);
	}, [onDashboard]);

	return (
		<div className="min-h-screen flex flex-col bg-desk font-sans text-text-primary">
			{/* The sticky sidebar stays inside the sketchbook, so its binding
			    ends where the pages do. It is stacked above everything on the
			    page (raised bubbles, tooltips) but the modal, so nothing
			    scrolls over the top bar. */}
			<div className="sketch-notebook bg-surface-muted min-h-screen flex flex-col lg:flex-row">
				<header
					ref={menu.ref}
					className="sticky top-0 z-40 bg-surface lg:h-screen lg:w-60 xl:w-64 lg:shrink-0"
				>
					<div className="relative h-full flex items-center gap-3 px-4 pt-2 pb-4 lg:flex-col lg:items-stretch lg:gap-0 lg:ps-6 lg:pe-10 lg:py-8">
						<Link
							to="/"
							className={`group flex items-center gap-2 min-w-0 lg:order-2 lg:mt-auto lg:mb-5 lg:flex-col lg:items-start lg:gap-3 rounded-sm ${FOCUS_RING}`}
						>
							<SketchArt
								name="balloon"
								className={`${onHome ? "block sm:hidden" : "block"} transition-transform duration-500 group-hover:-translate-y-1 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0`}
								imgClassName="sketch-drift [--drift-rise:-2px] lg:[--drift-rise:-6px] h-11 w-auto lg:h-28"
							/>
							<span className="flex flex-col leading-tight">
								<span className="text-lg lg:text-xl font-bold text-text-primary group-hover:text-primary transition-colors">
									{APP_STRINGS.APP_NAME}
								</span>
							</span>
						</Link>

						{/* Holds everything but the mark: a pop-over sheet on phones,
						    the rest of the row on tablets. On desktops it steps out of
						    the way (display: contents) so the sidebar can order its
						    parts: the links at the top and the foot at the bottom, the
						    same on every page, and the mark just above the foot, where
						    a balloon that comes and goes moves nothing else. */}
						<div
							id={menuId}
							className={`${menu.open ? "flex" : "hidden"} ${MENU_SHEET} sm:static sm:z-auto sm:mt-0 sm:min-w-0 sm:flex sm:flex-row sm:items-center sm:gap-0 sm:p-0 sm:bg-transparent sm:border-0 sm:rounded-none sm:shadow-none sm:ms-auto lg:contents`}
						>
							<nav
								className="lg:order-1"
								aria-label={APP_STRINGS.MAIN_NAV_LABEL}
							>
								<ul className="flex flex-col items-stretch sm:flex-row sm:items-center sm:gap-1 md:gap-2 lg:flex-col lg:items-stretch lg:gap-1">
									{NAV_ITEMS.map((item) => (
										<li key={item.to} className="relative">
											<NavLink
												to={item.to}
												end={item.end}
												className={({ isActive }) =>
													`group relative flex flex-col items-start px-3 pt-2 pb-2.5 lg:px-2 rounded-button text-sm lg:text-base font-medium transition-colors ${FOCUS_RING} ${
														isActive
															? "text-text-primary"
															: "text-text-secondary hover:text-text-primary"
													}`
												}
											>
												{({ isActive }) => (
													<>
														<span>{item.label}</span>
														<span
															aria-hidden="true"
															className={`sketch-ribbon ${item.ribbon} mt-1 h-2 lg:h-2.5 w-full rounded-[2px] transition-opacity ${
																isActive
																	? ""
																	: "opacity-0! group-hover:opacity-40! motion-reduce:transition-none"
															}`}
														/>
													</>
												)}
											</NavLink>
											{item.to === "/dashboard" && showHint && (
												<AnalysisReadyHint />
											)}
										</li>
									))}
								</ul>
							</nav>

							{/* Mode and settings: in the phone sheet under the links; their
						    own sheet on tablets; the sidebar's foot on desktops. */}
							<div
								className={`flex flex-col items-start gap-3 mt-2 pt-3 px-3 pb-1 border-t border-dashed border-surface-border sm:mt-2 sm:pt-3 sm:px-3 sm:pb-3 sm:border-t ${menu.open ? "sm:flex" : "sm:hidden"} sm:absolute sm:top-full sm:end-4 sm:z-30 sm:min-w-48 sm:bg-surface-card sm:border sm:border-surface-border sm:rounded-card sm:shadow-card lg:static lg:z-auto lg:min-w-0 lg:order-3 lg:flex lg:gap-2 lg:mt-0 lg:px-0 lg:pb-0 lg:pt-4 lg:bg-transparent lg:border-0 lg:border-t lg:rounded-none lg:shadow-none`}
							>
								<ThemeToggle variant="text" className={SIDE_LINK} />
								<Link
									to="/settings"
									className={`inline-flex items-center gap-1.5 ${SIDE_LINK} ${FOCUS_RING}`}
								>
									<SketchIcon name="gear" className="w-4 h-4" />
									{APP_STRINGS.SETTINGS_LABEL}
								</Link>
							</div>
						</div>

						{/* The tray: opens what does not fit on the top bar. */}
						<button
							type="button"
							onClick={() => menu.setOpen((o) => !o)}
							aria-expanded={menu.open}
							aria-controls={menuId}
							aria-label={APP_STRINGS.MENU_LABEL}
							title={APP_STRINGS.MENU_LABEL}
							className={`relative ms-auto sm:ms-0 lg:hidden shrink-0 p-0 rounded-button text-text-secondary hover:text-text-primary hover:bg-surface-muted transition-colors ${FOCUS_RING} ${menu.open ? "bg-surface-muted text-text-primary" : ""}`}
						>
							<SketchIcon name="tray" className="block w-[33px] h-[33px]" />
							{/* On phones the Dashboard link, and its hint, are in the
							    menu: a dot says something is waiting there. */}
							{showHint && !menu.open && (
								<span
									aria-hidden="true"
									className="sm:hidden absolute top-1 end-1 w-2.5 h-2.5 rounded-full bg-accent ring-2 ring-surface"
								/>
							)}
						</button>

						{/* The spiral binding: along the bottom of the top bar, down the
					    sidebar's edge on wide screens. */}
						<span
							aria-hidden="true"
							className="sketch-spiral-h pointer-events-none absolute inset-x-0 -bottom-2 h-4 lg:hidden"
						/>
						<span
							aria-hidden="true"
							className="sketch-spiral-v pointer-events-none absolute inset-y-0 -end-2 w-6 hidden lg:block"
						/>
					</div>
				</header>

				<div className="grow min-w-0 flex flex-col">
					<main className="grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-10 pt-10 pb-8 lg:py-10">
						{children ?? <Outlet />}
					</main>

					{/* The last line drawn on the page. */}
					<div aria-hidden="true" className="px-4 sm:px-6 lg:px-10 pb-6">
						<div className="max-w-7xl mx-auto flex gap-2 h-3">
							<span className="sketch-ribbon ribbon-ops grow rounded-[2px]" />
							<span className="sketch-ribbon ribbon-numbers grow rounded-[2px]" />
							<span className="sketch-ribbon ribbon-shapes grow rounded-[2px]" />
						</div>
					</div>
				</div>
			</div>

			<SiteFooter />
		</div>
	);
}
