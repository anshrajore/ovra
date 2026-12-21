import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const ROOT = process.cwd();
const SCAN_DIRS = ["src", "scripts", ".github"];
const EXTENSIONS = new Set([".ts", ".tsx", ".js", ".mjs", ".cjs", ".json", ".yml", ".yaml"]);

const RULES = [
  { id: "OPENAI_API_KEY", regex: /\bsk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{24,}\b/g, msg: "Potential OpenAI API key" },
  { id: "ANTHROPIC_API_KEY", regex: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/g, msg: "Potential Anthropic API key" },
  { id: "GOOGLE_API_KEY", regex: /\bAIza[0-9A-Za-z_-]{30,}\b/g, msg: "Potential Google API key" },
  { id: "GITHUB_TOKEN", regex: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b/g, msg: "Potential GitHub token" },
  { id: "SLACK_TOKEN", regex: /\bxox[baprs]-[0-9A-Za-z-]{20,}\b/g, msg: "Potential Slack token" },
  { id: "STRIPE_LIVE_KEY", regex: /\b[sr]k_live_[0-9A-Za-z]{20,}\b/g, msg: "Potential Stripe live key" },
  { id: "RAZORPAY_SECRET", regex: /\brzp_live_[0-9A-Za-z]{14,}\b/g, msg: "Potential Razorpay live key" },
  { id: "AWS_ACCESS_KEY", regex: /\bAKIA[0-9A-Z]{16}\b/g, msg: "Potential AWS Access Key" },
  { id: "PRIVATE_KEY_PEM", regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/g, msg: "Private key block" },
];

function collectFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectFiles(full, out);
    else if (EXTENSIONS.has(path.extname(entry.name))) out.push(full);
  }
  return out;
}

function checkTrackedEnvFiles() {
  try {
    const tracked = execSync("git ls-files", { encoding: "utf8" })
      .split(/\r?\n/)
      .filter(Boolean);
    const forbiddenEnv = tracked.filter(
      (f) => /^\.env($|\.)/.test(path.basename(f)) && f !== ".env.example"
    );
    return forbiddenEnv;
  } catch {
    return [];
  }
}

const envLeaks = checkTrackedEnvFiles();
const findings = [];

for (const dir of SCAN_DIRS) {
  for (const file of collectFiles(path.join(ROOT, dir))) {
    const rel = path.relative(ROOT, file);
    const isTestFile = rel.includes("__tests__") || rel.endsWith(".test.ts") || rel.endsWith(".spec.ts");
    const content = fs.readFileSync(file, "utf8");
    const isClient = /^\s*["']use client["']\s*;?/m.test(content);
    const lines = content.split(/\r?\n/);

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.includes("secret-guardian:allow")) continue;

      for (const rule of RULES) {
        rule.regex.lastIndex = 0;
        const m = rule.regex.exec(line);
        if (m) {
          findings.push(`${rel}:${i + 1} [${rule.id}] ${rule.msg}`);
        }
      }

      if (isClient && !isTestFile) {
        const envMatch = line.match(/process\.env\.(?!NEXT_PUBLIC_|NODE_ENV\b)[A-Z0-9_]{3,}/);
        if (envMatch) {
          findings.push(`${rel}:${i + 1} [CLIENT_SERVER_ENV_LEAK] Server env ${envMatch[0]} in client component`);
        }
      }
    }
  }
}

if (envLeaks.length > 0 || findings.length > 0) {
  console.error("SECRET-LEAK GUARDIAN AGENT BLOCKED COMMIT/BUILD:");
  for (const envFile of envLeaks) console.error(`  - Tracked .env file detected: ${envFile}`);
  for (const f of findings) console.error(`  - ${f}`);
  process.exit(1);
}

console.log("Secret-Leak Guardian Agent PASSED (0 exposed keys, 0 tracked .env files, 0 client env leaks).");
