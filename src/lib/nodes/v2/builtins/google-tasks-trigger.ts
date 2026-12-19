import type { INodeExecutionData, IPollContext, NodeDefinition } from "../types";

export const googleTasksTriggerNodeV2: NodeDefinition = {
  description: {
    displayName: "Google Tasks Trigger",
    name: "ovra.googleTasksTrigger",
    icon: "CheckSquare",
    group: ["trigger"],
    version: 1,
    subtitle: "Poll new Google Tasks",
    description: "Polls a Google Tasks list for newly created tasks.",
    credentials: [{ name: "googleOAuth2Api", required: true }],
    inputs: [],
    outputs: ["main"],
    properties: [
      { displayName: "Task List ID", name: "tasklistId", type: "string", default: "@default" },
    ],
  },
  async poll(ctx: IPollContext): Promise<INodeExecutionData[][] | null> {
    const state = ctx.getStaticData();
    const seen = new Set<string>(Array.isArray(state.seenIds) ? (state.seenIds as string[]) : []);
    const tasklistId = ctx.getNodeParameter<string>("tasklistId", 0, "@default");
    const cred = await ctx.getCredentials("googleOAuth2Api");
    const res = await ctx.httpRequest({
      method: "GET",
      url: `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(tasklistId)}/tasks?maxResults=20`,
      headers: { Authorization: `Bearer ${cred.accessToken || cred.access_token || ""}` },
    });
    const items = ((res.body as any)?.items || []) as Array<{ id: string }>;
    const fresh = items.filter((t) => !seen.has(t.id));
    if (fresh.length === 0) return null;
    await ctx.setStaticData({ seenIds: [...Array.from(seen), ...fresh.map((t) => t.id)].slice(-200) });
    return [fresh.map((t, i) => ({ json: { ...t, source: "google_tasks" }, pairedItem: { item: i } }))];
  },
};
