import { spawn } from "child_process";

export interface IsolatedCodeOptions {
  code: string;
  items: unknown[];
  timeoutMs?: number;
  maxMemoryMb?: number;
}

export interface IsolatedCodeResult {
  items: unknown[];
  durationMs: number;
}

const FORBIDDEN_PATTERNS = [
  /\bprocess\b/,
  /\brequire\s*\(/,
  /\bimport\s*\(/,
  /\bchild_process\b/,
  /\bfs\b/,
  /\bfetch\s*\(/,
  /\bglobalThis\b/,
  /\bFunction\s*\(/,
  /\beval\s*\(/,
];

/**
 * Executes user JavaScript in an isolated child Node process with:
 * - Empty environment (`env: {}`) so secrets/tokens are never exposed
 * - Memory cap via `--max-old-space-size`
 * - Hard execution timeout with SIGKILL
 * - Static blocklist + frozen runtime sandbox (no require, no process, no network)
 * NEVER uses in-process vm2.
 */
export async function runIsolatedCode(
  options: IsolatedCodeOptions
): Promise<IsolatedCodeResult> {
  const timeoutMs = Math.min(10000, Math.max(100, options.timeoutMs ?? 2000));
  const maxMemoryMb = Math.min(256, Math.max(32, options.maxMemoryMb ?? 64));

  for (const pattern of FORBIDDEN_PATTERNS) {
    if (pattern.test(options.code)) {
      throw new Error(`Code sandbox security violation: forbidden token matching ${pattern}`);
    }
  }

  const bootstrap = `
    "use strict";
    const vm = require("vm");
    let raw = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => { raw += chunk; });
    process.stdin.on("end", async () => {
      try {
        const input = JSON.parse(raw || "{}");
        const sandbox = Object.create(null);
        sandbox.$input = Object.freeze({ all: () => input.items || [] });
        sandbox.items = JSON.parse(JSON.stringify(input.items || []));
        sandbox.JSON = JSON;
        sandbox.Math = Math;
        sandbox.Date = Date;
        sandbox.Array = Array;
        sandbox.Object = Object;
        sandbox.String = String;
        sandbox.Number = Number;
        sandbox.Boolean = Boolean;

        const ctx = vm.createContext(sandbox, {
          codeGeneration: { strings: false, wasm: false }
        });
        const wrapped = "(function(items, $input) { " + input.code + " })(items, $input)";
        const result = vm.runInContext(wrapped, ctx, { timeout: ${timeoutMs} });
        const out = Array.isArray(result) ? result : (result !== undefined ? [result] : sandbox.items);
        process.stdout.write(JSON.stringify({ ok: true, items: out }));
      } catch (err) {
        process.stdout.write(JSON.stringify({ ok: false, error: err && err.message ? err.message : String(err) }));
        process.exitCode = 1;
      }
    });
  `;

  const startedAt = Date.now();

  return await new Promise<IsolatedCodeResult>((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [`--max-old-space-size=${maxMemoryMb}`, "-e", bootstrap],
      {
        stdio: ["pipe", "pipe", "pipe"],
        env: { NODE_ENV: "production" } as NodeJS.ProcessEnv, // Zero environment secrets
      }
    );

    let stdout = "";
    let stderr = "";
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill("SIGKILL");
        reject(new Error(`Code execution timed out after ${timeoutMs}ms`));
      }
    }, timeoutMs + 250);

    child.stdout.on("data", (d) => {
      stdout += d.toString();
      if (stdout.length > 512 * 1024) {
        settled = true;
        clearTimeout(timer);
        child.kill("SIGKILL");
        reject(new Error("Code output exceeded 512KB limit"));
      }
    });

    child.stderr.on("data", (d) => {
      stderr += d.toString();
    });

    child.on("error", (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(err);
      }
    });

    child.on("close", () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        const parsed = JSON.parse(stdout.trim() || "{}");
        if (!parsed.ok) {
          return reject(new Error(parsed.error || stderr || "Code execution failed"));
        }
        resolve({
          items: Array.isArray(parsed.items) ? parsed.items : [],
          durationMs: Date.now() - startedAt,
        });
      } catch {
        reject(new Error(stderr || "Invalid output from isolated Code runner"));
      }
    });

    child.stdin.write(JSON.stringify({ code: options.code, items: options.items }));
    child.stdin.end();
  });
}
