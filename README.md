# Token benchmark: CartoCode saves tokens in every new session

**Target tool:** `@inqlab/code` (`cartocode`, v1.0.6) — the architecture-graph MCP gateway.
**Tokenizer:** `cl100k_base` (GPT-4 / VS Code Copilot), counted offline with `gpt-tokenizer`.
**How the tool was driven:** the published CLI itself — `npx -y @inqlab/code@latest --mcp -p <project>` over stdio JSON-RPC, exactly as an editor launches it.

Three repos are measured: two libraries that bracket the size where the graph pays off, and
one common application (a CRUD REST API):

| Repo                                                            | Commit    | Source measured            | Source tokens |
| :-------------------------------------------------------------- | :-------- | :------------------------- | ------------: |
| [koajs/koa](https://github.com/koajs/koa)                       | `87a1107` | `lib/*.js` (8 files)       |        14,654 |
| [chalk/chalk](https://github.com/chalk/chalk)                   | `96a79b9` | `source/**/*.js` (5 files) |         6,440 |
| [typicode/json-server](https://github.com/typicode/json-server) | `78ea713` | `src/**/*.js` (19 files)   |         7,767 |

---

## What CartoCode is

`@inqlab/code` is a **Model Context Protocol gateway**. An agent journals a codebase into an
architecture graph — nodes (functions, classes, hooks, routes) and edges (calls, HTTP, renders) —
and a _later_ session reads that graph instead of re-reading the source.

So the token claim to test is: **in a fresh session, loading the graph costs less than re-reading the code.**

## Shared per-session floor

Every fresh MCP session pays the same protocol cost before any tool is called:

| Component                                       |    Tokens |
| :---------------------------------------------- | --------: |
| `initialize` result (incl. server instructions) |       841 |
| `tools/list` catalog (6 tool schemas)           |     2,036 |
| **MCP protocol overhead per session**           | **2,810** |

That floor is the same for both repos — it is a property of the server, not the codebase.

---

## Repo 1 — koa: the graph wins

The koa `lib/` tree is 8 files / 2,347 lines / 55,957 bytes. I journaled its real architecture
through the CLI (54 entities, 35 connections, verified against source line numbers).

| Component                                    |    Tokens |
| :------------------------------------------- | --------: |
| MCP protocol overhead per session            |     2,810 |
| `getArchitectureContext` (full branch graph) |     2,299 |
| **CartoCode total per session**              | **5,109** |

Baseline — what an agent reads to orient itself without the graph:

| Baseline                              | Tokens |
| :------------------------------------ | -----: |
| koa `lib/*.js` (the framework source) | 14,654 |
| All `.js` in repo (92 files)          | 83,511 |
| Repo tests (84 files)                 | 68,857 |

### Result — three fresh sessions, identical

```
session 1: protocol=2810 graph=2299
session 2: protocol=2810 graph=2299
session 3: protocol=2810 graph=2299
```

| Metric                | Tokens |                 Saving |
| :-------------------- | -----: | ---------------------: |
| Baseline (`lib/*.js`) | 14,654 |                      — |
| CartoCode / session   |  5,109 | **9,545 less (65.1%)** |
| vs all JS in repo     | 83,511 |         **93.9% less** |

Focused lookups are cheaper still (these are what a session usually does instead of loading everything):

| Query                                                                   | Tokens |
| :---------------------------------------------------------------------- | -----: |
| `searchNodes("onerror")`                                                |     91 |
| `getArchitectureContext(node, depth=2)` (one function + its neighbours) |    755 |

### Break-even

Journaling the graph is a one-time cost, paid once:

| Build cost                                    |     Tokens |
| :-------------------------------------------- | ---------: |
| Read `lib/*.js` to journal it                 |     14,654 |
| Emit `journalNodes` + `journalEdges` payloads |      3,229 |
| **One-time build**                            | **17,883** |

Saving per new session is 9,545 tokens, so:

```
break_even_sessions = 17,883 / 9,545 = 1.87
```

**From the 2nd fresh session onward, every session is strictly cheaper than not using CartoCode.**

---

## Repo 2 — chalk: the graph wins, but later

chalk is a small utility library (`source/index.js` 259 lines, `source/utilities.js` 33 lines) plus
vendored `ansi-styles` and `supports-color` helpers, 5 JS files / 21,711 bytes total. I journaled
28 entities / 30 connections.

| Component                                    |    Tokens |
| :------------------------------------------- | --------: |
| MCP protocol overhead per session            |     2,810 |
| `getArchitectureContext` (full branch graph) |     1,977 |
| **CartoCode total per session**              | **4,787** |

| Metric                       | Tokens |                 Saving |
| :--------------------------- | -----: | ---------------------: |
| Baseline (`source/**/*.js`)  |  6,440 |                      — |
| CartoCode / session          |  4,787 | **1,653 less (25.7%)** |
| vs all JS in repo (16 files) | 14,457 |         **66.9% less** |

Focused lookups on chalk:

| Query                                                                | Tokens |
| :------------------------------------------------------------------- | -----: |
| `searchNodes("applyStyle")`                                          |     55 |
| `getArchitectureContext(node="source/index.js#applyStyle", depth=2)` |    359 |

### Break-even

| Build cost                                    |    Tokens |
| :-------------------------------------------- | --------: |
| Read `source/**/*.js` to journal it           |     6,440 |
| Emit `journalNodes` + `journalEdges` payloads |     2,601 |
| **One-time build**                            | **9,041** |

```
break_even_sessions = 9,041 / 1,653 = 5.47
```

**Chalk needs 6 sessions before the graph pays off**, versus 2 for koa. The saving per session is
much smaller (1,653 vs 9,545) because the protocol floor is a fixed 2,810 tokens that a small
codebase can barely cover: `2,810 + 1,977 = 4,787` is 74% of the source it replaces.

This is the honest boundary of the claim. The graph is a compressed summary of a codebase; it
only pays when the source is large relative to the per-session floor. For a codebase whose source
is smaller than ~4,800 tokens, reading the files is cheaper, and CartoCode is a net cost.

---

## Repo 3 — json-server: the common CRUD app

Unlike the two libraries above, `json-server` (`v0.17.4`, commit `78ea713`) is a **typical
application**: an Express app that turns a JSON file into a full CRUD REST API — collection
routes (`GET/POST/PUT/PATCH/DELETE`), pagination, filtering, embed/expand, a CLI, a route
rewriter and a lowdb-backed write path. Its `src/` tree is 19 JS files / 1,216 lines /
31,092 bytes. I journaled 42 entities / 43 connections (CLI → server → router → handlers →
mixins).

| Component                                    |    Tokens |
| :------------------------------------------- | --------: |
| MCP protocol overhead per session            |     2,810 |
| `getArchitectureContext` (full branch graph) |     2,595 |
| **CartoCode total per session**              | **5,405** |

Baseline — what an agent reads to orient itself without the graph:

| Baseline                            | Tokens |
| :---------------------------------- | -----: |
| json-server `src/**/*.js` (the app) |  7,767 |
| All `.js` in repo (35 files)        | 21,385 |
| Repo tests (`__tests__/`, 10 files) | 12,100 |
| README docs                         |  4,348 |

### Result — three fresh sessions, identical

```
session 1: protocol=2810 graph=2595
session 2: protocol=2810 graph=2595
session 3: protocol=2810 graph=2595
```

| Metric                       | Tokens |                 Saving |
| :--------------------------- | -----: | ---------------------: |
| Baseline (`src/**/*.js`)     |  7,767 |                      — |
| CartoCode / session          |  5,405 | **2,362 less (30.4%)** |
| vs all JS in repo (35 files) | 21,385 |         **74.7% less** |

Focused lookups on json-server:

| Query                                                                      | Tokens |
| :------------------------------------------------------------------------- | -----: |
| `searchNodes("getRemovable")`                                              |     56 |
| `getArchitectureContext(node="src/server/router/plural.js#list", depth=2)` |    891 |

### Break-even

| Build cost                                    |     Tokens |
| :-------------------------------------------- | ---------: |
| Read `src/**/*.js` to journal it              |      7,767 |
| Emit `journalNodes` + `journalEdges` payloads |      3,456 |
| **One-time build**                            | **11,223** |

```
break_even_sessions = 11,223 / 2,362 = 4.75
```

**A typical CRUD app sits between koa and chalk:** a 30.4% per-session saving, 4.75 sessions to
break even. It is easy to see why: the app's own source (`src/`, 7,767 tokens) is barely larger
than the two libraries, while the graph has to describe every route handler and collection
route. The saving over the whole repo (74.7%) is what makes this scenario realistic — an app's
real surface is its routes, tests and fixtures, not only the handler files, and the graph
compresses the whole architecture into one 2,595-token read. The lesson from chalk still holds:
when the journaled scope is ~8k tokens, the 2,810-token protocol floor eats most of the margin,
so the focused lookups (`searchNodes`, single-node `depth=2`) are where a session actually wins.

---

## Scope and honesty

- The 65.1% figure compares the graph against reading koa's entire `lib/`. A session that needed
  only one small file (`utils.js`, 103 tokens) would not save tokens by switching to the full graph —
  that is where the focused queries (`searchNodes`, single-node `depth=2` subgraph) are the win.
- The 2,810-token protocol overhead is a **per-session floor**: it is paid by the MCP client whether
  or not any tool is called. The graph only wins when it more than replaces that floor.
- Small repos are a **later** win: chalk saves only 25.7% per session and needs 6 sessions to break
  even. Below roughly 4,800 tokens of source the graph is a net loss — see Repo 2.
- A typical application (json-server) is a **middle** win on its own `src/` (30.4%, break-even 4.75) but a
  **large** win over all JS in the repo (74.7%). The comparison is only meaningful for the scope the graph
  actually journaled: `src/**/*.js` is what the baseline counts, and the graph covers all of it.
- json-server is journaled at `v0.17.4` (plain JS, classic 0.17 line), not the `1.x`/`2.x` type rewrite — the
  repo's language and layout differ sharply between major versions, so pinning the tag matters.
- Numbers are `cl100k_base`; other tokenizers differ by a few percent.
- The graph is only as good as the journal. It was built here by an agent reading each file, which
  is the intended workflow, not by automatic parsing.

## Layout

```
src/                  TypeScript benchmark
  mcp-client.ts       stdio MCP client (spawns the real CLI)
  tiktoken-lite.ts    offline cl100k_base counter
  repos.ts            repo registry + shared file helpers
  build-graph.ts      journal a repo's architecture through the CLI
  per-session.ts      3 fresh sessions -> per-session.json
  benchmark.ts        full breakdown -> results.json
  breakeven.ts        one-time build cost -> breakeven.json
  graphs/             hand-journaled architecture per repo
    types.ts  koa.ts  chalk.ts  json-server.ts
repos/                pinned upstream checkouts (gitignored, cloned on demand)
  koa/  chalk/  json-server/
results/              measured artifacts, one directory per repo
  koa/    results.json  per-session.json  breakeven.json
  chalk/  results.json  per-session.json  breakeven.json
  json-server/  results.json  per-session.json  breakeven.json
```

## Reproduce

```bash
npm install

# 0. clone the pinned checkouts (gitignored)
git clone https://github.com/koajs/koa.git  repos/koa   && (cd repos/koa   && git checkout 87a1107)
git clone https://github.com/chalk/chalk.git repos/chalk && (cd repos/chalk && git checkout 96a79b9)
git clone https://github.com/typicode/json-server.git repos/json-server && (cd repos/json-server && git checkout 78ea713)

# 1. one-time: sign in, then create/link the projects through the CLI.
# login is a browser flow only you can finish:
npx -y @inqlab/code@latest login
npx -y @inqlab/code@latest whoami          # prints "Signed in as ..."

# register each repo as a project in the `benchmark` workspace (writes mcp.json):
(cd repos/koa   && npx -y @inqlab/code@latest setup)
(cd repos/chalk && npx -y @inqlab/code@latest setup)
(cd repos/json-server && npx -y @inqlab/code@latest setup)

# per repo: journal the graph, then measure (--repo defaults to koa)
npm run bench:koa
npm run bench:chalk
npm run bench:json-server

# or one step at a time:
node src/build-graph.ts --repo chalk   # journal through the real CLI gateway
node src/per-session.ts --repo chalk   # 3 fresh sessions
node src/benchmark.ts   --repo chalk   # full breakdown
node src/breakeven.ts   --repo chalk   # one-time build cost

npm run typecheck                      # tsc --noEmit
```

`setup` is an interactive menu: pick the `benchmark` workspace, then the project
(`koa-bench` / `chalk-bench` / `json-server-bench`, creating it if it does not exist), then your MCP client.
The project slug it writes into `repos/<repo>/mcp.json` must match the `project` field
in `src/repos.ts`.

Artifacts live under `results/<repo>/`: `results.json`, `per-session.json`, `breakeven.json`.
