/**
 * Measure the one-time graph build cost and compute break-even.
 *
 * Build cost = tokens an agent must spend to create the graph:
 *   - read the source files (input tokens)
 *   - emit journalNodes / journalEdges payloads (output tokens)
 * Per-session cost = MCP protocol overhead + graph reads.
 * Baseline per-session cost = re-reading the same source.
 *
 * Usage: node breakeven.ts [--repo koa|chalk]
 */

import * as fs from "node:fs";
import * as path from "node:path";

import { McpSession, contentText } from "./mcp-client.ts";
import { repoFromArgv, repoPath, resultPath, sourceFiles } from "./repos.ts";
import * as tok from "./tiktoken-lite.ts";

function t(enc: tok.Encoding, text: string): number {
  return tok.count(enc, text);
}

type Results = {
  session_protocol_overhead_tokens: number;
  graph_context_tokens: number;
  lib_tokens: number;
};

async function main(): Promise<void> {
  const repo = repoFromArgv();
  const enc = tok.build("cl100k_base");
  const res = JSON.parse(
    fs.readFileSync(resultPath(repo, "results.json"), "utf8"),
  ) as Results;

  // ---- tokens to READ the source being journaled ----
  const readText = sourceFiles(repo)
    .map((p) => fs.readFileSync(p, "utf8"))
    .join("\n");
  const readTokens = t(enc, readText);

  // ---- tokens to EMIT the journal payloads ----
  const nodePayload = JSON.stringify({
    nodes: Object.values(repo.graph.FILES).flat(),
  });
  const edgePayload = JSON.stringify({
    edges: Object.values(repo.graph.EDGES)
      .flat()
      .map(([from, to, type]) => ({ from, to, type })),
  });
  const writeTokens = t(enc, nodePayload) + t(enc, edgePayload);

  const buildTokens = readTokens + writeTokens;

  const perSessionUsing =
    res.session_protocol_overhead_tokens + res.graph_context_tokens;
  const perSessionBaseline = res.lib_tokens;
  const perSessionSaving = perSessionBaseline - perSessionUsing;
  const breakEvenSessions = buildTokens / perSessionSaving;

  const out = {
    build_read_tokens: readTokens,
    build_write_tokens: writeTokens,
    build_total_tokens: buildTokens,
    per_session_using_tokens: perSessionUsing,
    per_session_baseline_tokens: perSessionBaseline,
    per_session_saving_tokens: perSessionSaving,
    break_even_sessions: Number(breakEvenSessions.toFixed(2)),
  };
  fs.writeFileSync(
    resultPath(repo, "breakeven.json"),
    JSON.stringify(out, null, 2),
  );
  console.log(JSON.stringify(out, null, 2));

  // ---- sanity check: the graph answers a real architecture question ----
  const session = new McpSession({
    project: repo.project,
    cwd: repoPath(repo),
    cli: "npx",
  });
  await session.start();
  try {
    await session.listTools();
    const q = await session.call("getArchitectureContext", {
      node: repo.probes.upstreamNode,
      direction: "upstream",
      depth: 2,
    });
    console.log(`\n--- upstream of ${repo.probes.upstreamNode} ---`);
    console.log(contentText(q).slice(0, 900));
  } finally {
    session.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
