import { describe, expect, it } from "vitest";
import { ExpressionEngine } from "../index";

describe("ExpressionEngine Sandbox & Fuzz Tests", () => {
  const ctx = {
    $json: { customer: { name: "Aarav", amount: 500 } },
    $input: { all: () => [{ id: 1 }, { id: 2 }] },
    $node: { Webhook: { json: { event: "payment.captured" } } },
    $env: { PUBLIC_REGION: "ap-south-1" },
  };

  it("resolves $json, $input.all(), $node['Name'].json, and $env", () => {
    expect(ExpressionEngine.evaluateExpression("{{$json.customer.name}}", ctx)).toBe("Aarav");
    expect(ExpressionEngine.evaluateExpression("{{$input.all()}}", ctx)).toEqual([{ id: 1 }, { id: 2 }]);
    expect(ExpressionEngine.evaluateExpression('{{$node["Webhook"].json.event}}', ctx)).toBe("payment.captured");
    expect(ExpressionEngine.evaluateExpression("{{$env.PUBLIC_REGION}}", ctx)).toBe("ap-south-1");
    expect(ExpressionEngine.interpolate("Hi {{$json.customer.name}} ({{$env.PUBLIC_REGION}})", ctx)).toBe(
      "Hi Aarav (ap-south-1)"
    );
  });

  it("blocks prototype pollution and constructor/process escapes", () => {
    const attacks = [
      "{{__proto__.polluted}}",
      "{{$json.constructor.prototype}}",
      "{{constructor.constructor('return process')()}}",
      "{{process.env.AWS_SECRET_ACCESS_KEY}}",
      "{{require('child_process').execSync('id')}}",
      "{{globalThis.process}}",
      "{{$json.__defineGetter__}}",
      "{{$node['Webhook'].json.constructor}}",
    ];

    for (const payload of attacks) {
      expect(ExpressionEngine.evaluateExpression(payload, ctx)).toBeUndefined();
      expect(ExpressionEngine.interpolate(payload, ctx)).toBe("");
    }
  });
});
