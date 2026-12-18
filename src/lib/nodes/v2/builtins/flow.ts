import type { INodeExecutionContext, INodeExecutionData, NodeDefinition } from "../types";

export const ifNodeV2: NodeDefinition = {
  description: {
    displayName: "IF",
    name: "ovra.if",
    icon: "GitBranch",
    group: ["flow"],
    version: 1,
    subtitle: "={{$parameter.field}} {{$parameter.operator}} {{$parameter.value}}",
    description: "Routes items to true (output 0) or false (output 1) branch.",
    inputs: ["main"],
    outputs: ["true", "false"],
    properties: [
      { displayName: "Field", name: "field", type: "string", required: true, default: "status" },
      {
        displayName: "Operator",
        name: "operator",
        type: "options",
        default: "equals",
        options: [
          { name: "Equals", value: "equals" },
          { name: "Not Equals", value: "not_equals" },
          { name: "Greater Than", value: "greater_than" },
          { name: "Less Than", value: "less_than" },
          { name: "Contains", value: "contains" },
        ],
      },
      { displayName: "Value", name: "value", type: "string", default: "" },
    ],
  },
  async execute(ctx: INodeExecutionContext): Promise<INodeExecutionData[][]> {
    const items = ctx.getInputData();
    const trueOut: INodeExecutionData[] = [];
    const falseOut: INodeExecutionData[] = [];

    for (let i = 0; i < items.length; i++) {
      const field = ctx.getNodeParameter<string>("field", i, "");
      const operator = ctx.getNodeParameter<string>("operator", i, "equals");
      const targetVal = ctx.getNodeParameter<unknown>("value", i, "");
      const actualVal = items[i].json[field];

      let match = false;
      if (operator === "equals") match = String(actualVal) === String(targetVal);
      else if (operator === "not_equals") match = String(actualVal) !== String(targetVal);
      else if (operator === "greater_than") match = Number(actualVal) > Number(targetVal);
      else if (operator === "less_than") match = Number(actualVal) < Number(targetVal);
      else if (operator === "contains") match = String(actualVal ?? "").includes(String(targetVal));

      const outItem: INodeExecutionData = { ...items[i], pairedItem: { item: i } };
      if (match) trueOut.push(outItem);
      else falseOut.push(outItem);
    }

    return [trueOut, falseOut];
  },
};

export const switchNodeV2: NodeDefinition = {
  description: {
    displayName: "Switch",
    name: "ovra.switch",
    icon: "Split",
    group: ["flow"],
    version: 1,
    description: "Routes items across up to 4 named output ports based on a field value.",
    inputs: ["main"],
    outputs: ["0", "1", "2", "fallback"],
    properties: [
      { displayName: "Field", name: "field", type: "string", required: true, default: "type" },
      {
        displayName: "Rules",
        name: "rules",
        type: "json",
        default: ["case_a", "case_b", "case_c"],
      },
    ],
  },
  async execute(ctx: INodeExecutionContext): Promise<INodeExecutionData[][]> {
    const items = ctx.getInputData();
    const outputs: INodeExecutionData[][] = [[], [], [], []];

    for (let i = 0; i < items.length; i++) {
      const field = ctx.getNodeParameter<string>("field", i, "type");
      const rules = ctx.getNodeParameter<string[]>("rules", i, []);
      const val = String(items[i].json[field] ?? "");
      const idx = rules.indexOf(val);
      const outIdx = idx >= 0 && idx < 3 ? idx : 3;
      outputs[outIdx].push({ ...items[i], pairedItem: { item: i } });
    }

    return outputs;
  },
};

export const mergeNodeV2: NodeDefinition = {
  description: {
    displayName: "Merge",
    name: "ovra.merge",
    icon: "GitMerge",
    group: ["flow"],
    version: 1,
    description: "Combines items from multiple incoming branches with multi-parent lineage.",
    inputs: ["input1", "input2"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Mode",
        name: "mode",
        type: "options",
        default: "append",
        options: [
          { name: "Append", value: "append" },
          { name: "Combine By Position", value: "combineByPosition" },
        ],
      },
    ],
  },
  async execute(ctx: INodeExecutionContext): Promise<INodeExecutionData[][]> {
    const in1 = ctx.getInputData(0);
    const in2 = ctx.getInputData(1);
    const mode = ctx.getNodeParameter<string>("mode", 0, "append");

    if (mode === "combineByPosition") {
      const len = Math.max(in1.length, in2.length);
      const merged: INodeExecutionData[] = [];
      for (let i = 0; i < len; i++) {
        merged.push({
          json: { ...(in1[i]?.json || {}), ...(in2[i]?.json || {}) },
          pairedItem: [
            ...(in1[i] ? [{ item: i, input: 0 }] : []),
            ...(in2[i] ? [{ item: i, input: 1 }] : []),
          ],
        });
      }
      return [merged];
    }

    const appended: INodeExecutionData[] = [
      ...in1.map((it, idx) => ({ ...it, pairedItem: { item: idx, input: 0 } })),
      ...in2.map((it, idx) => ({ ...it, pairedItem: { item: idx, input: 1 } })),
    ];
    return [appended];
  },
};

export const loopNodeV2: NodeDefinition = {
  description: {
    displayName: "Loop Over Items (SplitInBatches)",
    name: "ovra.loop",
    icon: "Repeat",
    group: ["flow"],
    version: 1,
    description: "Splits incoming items into bounded batches for iterative processing.",
    inputs: ["main"],
    outputs: ["loop", "done"],
    properties: [
      { displayName: "Batch Size", name: "batchSize", type: "number", default: 10, required: true },
    ],
  },
  async execute(ctx: INodeExecutionContext): Promise<INodeExecutionData[][]> {
    const items = ctx.getInputData();
    const batchSize = Math.max(1, Number(ctx.getNodeParameter<number>("batchSize", 0, 10)));
    const batch = items.slice(0, batchSize).map((it, i) => ({
      ...it,
      json: { ...it.json, _batchIndex: 0, _batchSize: batchSize },
      pairedItem: { item: i },
    }));
    const remaining = items.slice(batchSize).map((it, i) => ({
      ...it,
      pairedItem: { item: batchSize + i },
    }));
    return [batch, remaining];
  },
};

export const waitNodeV2: NodeDefinition = {
  description: {
    displayName: "Wait",
    name: "ovra.wait",
    icon: "Clock",
    group: ["flow"],
    version: 1,
    description: "Pauses workflow execution for a bounded duration.",
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      { displayName: "Wait Milliseconds", name: "waitMs", type: "number", default: 1000, required: true },
    ],
  },
  async execute(ctx: INodeExecutionContext): Promise<INodeExecutionData[][]> {
    const items = ctx.getInputData();
    const waitMs = Math.min(30000, Math.max(0, Number(ctx.getNodeParameter<number>("waitMs", 0, 100))));
    await new Promise<void>((resolve, reject) => {
      if (ctx.signal.aborted) return reject(new Error("Execution aborted"));
      const timer = setTimeout(() => resolve(), waitMs);
      ctx.signal.addEventListener("abort", () => {
        clearTimeout(timer);
        reject(new Error("Execution aborted"));
      }, { once: true });
    });
    return [items.map((it, i) => ({ ...it, pairedItem: { item: i } }))];
  },
};
