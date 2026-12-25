/**
 * Minimal MCP client that talks to the real `@inqlab/code --mcp` stdio gateway.
 *
 * It spawns the CLI exactly the way an editor does (npx, stdio JSON-RPC) and
 * exposes initialize / tools/list / tools/call.
 */

import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import * as path from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const NPM_CACHE = path.join(ROOT, ".npm-cache");

/** Pinned CLI. The protocol floor can still change server-side, so re-measure all repos together. */
const CLI_PACKAGE = "@inqlab/code@1.1.0";

export type JsonRpcMessage = {
  jsonrpc?: string;
  id?: number;
  method?: string;
  params?: unknown;
  result?: Record<string, unknown>;
  error?: unknown;
  [key: string]: unknown;
};

export type McpSessionOptions = {
  project?: string;
  cwd?: string;
  branch?: string;
  cli?: string;
};

export type ToolCallResult = {
  result?: {
    content?: Array<{ type?: string; text?: string }>;
  } & Record<string, unknown>;
};

export class McpSession {
  project: string;
  cwd: string;
  branch: string | undefined;
  cli: string;

  private proc: ChildProcessWithoutNullStreams | undefined;
  private nextId = 1;
  private pending = new Map<
    number,
    { resolve: (msg: JsonRpcMessage) => void; reject: (err: Error) => void }
  >();
  private notifications: JsonRpcMessage[] = [];
  rawInitialize: JsonRpcMessage = {};
  rawTools: JsonRpcMessage = {};

  constructor(options: McpSessionOptions = {}) {
    this.project = options.project ?? "koa-bench";
    this.cwd = options.cwd ?? path.join(ROOT, "bench", "koa");
    this.branch = options.branch;
    this.cli = options.cli ?? "npx";
  }

  // ---- process / transport -------------------------------------------------
  async start(): Promise<void> {
    const env = { ...process.env };
    env.NODE_USE_ENV_PROXY = "1";
    env.npm_config_cache = NPM_CACHE;

    let cmd: string[];
    if (this.cli === "npx") {
      cmd = ["npx", "-y", CLI_PACKAGE, "--mcp", "-p", this.project];
    } else {
      // a locally installed dist entry, still the real CLI
      cmd = [this.cli, "--mcp", "-p", this.project];
    }
    if (this.branch) {
      cmd.push("-b", this.branch);
    }

    const proc = spawn(cmd[0], cmd.slice(1), {
      cwd: this.cwd,
      env,
      stdio: ["pipe", "pipe", "pipe"],
    });
    this.proc = proc;

    proc.on("exit", (code) => {
      for (const { reject } of this.pending.values()) {
        reject(new Error(`MCP process exited with ${code}`));
      }
      this.pending.clear();
    });

    const rl = createInterface({ input: proc.stdout });
    rl.on("line", (line) => this.handleLine(line));
    proc.stderr.on("data", () => {
      // drain stderr so the child never blocks on a full pipe
    });

    await this.initialize();
  }

  private handleLine(raw: string): void {
    const line = raw.trim();
    if (!line) return;
    let msg: JsonRpcMessage;
    try {
      msg = JSON.parse(line) as JsonRpcMessage;
    } catch {
      return;
    }
    if (typeof msg.id === "number" && this.pending.has(msg.id)) {
      const { resolve } = this.pending.get(msg.id)!;
      this.pending.delete(msg.id);
      resolve(msg);
    } else if (typeof msg.id === "number") {
      // response to an unknown id; ignore
    } else {
      this.notifications.push(msg);
    }
  }

  close(): void {
    const proc = this.proc;
    if (!proc) return;
    try {
      proc.stdin.end();
    } catch {
      // already closed
    }
    proc.kill();
  }

  // ---- JSON-RPC ------------------------------------------------------------
  private send(msg: JsonRpcMessage): void {
    if (!this.proc) throw new Error("session not started");
    this.proc.stdin.write(`${JSON.stringify(msg)}\n`);
  }

  request(
    method: string,
    params: Record<string, unknown> = {},
    timeoutSeconds = 60,
  ): Promise<JsonRpcMessage> {
    const rid = this.nextId;
    this.nextId += 1;
    this.send({ jsonrpc: "2.0", id: rid, method, params });

    return new Promise<JsonRpcMessage>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(rid);
        reject(new Error(`no response to ${method} in ${timeoutSeconds}s`));
      }, timeoutSeconds * 1000);

      this.pending.set(rid, {
        resolve: (msg) => {
          clearTimeout(timer);
          resolve(msg);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });
    });
  }

  notify(method: string, params: Record<string, unknown> = {}): void {
    this.send({ jsonrpc: "2.0", method, params });
  }

  // ---- MCP -----------------------------------------------------------------
  async initialize(): Promise<JsonRpcMessage> {
    const resp = await this.request("initialize", {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "cartocode-token-bench", version: "1.0.0" },
    });
    this.rawInitialize = resp;
    this.notify("notifications/initialized");
    return resp;
  }

  async listTools(): Promise<JsonRpcMessage> {
    const resp = await this.request("tools/list");
    this.rawTools = resp;
    return resp;
  }

  async call(
    name: string,
    args: Record<string, unknown> = {},
  ): Promise<ToolCallResult> {
    return (await this.request("tools/call", {
      name,
      arguments: args,
    })) as ToolCallResult;
  }
}

export function contentText(resp: ToolCallResult | JsonRpcMessage): string {
  const content = (resp as ToolCallResult).result?.content;
  return content?.[0]?.text ?? "";
}
