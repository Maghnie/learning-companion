// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

export interface SchemaFileEntry {
	allowed_columns: string[];
	allowed_nested?: Record<string, string[]>;
	allowed_actions?: string[];
	notes?: string;
}

export interface ExportSchema {
	version: string;
	description: string;
	_audit_notes?: Record<string, unknown>;
	files: Record<string, SchemaFileEntry>;
}

export interface FilteredOutput {
	filename: string;
	data: Record<string, unknown>[];
	warnings?: string[];
}
