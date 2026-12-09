// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/**
 * Whether the learner chose "don't show again" on the warning before
 * clearing their data. Settings can turn the warning back on.
 */
import { createStoredSetting, useSetting } from "./setting";

const skip = createStoredSetting<boolean>(
	"lc_skip_delete_warning",
	false,
	(text) => (text === "true" ? true : null),
);

/** True when clearing data should go ahead without asking. */
export const getSkipDeleteWarning = skip.get;
export const setSkipDeleteWarning = (value: boolean) =>
	skip.set(value ? true : null);
export const useSkipDeleteWarning = () => useSetting(skip);
