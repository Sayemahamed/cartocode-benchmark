/**
 * json-server's architecture graph — what an agent journals for
 * typicode/json-server (commit 78ea713, tag v0.17.4).
 * Line numbers come from the actual json-server sources in repos/json-server.
 */

import { n, V, type EdgeTuple, type GraphNode } from "./types.ts";

export const FILES: Record<string, GraphNode[]> = {
  "src/cli/bin.js": [
    n(
      "src/cli/bin.js#bin",
      "config",
      "Executable entry point; checks the Node version then invokes the CLI argument parser.",
      V,
      V,
      3,
    ),
  ],
  "src/cli/index.js": [
    n(
      "src/cli/index.js#cli",
      "service",
      "Defines the yargs option schema for `json-server` and hands the parsed argv to run().",
      V,
      V,
      5,
    ),
  ],
  "src/cli/run.js": [
    n(
      "src/cli/run.js#prettyPrint",
      "function",
      "Prints the browsable resource, custom-route and home URLs after the server starts.",
      {
        argv: "object",
        object: "object",
        rules: { type: "object", optional: true },
      },
      V,
      12,
    ),
    n(
      "src/cli/run.js#createApp",
      "service",
      "Assembles an Express app from defaults, custom route rewriter, user middlewares, delay and the REST router.",
      {
        db: "object",
        routes: { type: "object", optional: true },
        middlewares: { type: "any[]", optional: true },
        argv: "object",
      },
      { app: "Express" },
      38,
    ),
    n(
      "src/cli/run.js#run",
      "service",
      "Loads the database source, builds the app, starts listening and wires snapshots and watch mode.",
      { argv: "object" },
      V,
      83,
    ),
    n(
      "src/cli/run.js#start",
      "service",
      "Loads the source and routes, creates the app/server, installs the destroy helper and attaches error handling.",
      { cb: { type: "function", optional: true } },
      { promise: "Promise<void>" },
      101,
    ),
  ],
  "src/cli/utils/is.js": [
    n(
      "src/cli/utils/is.js#FILE",
      "function",
      "Reports whether a source string is a local .json file path.",
      { s: "string" },
      { matches: "boolean" },
      7,
    ),
    n(
      "src/cli/utils/is.js#JS",
      "function",
      "Reports whether a source string is a local .js/.cjs module path.",
      { s: "string" },
      { matches: "boolean" },
      11,
    ),
    n(
      "src/cli/utils/is.js#URL",
      "function",
      "Reports whether a source string is an http(s) URL.",
      { s: "string" },
      { matches: "boolean" },
      15,
    ),
  ],
  "src/cli/utils/load.js": [
    n(
      "src/cli/utils/load.js#load",
      "service",
      "Loads the database from a JSON file, a JS data function or a remote URL into a lowdb instance.",
      { source: "string" },
      { db: "Promise<Lowdb>" },
      17,
    ),
  ],
  "src/server/body-parser.js": [
    n(
      "src/server/body-parser.js#bodyParser",
      "middleware",
      "Exports the JSON (10mb limit) and urlencoded body-parser middleware array shared by the server.",
      V,
      { middlewares: "function[]" },
      3,
    ),
  ],
  "src/server/defaults.js": [
    n(
      "src/server/defaults.js#defaults",
      "service",
      "Builds the default middleware stack: gzip, CORS, static files, logger, no-cache, read-only guard and body parser.",
      { opts: { type: "object", optional: true } },
      { middlewares: "function[]" },
      10,
    ),
  ],
  "src/server/index.js": [
    n(
      "src/server/index.js#create",
      "service",
      "Factory for a bare Express app with two-space JSON formatting.",
      V,
      { app: "Express" },
      4,
    ),
  ],
  "src/server/mixins.js": [
    n(
      "src/server/mixins.js#getRemovable",
      "function",
      "Finds documents whose foreign-key parents no longer exist so they can be cascade-deleted.",
      { db: "object", opts: "object" },
      { removable: "{name,id}[]" },
      12,
    ),
    n(
      "src/server/mixins.js#createId",
      "function",
      "Creates the next incrementing numeric id, or a nanoid when existing ids are non-numeric.",
      { coll: "object" },
      { id: "number|string" },
      42,
    ),
    n(
      "src/server/mixins.js#deepQuery",
      "function",
      "Recursively searches arrays/objects for a value containing the lowercase query string.",
      { value: "unknown", q: "string" },
      { match: "boolean|undefined" },
      55,
    ),
  ],
  "src/server/rewriter.js": [
    n(
      "src/server/rewriter.js#rewriter",
      "service",
      "Creates an Express router that applies express-urlrewrite rules and exposes them at /__rules.",
      { routes: "object" },
      { router: "Express.Router" },
      4,
    ),
  ],
  "src/server/router/delay.js": [
    n(
      "src/server/router/delay.js#delay",
      "middleware",
      "Delays the response by the `_delay` query value (default 1ms) before continuing.",
      { req: "Request", res: "Response", next: "function" },
      V,
      3,
    ),
  ],
  "src/server/router/get-full-url.js": [
    n(
      "src/server/router/get-full-url.js#getFullURL",
      "function",
      "Reconstructs the absolute request URL from protocol, host and originalUrl.",
      { req: "Request" },
      { url: "string" },
      3,
    ),
  ],
  "src/server/router/index.js": [
    n(
      "src/server/router/index.js#router",
      "service",
      "Builds the REST router: wraps a string/object db in lowdb, installs middleware and mounts plural/singular routes per collection.",
      {
        db: "string|object",
        opts: { type: "object", optional: true },
      },
      { router: "Express.Router" },
      15,
    ),
    n(
      "src/server/router/index.js#render",
      "function",
      "Default renderer that sends res.locals.data as JSONP.",
      { req: "Request", res: "Response" },
      V,
      43,
    ),
    n(
      "src/server/router/index.js#notFound",
      "middleware",
      "Fallback handler that turns any unset route into a 404 with an empty body.",
      { req: "Request", res: "Response" },
      V,
      84,
    ),
    n(
      "src/server/router/index.js#errorHandler",
      "middleware",
      "Express error middleware that logs the stack and responds 500 with the stack text.",
      { err: "Error", req: "Request", res: "Response", next: "function" },
      V,
      93,
    ),
  ],
  "src/server/router/nested.js": [
    n(
      "src/server/router/nested.js#nested",
      "service",
      "Creates a router that rewrites /:resource/:id/:nested requests onto the nested collection.",
      { opts: "object" },
      { router: "Express.Router" },
      5,
    ),
    n(
      "src/server/router/nested.js#get",
      "api",
      "Adds the parent foreign-key query param and rewrites the GET URL to /:nested.",
      { req: "Request", res: "Response", next: "function" },
      V,
      10,
    ),
    n(
      "src/server/router/nested.js#post",
      "api",
      "Adds the parent foreign-key to the POST body and rewrites the URL to /:nested.",
      { req: "Request", res: "Response", next: "function" },
      V,
      18,
    ),
  ],
  "src/server/router/plural.js": [
    n(
      "src/server/router/plural.js#plural",
      "service",
      "Creates the CRUD router for an array collection, wiring delay, embed/expand and write middleware.",
      {
        db: "object",
        name: "string",
        opts: "object",
      },
      { router: "Express.Router" },
      9,
    ),
    n(
      "src/server/router/plural.js#embed",
      "function",
      "Attaches child resources that reference this item via a foreign key.",
      {
        resource: "object",
        e: "string|string[]|undefined",
      },
      V,
      15,
    ),
    n(
      "src/server/router/plural.js#expand",
      "function",
      "Resolves a foreign-key field on this item into the referenced parent resource.",
      {
        resource: "object",
        e: "string|string[]|undefined",
      },
      V,
      31,
    ),
    n(
      "src/server/router/plural.js#list",
      "api",
      "GET /name: filters by q and field operators, sorts, paginates with Link headers, then embeds/expands results.",
      { req: "Request", res: "Response", next: "function" },
      V,
      51,
    ),
    n(
      "src/server/router/plural.js#show",
      "api",
      "GET /name/:id: clones one document, applies _embed/_expand and stores it in res.locals.data.",
      { req: "Request", res: "Response", next: "function" },
      V,
      232,
    ),
    n(
      "src/server/router/plural.js#create",
      "api",
      "POST /name: inserts the request body into the collection and responds 201 with a Location header.",
      { req: "Request", res: "Response", next: "function" },
      V,
      256,
    ),
    n(
      "src/server/router/plural.js#update",
      "api",
      "PUT/PATCH /name/:id: replaces or merges the document with the request body.",
      { req: "Request", res: "Response", next: "function" },
      V,
      276,
    ),
    n(
      "src/server/router/plural.js#destroy",
      "api",
      "DELETE /name/:id: removes the document and cascade-deletes dependent documents.",
      { req: "Request", res: "Response", next: "function" },
      V,
      307,
    ),
  ],
  "src/server/router/singular.js": [
    n(
      "src/server/router/singular.js#singular",
      "service",
      "Creates the CRUD router for a single-object collection (e.g. `/profile`).",
      { db: "object", name: "string", opts: "object" },
      { router: "Express.Router" },
      6,
    ),
    n(
      "src/server/router/singular.js#show",
      "api",
      "GET /name: returns the single stored resource.",
      { req: "Request", res: "Response", next: "function" },
      V,
      10,
    ),
    n(
      "src/server/router/singular.js#create",
      "api",
      "POST /name: replaces the stored object with the request body and responds 201.",
      { req: "Request", res: "Response", next: "function" },
      V,
      15,
    ),
    n(
      "src/server/router/singular.js#update",
      "api",
      "PUT/PATCH /name: replaces or merges the stored object with the request body.",
      { req: "Request", res: "Response", next: "function" },
      V,
      30,
    ),
  ],
  "src/server/router/validate-data.js": [
    n(
      "src/server/router/validate-data.js#validateKey",
      "function",
      "Rejects database collection names containing a slash.",
      { key: "string" },
      V,
      3,
    ),
    n(
      "src/server/router/validate-data.js#validateData",
      "function",
      "Checks the database root is a plain object and validates every collection key.",
      { obj: "unknown" },
      V,
      15,
    ),
  ],
  "src/server/router/write.js": [
    n(
      "src/server/router/write.js#write",
      "middleware",
      "Creates the middleware that flushes the lowdb state to its adapter after a write route.",
      { db: "object" },
      { middleware: "function" },
      1,
    ),
  ],
  "src/server/utils.js": [
    n(
      "src/server/utils.js#getPage",
      "function",
      "Slices an array into one page and reports prev/next/first/last page numbers.",
      { array: "any[]", page: "number", perPage: "number" },
      { page: "object" },
      5,
    ),
  ],
};

// Edges MADE BY each file's nodes (outgoing connections).
export const EDGES: Record<string, EdgeTuple[]> = {
  "src/cli/bin.js": [
    ["src/cli/bin.js#bin", "src/cli/index.js#cli", "function_call"],
  ],
  "src/cli/index.js": [
    ["src/cli/index.js#cli", "src/cli/run.js#run", "function_call"],
  ],
  "src/cli/run.js": [
    ["src/cli/run.js#run", "src/cli/utils/load.js#load", "function_call"],
    ["src/cli/run.js#run", "src/cli/run.js#createApp", "function_call"],
    ["src/cli/run.js#run", "src/cli/utils/is.js#URL", "function_call"],
    ["src/cli/run.js#run", "src/cli/utils/is.js#FILE", "function_call"],
    ["src/cli/run.js#run", "src/cli/run.js#prettyPrint", "function_call"],
    ["src/cli/run.js#start", "src/cli/utils/load.js#load", "function_call"],
    ["src/cli/run.js#start", "src/cli/run.js#createApp", "function_call"],
    ["src/cli/run.js#start", "src/cli/run.js#prettyPrint", "function_call"],
    ["src/cli/run.js#createApp", "src/server/index.js#create", "function_call"],
    [
      "src/cli/run.js#createApp",
      "src/server/router/index.js#router",
      "function_call",
    ],
    [
      "src/cli/run.js#createApp",
      "src/server/defaults.js#defaults",
      "function_call",
    ],
    [
      "src/cli/run.js#createApp",
      "src/server/rewriter.js#rewriter",
      "function_call",
    ],
  ],
  "src/cli/utils/load.js": [
    ["src/cli/utils/load.js#load", "src/cli/utils/is.js#FILE", "function_call"],
    ["src/cli/utils/load.js#load", "src/cli/utils/is.js#URL", "function_call"],
    ["src/cli/utils/load.js#load", "src/cli/utils/is.js#JS", "function_call"],
  ],
  "src/server/defaults.js": [
    [
      "src/server/defaults.js#defaults",
      "src/server/body-parser.js#bodyParser",
      "depends_on",
    ],
  ],
  "src/server/router/index.js": [
    [
      "src/server/router/index.js#router",
      "src/server/body-parser.js#bodyParser",
      "depends_on",
    ],
    [
      "src/server/router/index.js#router",
      "src/server/mixins.js#createId",
      "depends_on",
    ],
    [
      "src/server/router/index.js#router",
      "src/server/mixins.js#getRemovable",
      "depends_on",
    ],
    [
      "src/server/router/index.js#router",
      "src/server/mixins.js#deepQuery",
      "depends_on",
    ],
    [
      "src/server/router/index.js#router",
      "src/server/router/validate-data.js#validateData",
      "function_call",
    ],
    [
      "src/server/router/index.js#router",
      "src/server/router/nested.js#nested",
      "function_call",
    ],
    [
      "src/server/router/index.js#router",
      "src/server/router/plural.js#plural",
      "function_call",
    ],
    [
      "src/server/router/index.js#router",
      "src/server/router/singular.js#singular",
      "function_call",
    ],
    [
      "src/server/router/index.js#notFound",
      "src/server/router/index.js#render",
      "function_call",
    ],
  ],
  "src/server/router/nested.js": [
    [
      "src/server/router/nested.js#nested",
      "src/server/router/delay.js#delay",
      "depends_on",
    ],
  ],
  "src/server/router/plural.js": [
    [
      "src/server/router/plural.js#plural",
      "src/server/router/write.js#write",
      "function_call",
    ],
    [
      "src/server/router/plural.js#plural",
      "src/server/router/delay.js#delay",
      "depends_on",
    ],
    [
      "src/server/router/plural.js#list",
      "src/server/utils.js#getPage",
      "function_call",
    ],
    [
      "src/server/router/plural.js#list",
      "src/server/router/get-full-url.js#getFullURL",
      "function_call",
    ],
    [
      "src/server/router/plural.js#list",
      "src/server/mixins.js#deepQuery",
      "function_call",
    ],
    [
      "src/server/router/plural.js#list",
      "src/server/router/plural.js#embed",
      "function_call",
    ],
    [
      "src/server/router/plural.js#list",
      "src/server/router/plural.js#expand",
      "function_call",
    ],
    [
      "src/server/router/plural.js#show",
      "src/server/router/plural.js#embed",
      "function_call",
    ],
    [
      "src/server/router/plural.js#show",
      "src/server/router/plural.js#expand",
      "function_call",
    ],
    [
      "src/server/router/plural.js#create",
      "src/server/router/get-full-url.js#getFullURL",
      "function_call",
    ],
    [
      "src/server/router/plural.js#destroy",
      "src/server/mixins.js#getRemovable",
      "function_call",
    ],
  ],
  "src/server/router/singular.js": [
    [
      "src/server/router/singular.js#singular",
      "src/server/router/write.js#write",
      "function_call",
    ],
    [
      "src/server/router/singular.js#singular",
      "src/server/router/delay.js#delay",
      "depends_on",
    ],
    [
      "src/server/router/singular.js#create",
      "src/server/router/get-full-url.js#getFullURL",
      "function_call",
    ],
  ],
  "src/server/router/validate-data.js": [
    [
      "src/server/router/validate-data.js#validateData",
      "src/server/router/validate-data.js#validateKey",
      "function_call",
    ],
  ],
};
