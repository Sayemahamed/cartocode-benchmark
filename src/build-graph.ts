/**
 * Journal a benchmark repo's architecture graph through the real `--mcp` CLI
 * gateway.
 *
 * Mirrors what a coding agent does: one file at a time, journalNodes right after
 * reading the file, then journalEdges for the connections that file makes.
 * Line numbers come from the actual sources in the checkout under bench/.
 *
 * Usage: node build-graph.ts [--repo koa|chalk]
 */

import { McpSession, contentText } from "./mcp-client.ts";
import { repoFromArgv, repoPath } from "./repos.ts";

async function main(): Promise<void> {
  const repo = repoFromArgv();
  const session = new McpSession({
    project: repo.project,
    cwd: repoPath(repo),
    cli: "npx",
  });

  await session.start();
  try {
    await session.listTools();

    for (const [file, nodes] of Object.entries(repo.graph.FILES)) {
      const r = await session.call("journalNodes", { nodes });
      console.log(
        `journalNodes ${file}: ${nodes.length} -> ${JSON.stringify(r).slice(0, 200)}`,
      );
    }
    for (const [file, edges] of Object.entries(repo.graph.EDGES)) {
      const payload = {
        edges: edges.map(([from, to, type]) => ({ from, to, type })),
      };
      const r = await session.call("journalEdges", payload);
      console.log(
        `journalEdges ${file}: ${edges.length} -> ${JSON.stringify(r).slice(0, 200)}`,
      );
    }

    const ctx = await session.call("getArchitectureContext", {});
    const txt = contentText(ctx);
    console.log("\n--- context ---");
    console.log("chars:", txt.length);
    console.log(txt.slice(0, 300));
  } finally {
    session.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
