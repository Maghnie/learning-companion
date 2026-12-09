// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { DASHBOARD_STRINGS } from "./dashboard-strings";

export function ThinEvidenceBadge() {
	return (
		<span className="inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-medium bg-status-warning/10 text-status-warning border border-status-warning/30 shrink-0">
			{DASHBOARD_STRINGS.CONFIDENCE_BADGE_THIN}
		</span>
	);
}
