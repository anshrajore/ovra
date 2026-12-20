import type { INodeExecutionContext, INodeExecutionData, NodeDefinition } from "../types";

export const markdownNodeV2: NodeDefinition = {
  description: {
    displayName: "Markdown",
    name: "ovra.markdown",
    icon: "FileText",
    group: ["transform"],
    version: 1,
    subtitle: "Convert Markdown to HTML",
    description: "Converts basic Markdown headings, bold, and links to HTML.",
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      { displayName: "Source Field", name: "sourceField", type: "string", default: "markdown" },
      { displayName: "Destination Field", name: "destinationField", type: "string", default: "html" },
    ],
  },
  async execute(ctx: INodeExecutionContext): Promise<INodeExecutionData[][]> {
    const items = ctx.getInputData();
    return [
      items.map((item, i) => {
        const src = ctx.getNodeParameter<string>("sourceField", i, "markdown");
        const dst = ctx.getNodeParameter<string>("destinationField", i, "html");
        const md = String(item.json[src] ?? "");
        const html = md
          .replace(/^### (.*)$/gm, "<h3>$1</h3>")
          .replace(/^## (.*)$/gm, "<h2>$1</h2>")
          .replace(/^# (.*)$/gm, "<h1>$1</h1>")
          .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
          .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2">$1</a>');
        return {
          json: { ...item.json, [dst]: html },
          pairedItem: { item: i },
        };
      }),
    ];
  },
};
