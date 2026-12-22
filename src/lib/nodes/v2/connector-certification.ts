import { registerBuiltinNodesV2 } from "./builtins";
import { v2NodeRegistry } from "./registry";

export interface ConnectorCertificationRecord {
  nodeName: string;
  displayName: string;
  credentialType: string | null;
  hasSchema: boolean;
  hasExecutionOrRouting: boolean;
  certified: boolean;
}

export const PRIORITY_CERTIFIED_CONNECTORS = [
  "ovra.httpRequest",
  "ovra.openai",
  "ovra.gmail",
  "ovra.googleSheets",
  "ovra.slack",
  "ovra.resend",
  "ovra.supabase",
  "ovra.razorpay",
  "ovra.whatsAppCloud",
  "ovra.github",
  "ovra.notion",
] as const;

export function getCertifiedConnectorMatrix(): ConnectorCertificationRecord[] {
  registerBuiltinNodesV2();
  return PRIORITY_CERTIFIED_CONNECTORS.map((name) => {
    const def = v2NodeRegistry.get(name);
    if (!def) {
      return {
        nodeName: name,
        displayName: name,
        credentialType: null,
        hasSchema: false,
        hasExecutionOrRouting: false,
        certified: false,
      };
    }
    const cred = def.description.credentials?.[0]?.name || null;
    const hasSchema = def.description.properties.length > 0;
    const hasExecutionOrRouting =
      Boolean(def.execute) ||
      def.description.properties.some((p) =>
        Boolean(p.routing || p.options?.some((o) => Boolean(o.routing?.request)))
      );

    return {
      nodeName: name,
      displayName: def.description.displayName,
      credentialType: cred,
      hasSchema,
      hasExecutionOrRouting,
      certified: hasSchema && hasExecutionOrRouting,
    };
  });
}
