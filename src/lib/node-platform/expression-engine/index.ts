/**
 * @ovra/expression-engine
 * Safe expression evaluation and template interpolation without eval() or new Function().
 * Supports $json, $input.all(), $node["Name"].json, $env, and {{path}} dot-access.
 */

export interface ExpressionContext {
  $json?: Record<string, unknown>;
  $input?: { all: () => unknown[] };
  $node?: Record<string, { json?: Record<string, unknown> }>;
  $env?: Record<string, string>;
  inputs?: Record<string, unknown>;
  outputs?: Record<string, unknown>;
  [key: string]: unknown;
}

const FORBIDDEN_KEYS = new Set([
  "__proto__",
  "constructor",
  "prototype",
  "__defineGetter__",
  "__defineSetter__",
  "__lookupGetter__",
  "__lookupSetter__",
]);

const FORBIDDEN_TOKENS = /\b(process|require|import|globalThis|Function|eval|child_process|fs)\b/;

export class ExpressionEngine {
  /**
   * Resolve nested property path on an object safely without prototype traversal.
   */
  public static getPathValue(obj: unknown, path: string): unknown {
    if (!obj || typeof obj !== "object" || !path) return undefined;
    const clean = path.trim().replace(/^\{\{|\}\}$/g, "").trim();
    if (!clean || FORBIDDEN_TOKENS.test(clean)) return undefined;

    // Support $input.all()
    if (clean === "$input.all()") {
      const ctx = obj as ExpressionContext;
      return typeof ctx.$input?.all === "function" ? ctx.$input.all() : undefined;
    }

    // Support $node["Name"].json.field or $node['Name'].json.field
    const nodeMatch = clean.match(/^\$node\[["']([^"']+)["']\]\.json(?:\.(.+))?$/);
    if (nodeMatch) {
      const [, nodeName, subPath] = nodeMatch;
      const ctx = obj as ExpressionContext;
      const nodeJson = ctx.$node?.[nodeName]?.json;
      if (!subPath) return nodeJson;
      return this.walkPath(nodeJson, subPath.split("."));
    }

    const parts = clean.split(".");
    return this.walkPath(obj, parts);
  }

  private static walkPath(root: unknown, parts: string[]): unknown {
    let current: unknown = root;
    for (const part of parts) {
      if (current === null || current === undefined || typeof current !== "object") {
        return undefined;
      }
      if (!part || FORBIDDEN_KEYS.has(part)) return undefined;
      if (!Object.prototype.hasOwnProperty.call(current, part)) {
        return undefined;
      }
      current = (current as Record<string, unknown>)[part];
    }
    return current;
  }

  /**
   * Interpolate template strings with {{expression}} placeholders.
   */
  public static interpolate(
    template: string,
    context: Record<string, unknown>
  ): string {
    if (!template || typeof template !== "string") return template;

    return template.replace(/\{\{\s*([^}]+)\s*\}\}/g, (_, expr: string) => {
      const trimmed = expr.trim();
      if (FORBIDDEN_TOKENS.test(trimmed)) return "";
      const val = this.getPathValue(context, trimmed);
      if (val === undefined || val === null) return "";
      if (typeof val === "object") return JSON.stringify(val);
      return String(val);
    });
  }

  /**
   * Evaluate an expression directly (returns typed value if single {{expr}}).
   */
  public static evaluateExpression(
    expression: string,
    context: ExpressionContext
  ): unknown {
    if (typeof expression !== "string") return expression;
    const singleMatch = expression.trim().match(/^\{\{\s*([^}]+)\s*\}\}$/);
    if (singleMatch) {
      return this.getPathValue(context, singleMatch[1]);
    }
    return this.interpolate(expression, context);
  }

  /**
   * Safely evaluate comparison operators without eval()
   */
  public static evaluateCondition(
    left: unknown,
    operator:
      | "equals"
      | "not_equals"
      | "greater_than"
      | "less_than"
      | "greater_than_or_equal"
      | "less_than_or_equal"
      | "contains"
      | "starts_with"
      | "is_empty"
      | "is_not_empty",
    right?: unknown
  ): boolean {
    if (operator === "is_empty") {
      if (left === null || left === undefined || left === "") return true;
      if (Array.isArray(left)) return left.length === 0;
      if (typeof left === "object") return Object.keys(left).length === 0;
      return false;
    }
    if (operator === "is_not_empty") {
      return !this.evaluateCondition(left, "is_empty");
    }
    if (operator === "equals") return String(left) === String(right);
    if (operator === "not_equals") return String(left) !== String(right);

    const numLeft = Number(left);
    const numRight = Number(right);
    const areNumbers = !isNaN(numLeft) && !isNaN(numRight);

    if (operator === "greater_than") return areNumbers ? numLeft > numRight : String(left) > String(right);
    if (operator === "less_than") return areNumbers ? numLeft < numRight : String(left) < String(right);
    if (operator === "greater_than_or_equal") return areNumbers ? numLeft >= numRight : String(left) >= String(right);
    if (operator === "less_than_or_equal") return areNumbers ? numLeft <= numRight : String(left) <= String(right);

    if (operator === "contains") {
      if (typeof left === "string") return left.toLowerCase().includes(String(right).toLowerCase());
      if (Array.isArray(left)) return left.includes(right);
      return false;
    }
    if (operator === "starts_with") {
      return String(left).toLowerCase().startsWith(String(right).toLowerCase());
    }

    return false;
  }
}
