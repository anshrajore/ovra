import fs from "fs";
import path from "path";

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, "src");

const CHECKS = [
  {
    name: "No eval() or new Function() in runtime code",
    pattern: /\b(eval\s*\(|new\s+Function\s*\()/,
    ignore: (file, line) =>
      file.includes("__tests__") ||
      line.trim().startsWith("*") ||
      line.trim().startsWith("//") ||
      /without eval\(\)/i.test(line),
  },
  {
    name: "No vm2 usage",
    pattern: /from\s+["']vm2["']|require\(["']vm2["']\)/,
    ignore: () => false,
  },
  {
    name: "No target=_blank in studio or workflows",
    pattern: /target=["']_blank["']/,
    ignore: (file) => !file.includes("/studio/") && !file.includes("/workflows/"),
  },
  {
    name: "No window.open() in studio or workflows",
    pattern: /\bwindow\.open\s*\(/,
    ignore: (file) => !file.includes("/studio/") && !file.includes("/workflows/"),
  },
  {
    name: "No hardcoded production KEK fallback",
    pattern: /ovra-default-master-kek/,
    ignore: () => false,
  },
];

function walk(dir) {
  let files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files = files.concat(walk(full));
    } else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

const files = walk(SRC_DIR);
const violations = [];

for (const file of files) {
  const rel = path.relative(ROOT, file);
  const lines = fs.readFileSync(file, "utf8").split("\n");
  lines.forEach((line, idx) => {
    for (const check of CHECKS) {
      if (check.pattern.test(line) && !check.ignore(rel, line)) {
        violations.push(`${check.name} -> ${rel}:${idx + 1}`);
      }
    }
  });
}

if (violations.length > 0) {
  console.error("Security static check FAILED:");
  for (const v of violations) console.error(`  - ${v}`);
  process.exit(1);
}

console.log(`Security static check PASSED (${files.length} source files scanned, ${CHECKS.length} rules).`);
