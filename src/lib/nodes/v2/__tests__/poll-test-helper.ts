import type { IPollContext } from "../types";

export function makePollCtx(overrides: Partial<IPollContext> = {}): IPollContext {
  return {
    executionId: "exec_poll_test",
    workflowId: "wf_poll_test",
    workspaceId: "ws_poll_test",
    nodeId: "node_poll_test",
    nodeVersion: 1,
    mode: "trigger",
    signal: new AbortController().signal,
    getInputData: () => [],
    getNodeParameter: <T = unknown>(_n: string, _i?: number, fb?: T) => fb as T,
    getCredentials: async () => ({ accessToken: "tok_test" }),
    evaluateExpression: (e) => e,
    httpRequest: async () => ({ statusCode: 200, headers: {}, body: {} }),
    isNodeFeatureEnabled: () => true,
    logger: { info: () => {}, warn: () => {}, error: () => {} },
    getStaticData: () => ({}),
    setStaticData: async () => {},
    ...overrides,
  };
}
