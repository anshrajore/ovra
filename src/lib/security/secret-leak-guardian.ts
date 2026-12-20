export interface SecretFinding {
  filePath: string;
  line: number;
  ruleId: string;
  severity: "critical" | "high";
  message: string;
  redactedMatch: string;
}

interface SecretPatternRule {
  id: string;
  severity: "critical" | "high";
  message: string;
  regex: RegExp;
}

const SECRET_RULES: SecretPatternRule[] = [
  {
    id: "OPENAI_API_KEY",
    severity: "critical",
    message: "Potential OpenAI API key exposed",
    regex: /\bsk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{24,}\b/g,
  },
  {
    id: "ANTHROPIC_API_KEY",
    severity: "critical",
    message: "Potential Anthropic Claude API key exposed",
    regex: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/g,
  },
  {
    id: "GOOGLE_API_KEY",
    severity: "critical",
    message: "Potential Google Cloud / Gemini API key exposed",
    regex: /\bAIza[0-9A-Za-z_-]{30,}\b/g,
  },
  {
    id: "GITHUB_TOKEN",
    severity: "critical",
    message: "Potential GitHub Personal Access or OAuth token exposed",
    regex: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b/g,
  },
  {
    id: "SLACK_TOKEN",
    severity: "critical",
    message: "Potential Slack Bot/User/App token exposed",
    regex: /\bxox[baprs]-[0-9A-Za-z-]{20,}\b/g,
  },
  {
    id: "STRIPE_LIVE_KEY",
    severity: "critical",
    message: "Potential Stripe live secret/restricted key exposed",
    regex: /\b[sr]k_live_[0-9A-Za-z]{20,}\b/g,
  },
  {
    id: "RAZORPAY_SECRET",
    severity: "critical",
    message: "Potential Razorpay live key exposed",
    regex: /\brzp_live_[0-9A-Za-z]{14,}\b/g,
  },
  {
    id: "AWS_ACCESS_KEY",
    severity: "critical",
    message: "Potential AWS Access Key ID exposed",
    regex: /\bAKIA[0-9A-Z]{16}\b/g,
  },
  {
    id: "PRIVATE_KEY_PEM",
    severity: "critical",
    message: "Private cryptographic key block detected",
    regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/g,
  },
  {
    id: "CLIENT_SERVER_ENV_LEAK",
    severity: "high",
    message: "Server-only environment secret referenced inside 'use client' module",
    regex: /process\.env\.(?!NEXT_PUBLIC_|NODE_ENV\b)[A-Z0-9_]{3,}/g,
  },
];

function redactToken(raw: string): string {
  if (raw.length <= 10) return "***REDACTED***";
  return `${raw.slice(0, 6)}...${raw.slice(-4)}`;
}

/**
 * Scans source text for exposed API keys, private keys, or client-bundle server env leaks.
 */
export function scanContentForSecretLeaks(
  filePath: string,
  content: string
): SecretFinding[] {
  const findings: SecretFinding[] = [];
  const isClientFile =
    /^\s*["']use client["']\s*;?/m.test(content) ||
    filePath.includes("/components/");
  const isTestOrFixture =
    filePath.includes("__tests__") ||
    filePath.endsWith(".test.ts") ||
    filePath.endsWith(".spec.ts");

  const lines = content.split(/\r?\n/);

  for (let idx = 0; idx < lines.length; idx++) {
    const lineText = lines[idx];
    if (lineText.includes("secret-guardian:allow")) continue;

    for (const rule of SECRET_RULES) {
      if (rule.id === "CLIENT_SERVER_ENV_LEAK" && !isClientFile) continue;
      if (isTestOrFixture && rule.id !== "PRIVATE_KEY_PEM") continue;

      rule.regex.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = rule.regex.exec(lineText)) !== null) {
        findings.push({
          filePath,
          line: idx + 1,
          ruleId: rule.id,
          severity: rule.severity,
          message: rule.message,
          redactedMatch: redactToken(match[0]),
        });
      }
    }
  }

  return findings;
}
