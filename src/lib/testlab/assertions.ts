export interface TestAssertionRule {
  id: string;
  path: string; // dot-separated path e.g. "status" or "nodeResults.n2.status"
  operator: "eq" | "neq" | "contains" | "gt" | "lt" | "exists";
  expected?: unknown;
}

export interface TestAssertionResult {
  id: string;
  path: string;
  operator: TestAssertionRule["operator"];
  expected?: unknown;
  actual: unknown;
  passed: boolean;
}

function getByPath(obj: unknown, dotPath: string): unknown {
  if (!dotPath) return obj;
  const parts = dotPath.split(".");
  let cur: any = obj;
  for (const part of parts) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = cur[part];
  }
  return cur;
}

export function evaluateTestAssertions(
  target: unknown,
  rules: TestAssertionRule[]
): { allPassed: boolean; results: TestAssertionResult[] } {
  const results: TestAssertionResult[] = rules.map((rule) => {
    const actual = getByPath(target, rule.path);
    let passed = false;

    switch (rule.operator) {
      case "exists":
        passed = actual !== undefined && actual !== null;
        break;
      case "eq":
        passed = actual === rule.expected;
        break;
      case "neq":
        passed = actual !== rule.expected;
        break;
      case "contains":
        passed =
          typeof actual === "string"
            ? actual.includes(String(rule.expected ?? ""))
            : Array.isArray(actual)
            ? actual.includes(rule.expected)
            : false;
        break;
      case "gt":
        passed = typeof actual === "number" && typeof rule.expected === "number" && actual > rule.expected;
        break;
      case "lt":
        passed = typeof actual === "number" && typeof rule.expected === "number" && actual < rule.expected;
        break;
    }

    return {
      id: rule.id,
      path: rule.path,
      operator: rule.operator,
      expected: rule.expected,
      actual,
      passed,
    };
  });

  return {
    allPassed: results.every((r) => r.passed),
    results,
  };
}
