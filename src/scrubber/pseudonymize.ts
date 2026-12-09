// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/** A random token for the User node id, never derived from the export. */
export function generatePseudonymToken(): string {
	return crypto.randomUUID();
}

/** The `User` node id for a pseudonym token. */
export function getPseudonymousUserNodeId(token: string): string {
	return `User:${token}`;
}
