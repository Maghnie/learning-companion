// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import bookUrl from "../../assets/sketch/icon-book.webp";
import boxUrl from "../../assets/sketch/icon-box.webp";
import bulbUrl from "../../assets/sketch/icon-bulb.webp";
import chartUrl from "../../assets/sketch/icon-chart.webp";
import cloudUrl from "../../assets/sketch/icon-cloud.webp";
import downloadUrl from "../../assets/sketch/icon-download.webp";
import folderUrl from "../../assets/sketch/icon-folder.webp";
import gearUrl from "../../assets/sketch/icon-gear.webp";
import laptopUrl from "../../assets/sketch/icon-laptop.webp";
import moonUrl from "../../assets/sketch/icon-moon.webp";
import retryUrl from "../../assets/sketch/icon-retry.webp";
import trashUrl from "../../assets/sketch/icon-trash.webp";
import trayUrl from "../../assets/sketch/icon-tray.webp";

const ICONS = {
	book: bookUrl,
	box: boxUrl,
	bulb: bulbUrl,
	chart: chartUrl,
	cloud: cloudUrl,
	download: downloadUrl,
	folder: folderUrl,
	gear: gearUrl,
	laptop: laptopUrl,
	moon: moonUrl,
	retry: retryUrl,
	trash: trashUrl,
	tray: trayUrl,
} as const;

export type SketchIconName = keyof typeof ICONS;

/**
 * A hand-drawn icon, used as a mask so it is drawn in the current text
 * colour and follows the theme like the rest of the ink (see .sketch-icon).
 */
export function SketchIcon({
	name,
	className = "w-5 h-5",
}: {
	name: SketchIconName;
	className?: string;
}) {
	const url = `url(${ICONS[name]})`;
	return (
		<span
			aria-hidden="true"
			data-icon={name}
			className={`sketch-icon shrink-0 bg-current ${className}`}
			style={{ maskImage: url, WebkitMaskImage: url }}
		/>
	);
}
