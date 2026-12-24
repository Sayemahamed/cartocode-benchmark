/**
 * Shared shapes for the hand-journaled architecture graphs.
 *
 * A graph is the data an agent would send through `journalNodes` / `journalEdges`
 * over the MCP gateway: nodes keyed by file, then the outgoing edges each file's
 * nodes make.
 */

export type GraphNode = {
  path: string;
  group: string;
  description: string;
  parameters: Record<string, unknown> | "void";
  returns: Record<string, unknown> | "void";
  startLine: number;
};

export type EdgeTuple = [from: string, to: string, type: string];

export function n(
  path: string,
  group: string,
  description: string,
  parameters: Record<string, unknown> | "void",
  returns: Record<string, unknown> | "void",
  line: number,
): GraphNode {
  return { path, group, description, parameters, returns, startLine: line };
}

export const V = "void";
export const S = { type: "string" };
export const ANY = { type: "any" };
export const BOOL = { type: "boolean" };
export const ARR = { type: "string[]" };
export const OBJ = { type: "object" };
