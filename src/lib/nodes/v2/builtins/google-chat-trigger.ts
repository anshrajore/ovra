import type { INodeExecutionData, IPollContext, NodeDefinition } from "../types";

export const googleChatTriggerNodeV2: NodeDefinition = {
  description: {
    displayName: "Google Chat Trigger",
    name: "ovra.googleChatTrigger",
    icon: "MessageSquare",
    group: ["trigger"],
    version: 1,
    subtitle: "Poll new Chat messages",
    description: "Polls a Google Chat space for newly posted messages.",
    credentials: [{ name: "googleOAuth2Api", required: true }],
    inputs: [],
    outputs: ["main"],
    properties: [
      { displayName: "Space Name (e.g. spaces/AAAA)", name: "spaceName", type: "string", required: true, default: "spaces/" },
    ],
  },
  async poll(ctx: IPollContext): Promise<INodeExecutionData[][] | null> {
    const state = ctx.getStaticData();
    const seen = new Set<string>(Array.isArray(state.seenIds) ? (state.seenIds as string[]) : []);
    const spaceName = ctx.getNodeParameter<string>("spaceName", 0, "spaces/");
    const cred = await ctx.getCredentials("googleOAuth2Api");
    const res = await ctx.httpRequest({
      method: "GET",
      url: `https://chat.googleapis.com/v1/${spaceName}/messages?pageSize=20`,
      headers: { Authorization: `Bearer ${cred.accessToken || cred.access_token || ""}` },
    });
    const messages = ((res.body as any)?.messages || []) as Array<{ name: string }>;
    const fresh = messages.filter((m) => !seen.has(m.name));
    if (fresh.length === 0) return null;
    await ctx.setStaticData({ seenIds: [...Array.from(seen), ...fresh.map((m) => m.name)].slice(-200) });
    return [fresh.map((m, i) => ({ json: { ...m, source: "google_chat" }, pairedItem: { item: i } }))];
  },
};
