// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/** The payload the scrubber produces and the analytics read (schemas/graph-payload-schema.json). */

export type NodeType =
	| "User"
	| "Course"
	| "Lesson"
	| "PracticeSet"
	| "Chapter"
	| "StudentActionEvent";

export type EdgeType =
	| "ENROLLED_IN"
	| "COMPLETED"
	| "ATTEMPTED"
	| "PRACTICED"
	| "PART_OF";

export type JSONPrimitive = string | number | boolean | null;
export type NodeProperties = Record<string, JSONPrimitive>;

export interface GraphNode {
	id: string;
	type: NodeType;
	properties: NodeProperties;
}

export interface GraphEdge {
	id: string;
	type: EdgeType;
	/** GraphNode ids. */
	source: string;
	target: string;
	properties?: NodeProperties;
}

export const GRAPH_SCHEMA_VERSION = "2.0.0" as const;

export interface GraphPayload {
	schema_version: typeof GRAPH_SCHEMA_VERSION;
	generated_at: string; // ISO 8601, client clock
	nodes: GraphNode[];
	edges: GraphEdge[];
	warnings?: string[];
}
