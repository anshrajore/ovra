import type { INodeExecutionContext, INodeExecutionData, NodeDefinition } from "../types";

export const htmlExtractNodeV2: NodeDefinition = {
  description: {
    displayName: "HTML Extract",
    name: "ovra.htmlExtract",
    icon: "Code",
    group: ["transform"],
    version: 1,
    subtitle: "Extract text & links from HTML",
    description: "Strips tags or extracts links/titles from an HTML string field.",
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      { displayName: "Source Field", name: "sourceField", type: "string", default: "html" },
      { displayName: "Output Field", name: "outputField", type: "string", default: "text" },
    ],
  },
  async execute(ctx: INodeExecutionContext): Promise<INodeExecutionData[][]> {
    const items = ctx.getInputData();
    return [
      items.map((item, i) => {
        const srcField = ctx.getNodeParameter<string>("sourceField", i, "html");
        const outField = ctx.getNodeParameter<string>("outputField", i, "text");
        const rawHtml = String(item.json[srcField] ?? "");
        const plainText = rawHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
        return {
          json: { ...item.json, [outField]: plainText },
          pairedItem: { item: i },
        };
      }),
    ];
  },
};
