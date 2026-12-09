// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import type { TimeBucketResult } from "../../../data/analytics/rhythm";
import { DASHBOARD_STRINGS } from "../dashboard-strings";
import { formatPercent } from "./chartUtils";

const S = DASHBOARD_STRINGS.INSIGHTS;

/** Hours or weekdays as a table: answers, first tries, share right, likely range, stands out. */
export function BucketTable<T extends TimeBucketResult>({
	heading,
	rows,
	label,
}: {
	/** The first column's heading. */
	heading: string;
	rows: T[];
	label: (row: T) => string;
}) {
	return (
		<table className="w-full text-sm text-left">
			<thead className="text-xs text-text-muted">
				<tr>
					<th className="py-1 pr-3 font-medium">{heading}</th>
					<th className="py-1 pr-3 font-medium text-right">
						{S.TABLE_ANSWERS}
					</th>
					<th className="py-1 pr-3 font-medium text-right">
						{S.TABLE_FIRST_TRIES}
					</th>
					<th className="py-1 pr-3 font-medium text-right">
						{S.TABLE_ACCURACY}
					</th>
					<th className="py-1 pr-3 font-medium">{S.TABLE_RANGE}</th>
					<th className="py-1 font-medium">{S.TABLE_STANDS_OUT}</th>
				</tr>
			</thead>
			<tbody className="text-text-secondary">
				{rows.map((row) => (
					<tr key={label(row)} className="border-t border-surface-border">
						<td className="py-1 pr-3 tabular-nums">{label(row)}</td>
						<td className="py-1 pr-3 text-right tabular-nums">
							{row.answeredCount}
						</td>
						<td className="py-1 pr-3 text-right tabular-nums">
							{row.firstTryCount}
						</td>
						<td className="py-1 pr-3 text-right tabular-nums">
							{formatPercent(row.accuracy)}
						</td>
						<td className="py-1 pr-3 tabular-nums">
							{row.accuracyLow === null || row.accuracyHigh === null
								? "–"
								: `${formatPercent(row.accuracyLow)}–${formatPercent(row.accuracyHigh)}`}
						</td>
						<td className="py-1">{S.STANDS_OUT[row.standsOut]}</td>
					</tr>
				))}
			</tbody>
		</table>
	);
}
