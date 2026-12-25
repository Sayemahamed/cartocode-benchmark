/**
 * Benchmark targets.
 *
 * Each repo is a pinned checkout under repos/<name>, a CartoCode project slug
 * registered in the `benchmark` workspace, and a hand-journaled architecture
 * graph in src/graphs/<name>.ts.
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

import * as chalkGraph from "./graphs/chalk.ts";
import * as jsonServerGraph from "./graphs/json-server.ts";
import * as koaGraph from "./graphs/koa.ts";
import type { EdgeTuple, GraphNode } from "./graphs/types.ts";
import * as wsGraph from "./graphs/ws.ts";

export const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

export type BenchRepo = {
  /** Short name used on the CLI: `--repo koa`. */
  name: string;
  /** CartoCode project slug. */
  project: string;
  /** Checkout directory under bench/. */
  dir: string;
  /** Pinned upstream commit. */
  commit: string;
  /** The framework source directory relative to the checkout. */
  sourceDir: string;
  /** File extension counted for "source" and "all source in repo". */
  extension: string;
  /** Extra doc files read as context. */
  docs: string[];
  /** Focused-lookup probes used by the benchmark. */
  probes: {
    search: string;
    node: string;
    depth: number;
    upstreamNode: string;
  };
  graph: {
    FILES: Record<string, GraphNode[]>;
    EDGES: Record<string, EdgeTuple[]>;
  };
};

export const REPOS: Record<string, BenchRepo> = {
  koa: {
    name: "koa",
    project: "koa-bench",
    dir: "repos/koa",
    commit: "87a1107",
    sourceDir: "lib",
    extension: ".js",
    docs: ["Readme.md", "History.md"],
    probes: {
      search: "onerror",
      node: "lib/application.js#Application.handleRequest",
      depth: 2,
      upstreamNode: "lib/context.js#onerror",
    },
    graph: koaGraph,
  },
  chalk: {
    name: "chalk",
    project: "chalk-bench",
    dir: "repos/chalk",
    commit: "96a79b9",
    sourceDir: "source",
    extension: ".js",
    docs: ["readme.md"],
    probes: {
      search: "applyStyle",
      node: "source/index.js#applyStyle",
      depth: 2,
      upstreamNode: "source/index.js#applyStyle",
    },
    graph: chalkGraph,
  },
  "json-server": {
    name: "json-server",
    project: "json-server-bench",
    dir: "repos/json-server",
    commit: "78ea713",
    sourceDir: "src",
    extension: ".js",
    docs: ["README.md"],
    probes: {
      search: "getRemovable",
      node: "src/server/router/plural.js#list",
      depth: 2,
      upstreamNode: "src/server/router/get-full-url.js#getFullURL",
    },
    graph: jsonServerGraph,
  },
  ws: {
    name: "ws",
    project: "ws-bench",
    dir: "repos/ws",
    commit: "ad13b49",
    sourceDir: "lib",
    extension: ".js",
    docs: ["README.md", "doc/ws.md"],
    probes: {
      search: "abortHandshake",
      node: "lib/sender.js#Sender.send",
      depth: 2,
      upstreamNode: "lib/websocket.js#WebSocket.setSocket",
    },
    graph: wsGraph,
  },
};

export function resolveRepo(name: string | undefined): BenchRepo {
  const key = name ?? "koa";
  const repo = REPOS[key];
  if (!repo) {
    throw new Error(
      `unknown repo '${key}'; expected one of: ${Object.keys(REPOS).join(", ")}`,
    );
  }
  return repo;
}

/** Parse `--repo <name>` (or `--repo=<name>`) out of argv. */
export function repoFromArgv(
  argv: string[] = process.argv.slice(2),
): BenchRepo {
  let name: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--repo" || arg === "-r") name = argv[i + 1];
    else if (arg.startsWith("--repo=")) name = arg.slice("--repo=".length);
  }
  return resolveRepo(name);
}

export function repoPath(repo: BenchRepo, ...parts: string[]): string {
  return path.join(ROOT, repo.dir, ...parts);
}

/** Directory holding a repo's result artifacts: results/<name>/. */
export function resultsDir(repo: BenchRepo): string {
  return path.join(ROOT, "results", repo.name);
}

/** Path to one artifact under results/<name>/, creating the directory if needed. */
export function resultPath(repo: BenchRepo, file: string): string {
  const dir = resultsDir(repo);
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, file);
}

/**
 * Every source file under the repo's source directory, recursively.
 *
 * Recursion matters: chalk's `source/` has `vendor/` subtrees, and the journaled
 * graph covers those too, so the baseline has to as well.
 */
export function sourceFiles(repo: BenchRepo): string[] {
  const out: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith(repo.extension)) out.push(full);
    }
  };
  walk(repoPath(repo, repo.sourceDir));
  return out.sort();
}

/** Every source file anywhere in the checkout, skipping .git and node_modules. */
export function allSourceFiles(repo: BenchRepo): string[] {
  const out: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === ".git" || entry.name === "node_modules") continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith(repo.extension)) out.push(full);
    }
  };
  walk(repoPath(repo));
  return out.sort();
}
