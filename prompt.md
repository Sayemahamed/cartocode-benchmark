# Task: add a new benchmark repo (common-scenario CRUD / e-commerce app)

You are continuing work on the **CartoCode token benchmark** in this repository.
Before changing anything, read these files — they define the conventions:

- `README.md` — what the benchmark claims, the two repos already measured, and the layout
- `src/repos.ts` — the repo registry (`REPOS`, `BenchRepo`) and shared file helpers
- `src/graphs/types.ts` — node/edge types and the `n()` helper
- `src/graphs/koa.ts` and `src/graphs/chalk.ts` — examples of journaled graphs
- `src/build-graph.ts`, `src/per-session.ts`, `src/benchmark.ts`, `src/breakeven.ts`

## Goal

Add **one** new benchmark repo that represents a **common application scenario** — a
famous, small **e-commerce or CRUD-heavy** Node/JS/TS repo — and measure it with the
existing pipeline.

The two existing repos are libraries (koa = web framework, chalk = tiny utility library).
This third data point should be a **typical app** (REST endpoints, models, CRUD handlers,
auth, orders/cart, etc.), because that is what most agents actually work on.

Pick the repo, journal its architecture graph by reading the source, register it, run the
four scripts, and update `README.md` with the results.

---

## Current state (verified)

- Node `v26.14.0`, npm `11.21.3`. TypeScript `7.1.2`. `node file.ts` runs `.ts` natively
  (type stripping), so there is no build step.
- `npx tsc --noEmit` passes. `tsconfig.json` includes `src/**/*.ts`.
- Runtime dep: `gpt-tokenizer` (`^4.1.2`) — offline `cl100k_base` counting. No network needed
  for token counting.
- Layout:

  ```
  src/                 all TypeScript
    mcp-client.ts      stdio MCP client (spawns the real CLI)
    tiktoken-lite.ts   offline tokenizer (build/count)
    repos.ts           repo registry + sourceFiles/allSourceFiles/resultPath
    build-graph.ts     journals repo.graph through the CLI
    per-session.ts     3 fresh MCP sessions -> results/<repo>/per-session.json
    benchmark.ts       full breakdown -> results/<repo>/results.json
    breakeven.ts       one-time build cost -> results/<repo>/breakeven.json
    graphs/            hand-journaled architecture per repo
      types.ts  koa.ts  chalk.ts
  repos/               pinned checkouts (gitignored, cloned on demand)
    koa/  chalk/
  results/             measured artifacts, one dir per repo
    koa/    results.json  per-session.json  breakeven.json
    chalk/  results.json  per-session.json  breakeven.json
  ```

- Existing benchmark repos:
  - `koa` — `koajs/koa` @ `87a1107`, source dir `lib`, project `koa-bench`
  - `chalk` — `chalk/chalk` @ `96a79b9`, source dir `source`, project `chalk-bench`
- Both are registered in the CartoCode workspace **`benchmark`**.
- `package.json` scripts: `build-graph`, `benchmark`, `per-session`, `breakeven`,
  `typecheck`, `bench:koa`, `bench:chalk`.
- `.gitignore` ignores `repos/koa/`, `repos/chalk/`, `repos/*/.git/`, `repos/*/mcp.json`,
  `node_modules/`, `.npm-cache/`, `.zed/`.
- The CartoCode CLI needs outbound access to `cartocode.inqlab.dev` and
  `registry.npmjs.org`; `mcp-client.ts` already sets `NODE_USE_ENV_PROXY=1` and
  `npm_config_cache=<repo>/.npm-cache` for the child process.
- The auth key lives in `~/.inqlab/code.json` (not in this repo). If `whoami` reports
  `Missing API key`, the user must log in — see Step 2.
- `repos/<name>/mcp.json` is informational; `mcp-client.ts` passes `-p <project>` from
  `src/repos.ts`, so the **slug in `repos.ts` must match the project you create**.
- Known loose end: local `git remote origin` still points at the old repo name
  (`cartocode-token-save`); the GitHub repo is now `Sayemahamed/cartocode-benchmark`.
  Do not change it unless the user asks.

---

## Step 0 — Repo choice

Confirm the choice with the user if they have not already named one. Otherwise use the
shortlist below and pick the first that fits. Criteria: famous, Node/JS/TS, real
application logic (CRUD / e-commerce), small enough to journal honestly (roughly
5–25 source files, ~2k–20k tokens), permissive license, stable commit.

Recommended shortlist:

1. **`typicode/json-server`** — CRUD-heavy REST API over JSON data. Very famous, pure JS,
   small source tree. Best default: every endpoint is a CRUD handler, so the graph is
   easy to journal and the "common scenario" story is direct.
   - Verify the actual source layout after cloning; pin the latest stable release tag
     (classic `0.17.x` is plain JS; `1.x` is a TS rewrite — either is fine, just record
     the exact commit).
2. **`gothinkster/node-express-realworld-example-app`** — the RealWorld ("Medium clone")
   CRUD API: users/auth, articles, comments, tags, favorites; Express + Mongoose.
   Great "typical backend" scenario. Verify the repo still exists and its `src/` layout.
3. **`evershopcommerce/evershop`** — a real Node e-commerce app (catalog, checkout,
   orders, customers). Larger monorepo. If you choose this, scope `sourceDir` to one
   module (e.g. `packages/evershop/src/modules/checkout`) and state the scope explicitly
   in `README.md`; the baseline must match the journaled scope.

Do not pick a framework/monorepo that is too large to journal by reading each file; if
you must scope it, make the scope honest and visible.

---

## Step 1 — Clone and pin

```bash
git clone --depth 1 <url> repos/<name>
git -C repos/<name> rev-parse --short HEAD   # record this as `commit`
```

- The working tree is gitignored (`repos/<name>/`), so only the graph and results are
  tracked.
- Record the short commit SHA in `src/repos.ts`.

---

## Step 2 — Authenticate and register the project

The CLI's own guide says `login` is a browser flow and `setup` is an interactive menu for
humans. Do this carefully:

1. Check auth:
   ```bash
   npx -y @inqlab/code@latest whoami
   ```
   If it says `Missing API key`, **stop and ask the user** to run
   `npx -y @inqlab/code@latest login` in their terminal, then confirm before continuing.

2. Register the project from the checkout directory. The intended path is the interactive
   setup command (have the user run it, or run it only if they confirm they are at the
   keyboard):
   ```bash
   cd repos/<name>
   npx -y @inqlab/code@latest setup
   ```
   Pick the **`benchmark`** workspace and project slug **`<name>-bench`** (create it if
   missing). This writes `repos/<name>/mcp.json`.

   If the user explicitly authorizes non-interactive creation instead, the equivalent is:
   ```bash
   (cd repos/<name> && npx -y @inqlab/code@latest project create <name>-bench -w benchmark)
   ```

3. The project slug you create must match `project` in `src/repos.ts` (e.g. `koa-bench`,
   `chalk-bench`, so the new one is `<name>-bench`).

---

## Step 3 — Journal the graph (`src/graphs/<name>.ts`)

Read the repo's source files and write a graph module using the shared helpers:

```ts
import { n, V, type EdgeTuple, type GraphNode } from "./types.ts";

export const FILES: Record<string, GraphNode[]> = { ... };
export const EDGES: Record<string, EdgeTuple[]> = { ... };
```

### Node conventions

`n(path, group, description, parameters, returns, line)` where:

- `path` — `<file relative to repo root>#<symbol>`; match the CLI's display paths
  (e.g. `lib/application.js#Application.handleRequest`, `source/index.js#applyStyle`).
- `group` — one of `api`, `service`, `function`, `db`, `component`, `middleware`,
  `model`, `hook`, `config`.
- `description` — one sentence on what it does.
- `parameters` — `"void"` or `{ name: "type" }`; optional params are
  `{ name: { type: "string", optional: true } }`.
- `returns` — `"void"` or `{ name: "type" }`.
- `line` — the actual 1-based `startLine` in the source file. **Verify against the file**;
  do not guess.

Use the exported constants (`V`, `S`, `ANY`, `BOOL`, `ARR`, `OBJ`) where they fit.

### Edge conventions

`EDGES[file]` is a list of `[from, to, type]` tuples, **outgoing from that file's nodes
only**. Target paths use the same `<file>#<symbol>` form.

Types used in the gateway: `function_call`, `network_call`, `db_read`, `db_write`,
`imports`, `renders`, `implements`, `extends`, `emits`, `listens`, `depends_on`.

For a CRUD app, use `db_read` / `db_write` for model/database access, `network_call` for
HTTP clients, `renders` for UI components, `function_call` for handler → service/model
calls, and `depends_on` for module-level dependencies.

### Size/scope rule

The graph must cover exactly what the baseline measures (`sourceDir` + `extension`).
`sourceFiles()` walks `sourceDir` recursively — remember subdirectories (chalk has
`source/vendor/`), because the baseline and the graph must match.

Keep it honest: only real symbols and real connections you read in the source.

---

## Step 4 — Register the repo (`src/repos.ts`)

1. Import the graph module:
   ```ts
   import * as newGraph from "./graphs/<name>.ts";
   ```
2. Add an entry to `REPOS`:
   ```ts
   <name>: {
     name: "<name>",
     project: "<name>-bench",
     dir: "repos/<name>",
     commit: "<short-sha>",
     sourceDir: "<dir relative to repo root>",
     extension: ".js",            // or ".ts"
     docs: ["README.md"],         // real doc files at repo root, if any
     probes: {
       search: "<term that matches a real symbol>",
       node: "<real file#symbol>",
       depth: 2,
       upstreamNode: "<real file#symbol>",
     },
     graph: newGraph,
   },
   ```
3. Validate probes: `search` must return results via `searchNodes`, and both `node` and
   `upstreamNode` must be real node paths present in the journaled graph.

---

## Step 5 — Update `.gitignore`

Add the new checkout (the existing entries are explicit):

```
repos/<name>/
```

(`repos/*/.git/` and `repos/*/mcp.json` already cover those.)

---

## Step 6 — Run the pipeline

Order matters: `breakeven.ts` reads `results/<repo>/results.json`, so run `benchmark.ts`
before `breakeven.ts`.

```bash
node src/build-graph.ts --repo <name>    # journal through the real CLI gateway
node src/per-session.ts --repo <name>    # 3 fresh sessions -> results/<name>/per-session.json
node src/benchmark.ts   --repo <name>    # full breakdown   -> results/<name>/results.json
node src/breakeven.ts   --repo <name>    # build cost       -> results/<name>/breakeven.json
```

Or run the whole thing once via an npm script (add `bench:<name>` to `package.json`,
mirroring `bench:koa` / `bench:chalk`):

```bash
npm run bench:<name>
```

In this sandbox, terminal calls that reach the CLI need:
`NODE_USE_ENV_PROXY=1` and allowed hosts `cartocode.inqlab.dev`, `registry.npmjs.org`.
If you see `fetch failed`, that is the cause — not a code bug.

Journaling (`build-graph.ts`) is idempotent: re-running updates existing nodes/edges
rather than duplicating them (verified on chalk: 28 nodes / 30 edges after a re-run).

---

## Step 7 — Verify

- `node src/build-graph.ts --repo <name>` prints saved node/edge counts and the
  `getArchitectureContext` output; check `graph_nodes` / `graph_edges` in
  `results/<name>/results.json` are non-zero and match the graph module.
- `node src/breakeven.ts --repo <name>` prints the upstream subgraph for
  `probes.upstreamNode`; it must not print `not found`.
- Spot-check a few `startLine` values against the actual source files.
- `npx tsc --noEmit` passes.

---

## Step 8 — Update `README.md` and `package.json`

In `README.md`:

1. Add the repo to the top table (repo, commit, source measured, source tokens).
2. Add a `## Repo 3 — <name>: ...` section in the same style as Repo 1/2:
   - source size (files / bytes / lines), journaled node/edge counts
   - per-session table: protocol overhead (2,810 — shared floor), graph tokens, total
   - baseline table: source tokens, all-source-in-repo tokens
   - result table: baseline, CartoCode/session, saving (tokens + %)
   - focused lookups table (`searchNodes`, `getArchitectureContext(node, depth=2)`)
   - break-even table and `break_even_sessions = build / saving`
   - one honest sentence about what this repo shows (large CRUD app vs libraries)
3. Update `## Scope and honesty` if the new data point changes the boundary.
4. Update `## Reproduce` with `bench:<name>` and the per-step commands.
5. Update `## Layout` if the structure changed (it should not).

In `package.json`, add:

```json
"bench:<name>": "node src/build-graph.ts --repo <name> && node src/per-session.ts --repo <name> && node src/breakeven.ts --repo <name> && node src/benchmark.ts --repo <name>"
```

---

## Step 9 — Final checks

- `npx tsc --noEmit` passes.
- `src/repos.ts` entry has the correct commit, `dir`, `sourceDir`, `extension`, `docs`,
  `probes`, `graph`.
- `src/graphs/<name>.ts` contains only real symbols/edges with verified line numbers.
- `results/<name>/results.json`, `per-session.json`, `breakeven.json` exist and look sane.
- `README.md` has the new section, top table row, and reproduce commands.
- `.gitignore` ignores `repos/<name>/`.
- No API keys, no Python files, no `bun.lock`, no secrets committed.
- Do not commit or create branches unless the user asks.

---

## Pitfalls learned from the previous repos

- **Baseline must match the graph.** `sourceFiles()` is recursive. Chalk's first run only
  read top-level `source/` (2,432 tokens) and wrongly made chalk look like a loss; with
  `source/vendor/` included the baseline is 6,440 tokens (25.7% saving). Always confirm
  the baseline covers everything the graph covers.
- **`breakeven.ts` depends on `results/<repo>/results.json`.** Run `benchmark.ts` first.
- **Setup/auth is user-gated.** Never invent an API key. If `whoami` fails, ask the user to
  run `login`. `setup` is interactive; have the user run it or use `project create` only
  with explicit authorization.
- **Slug mismatch silently empties the graph.** The project passed to `--mcp` comes from
  `repos.ts`; if it does not match the project created in CartoCode, the graph reads as
  empty (`graph_nodes: 0`).
- **Proxy for the CLI.** Set `NODE_USE_ENV_PROXY=1`; allow `cartocode.inqlab.dev` and
  `registry.npmjs.org`.
- **Results are per repo** under `results/<repo>/`, not at the repo root.
- **Token counting is offline** via `gpt-tokenizer`; if counts look off, check special
  tokens (`disallowedSpecial: new Set()` is used in `tiktoken-lite.ts`).
- **No fabricated paths.** Validate every `probes` node and every graph edge target; a
  missing target prints `{"error":"Node '...' not found"}`.
- **Idempotent journaling** means you can re-run `build-graph.ts` safely.

---

## Quick command reference

```bash
# auth (user runs login if needed)
npx -y @inqlab/code@latest whoami
npx -y @inqlab/code@latest login

# register project from the checkout (interactive)
(cd repos/<name> && npx -y @inqlab/code@latest setup)

# pipeline
NODE_USE_ENV_PROXY=1 node src/build-graph.ts --repo <name>
NODE_USE_ENV_PROXY=1 node src/per-session.ts --repo <name>
NODE_USE_ENV_PROXY=1 node src/benchmark.ts   --repo <name>
NODE_USE_ENV_PROXY=1 node src/breakeven.ts   --repo <name>

# checks
npx tsc --noEmit
```
