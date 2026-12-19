import type { INodeExecutionData, IPollContext, NodeDefinition } from "../types";

export const googleFormsTriggerNodeV2: NodeDefinition = {
  description: {
    displayName: "Google Forms Trigger",
    name: "ovra.googleFormsTrigger",
    icon: "FileCheck2",
    group: ["trigger"],
    version: 1,
    subtitle: "Poll new form responses",
    description: "Polls a Google Form for newly submitted responses.",
    credentials: [{ name: "googleOAuth2Api", required: true }],
    inputs: [],
    outputs: ["main"],
    properties: [
      { displayName: "Form ID", name: "formId", type: "string", required: true, default: "" },
    ],
  },
  async poll(ctx: IPollContext): Promise<INodeExecutionData[][] | null> {
    const state = ctx.getStaticData();
    const seen = new Set<string>(Array.isArray(state.seenIds) ? (state.seenIds as string[]) : []);
    const formId = ctx.getNodeParameter<string>("formId", 0, "");
    const cred = await ctx.getCredentials("googleOAuth2Api");
    const res = await ctx.httpRequest({
      method: "GET",
      url: `https://forms.googleapis.com/v1/forms/${encodeURIComponent(formId)}/responses`,
      headers: { Authorization: `Bearer ${cred.accessToken || cred.access_token || ""}` },
    });
    const responses = ((res.body as any)?.responses || []) as Array<{ responseId: string }>;
    const fresh = responses.filter((r) => !seen.has(r.responseId));
    if (fresh.length === 0) return null;
    await ctx.setStaticData({ seenIds: [...Array.from(seen), ...fresh.map((r) => r.responseId)].slice(-200) });
    return [fresh.map((r, i) => ({ json: { ...r, source: "google_forms" }, pairedItem: { item: i } }))];
  },
};
