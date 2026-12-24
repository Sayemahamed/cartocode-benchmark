/**
 * Token benchmark for CartoCode (@inqlab/code) on a pinned repo checkout.
 *
 * Measures, in cl100k_base tokens:
 *   - per-session protocol cost (initialized instructions + tools/list)
 *   - cost of loading the architecture graph in a fresh session
 *   - cost of reading the same architecture from source files
 *   - focused lookup cost (searchNodes / single-node subgraph)
 *   - build cost (journaling) to compute break-even on repeat sessions
 *
 * Usage: node benchmark.ts [--repo koa|chalk]
 */

import * as fs from "node:fs";
import * as path from "node:path";

import { McpSession, contentText } from "./mcp-client.ts";
import {
  allSourceFiles,
  repoFromArgv,
  repoPath,
  resultPath,
  sourceFiles,
} from "./repos.ts";
import * as tok from "./tiktoken-lite.ts";

function t(enc: tok.Encoding, text: string): number {
  return tok.count(enc, text);
}

function readText(p: string): string {
  return fs.readFileSync(p, "utf8");
}

function bytesOf(paths: string[]): number {
  let total = 0;
  for (const p of paths) total += fs.statSync(p).size;
  return total;
}

function round2(n: number): number {
  return Number(n.toFixed(2));
}

async function main(): Promise<void> {
  const repo = repoFromArgv();
  const enc = tok.build("cl100k_base");

  const libFiles = sourceFiles(repo);
  const libText = libFiles.map(readText).join("\n");
  const allSource = allSourceFiles(repo);
  const allSourceText = allSource.map(readText).join("\n");

  const docPaths = repo.docs.map((d) => repoPath(repo, d));
  const docText = docPaths
    .filter((p) => fs.existsSync(p))
    .map(readText)
    .join("\n");

  const results: Record<string, number> = {};
  results.lib_files = libFiles.length;
  results.lib_bytes = bytesOf(libFiles);
  results.lib_tokens = t(enc, libText);
  results.all_js_files = allSource.length;
  results.all_js_bytes = bytesOf(allSource);
  results.all_js_tokens = t(enc, allSourceText);
  results.docs_tokens = t(enc, docText);

  // --- fresh MCP session (what a NEW session costs before any tool use) ---
  const session = new McpSession({
    project: repo.project,
    cwd: repoPath(repo),
    cli: "npx",
  });
  await session.start();
  try {
    const init = session.rawInitialize;
    const tools = await session.listTools();

    // initialize result carries server instructions: an MCP client puts this in context
    const initResult = (init.result ?? {}) as Record<string, unknown>;
    const initInstructions =
      (initResult.instructions as string | undefined) ?? "";
    const initPayload = JSON.stringify(initResult);
    const toolsPayload = JSON.stringify(tools.result ?? {});

    results.mcp_instructions_tokens = t(enc, initInstructions);
    results.mcp_initialize_result_tokens = t(enc, initPayload);
    results.mcp_tools_list_tokens = t(enc, toolsPayload);
    results.session_protocol_overhead_tokens =
      t(enc, initInstructions) + t(enc, toolsPayload);

    // full architecture graph (the "read this instead of source" payload)
    const ctx = await session.call("getArchitectureContext", {});
    const ctxText = contentText(ctx);
    results.graph_context_tokens = t(enc, ctxText);
    results.graph_context_bytes = Buffer.byteLength(ctxText, "utf8");
    const graph = JSON.parse(ctxText) as {
      nodes?: unknown[];
      edges?: unknown[];
    };
    results.graph_nodes = graph.nodes?.length ?? 0;
    results.graph_edges = graph.edges?.length ?? 0;

    // focused lookups a new session actually does
    const search = await session.call("searchNodes", {
      query: repo.probes.search,
    });
    results.search_nodes_tokens = t(enc, contentText(search));

    const node = await session.call("getArchitectureContext", {
      node: repo.probes.node,
      depth: repo.probes.depth,
    });
    const nodeText = contentText(node);
    results.focused_subgraph_tokens = t(enc, nodeText);
    results.focused_subgraph_bytes = Buffer.byteLength(nodeText, "utf8");

    // markdown export for docs
    const exp = await session.call("exportArchitecture", {
      format: "markdown",
    });
    results.export_markdown_tokens = t(enc, contentText(exp));
  } finally {
    session.close();
  }

  // --- comparisons ---
  // A new session that just needs orientation:
  //   baseline: read the source files
  //   cartocode: protocol overhead + graph context
  const cartocodeOrient =
    results.session_protocol_overhead_tokens + results.graph_context_tokens;
  results.cartocode_orient_tokens = cartocodeOrient;
  results.baseline_lib_tokens = results.lib_tokens;
  results.saved_vs_lib = results.lib_tokens - cartocodeOrient;
  results.saved_vs_lib_pct = round2(
    (100.0 * results.saved_vs_lib) / results.lib_tokens,
  );

  // Whole repo source as baseline
  results.saved_vs_all_js = results.all_js_tokens - cartocodeOrient;
  results.saved_vs_all_js_pct = round2(
    (100.0 * results.saved_vs_all_js) / results.all_js_tokens,
  );

  // Focused lookup: one node vs the whole source tree, for a session that
  // already paid the protocol overhead.
  results.saved_focused_vs_file =
    results.lib_tokens -
    (results.session_protocol_overhead_tokens +
      results.focused_subgraph_tokens);

  const outPath = resultPath(repo, "results.json");
  fs.writeFileSync(outPath, JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
