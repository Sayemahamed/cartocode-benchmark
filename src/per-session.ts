/**
 * Prove per-session token savings across N fresh MCP sessions.
 *
 * Each iteration spawns a brand-new `npx @inqlab/code --mcp` process (exactly what
 * an editor does for a new session) and measures the tokens the agent must hold to
 * orient itself.
 *
 * Usage: node per-session.ts [--repo koa|chalk]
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

const N_SESSIONS = 3;

function t(enc: tok.Encoding, text: string): number {
  return tok.count(enc, text);
}

function fileTokens(enc: tok.Encoding, p: string): number {
  return t(enc, fs.readFileSync(p, "utf8"));
}

function mean(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

async function main(): Promise<void> {
  const repo = repoFromArgv();
  const enc = tok.build("cl100k_base");

  const libTokens = sourceFiles(repo).reduce(
    (sum, p) => sum + fileTokens(enc, p),
    0,
  );
  const allSourceTokens = allSourceFiles(repo).reduce(
    (sum, p) => sum + fileTokens(enc, p),
    0,
  );

  const perSession: Array<{
    session: number;
    protocol_tokens: number;
    graph_tokens: number;
  }> = [];

  for (let i = 0; i < N_SESSIONS; i++) {
    const session = new McpSession({
      project: repo.project,
      cwd: repoPath(repo),
      cli: "npx",
    });
    await session.start();
    try {
      const init = session.rawInitialize;
      const tools = await session.listTools();
      const initResult = (init.result ?? {}) as Record<string, unknown>;
      const instructions =
        (initResult.instructions as string | undefined) ?? "";
      const toolsPayload = JSON.stringify(tools.result ?? {});

      const ctx = await session.call("getArchitectureContext", {});
      const ctxText = contentText(ctx);

      perSession.push({
        session: i + 1,
        protocol_tokens: t(enc, instructions) + t(enc, toolsPayload),
        graph_tokens: t(enc, ctxText),
      });
      console.log(
        `session ${i + 1}: protocol=${perSession[i].protocol_tokens} ` +
          `graph=${perSession[i].graph_tokens}`,
      );
    } finally {
      session.close();
    }
  }

  const protocol = mean(perSession.map((x) => x.protocol_tokens));
  const graph = mean(perSession.map((x) => x.graph_tokens));
  const using = protocol + graph;

  const baseline = libTokens;
  const saving = baseline - using;

  const report = {
    sessions: perSession,
    protocol_tokens_per_session: protocol,
    graph_tokens_per_session: graph,
    cartocode_tokens_per_session: using,
    baseline_lib_tokens: baseline,
    baseline_js_repo_tokens: allSourceTokens,
    saving_vs_lib: saving,
    saving_vs_lib_pct: Number(((100 * saving) / baseline).toFixed(1)),
    saving_vs_js_repo_pct: Number(
      ((100 * (allSourceTokens - using)) / allSourceTokens).toFixed(1),
    ),
  };
  fs.writeFileSync(
    resultPath(repo, "per-session.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
