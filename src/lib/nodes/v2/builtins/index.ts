import { v2NodeRegistry } from "../registry";
import { webhookNodeV2 } from "./webhook";
import { ifNodeV2, switchNodeV2, mergeNodeV2, loopNodeV2, waitNodeV2 } from "./flow";
import { httpRequestNodeV2 } from "./http-request";
import { codeNodeV2 } from "./code";
import { aiAgentNodeV2 } from "./ai-agent";
import {
  gmailNodeV2,
  googleSheetsNodeV2,
  googleDriveNodeV2,
  googleDocsNodeV2,
  googleCalendarNodeV2,
} from "./google-workspace";
import {
  googleContactsNodeV2,
  googleFormsNodeV2,
  googleTasksNodeV2,
  googleMeetNodeV2,
  googleSlidesNodeV2,
} from "./google-workspace-extended";
import {
  googleChatNodeV2,
  googleAdminDirectoryNodeV2,
  googleKeepNodeV2,
  googleClassroomNodeV2,
  gmailTriggerNodeV2,
  googleDriveTriggerNodeV2,
  googleSheetsTriggerNodeV2,
  googleCalendarTriggerNodeV2,
} from "./google-workspace-admin";
import { googleVaultNodeV2 } from "./google-vault";
import { googleGroupsSettingsNodeV2 } from "./google-groups-settings";
import { googleAppsScriptNodeV2 } from "./google-apps-script";
import { googleFormsTriggerNodeV2 } from "./google-forms-trigger";
import { googleChatTriggerNodeV2 } from "./google-chat-trigger";
import { googleTasksTriggerNodeV2 } from "./google-tasks-trigger";
import { whatsAppCloudNodeV2, razorpayNodeV2, upiNodeV2 } from "./india-connectors";

export const BUILTIN_NODES_V2 = [
  webhookNodeV2,
  ifNodeV2,
  switchNodeV2,
  mergeNodeV2,
  loopNodeV2,
  waitNodeV2,
  httpRequestNodeV2,
  codeNodeV2,
  aiAgentNodeV2,
  gmailNodeV2,
  gmailTriggerNodeV2,
  googleSheetsNodeV2,
  googleSheetsTriggerNodeV2,
  googleDriveNodeV2,
  googleDriveTriggerNodeV2,
  googleDocsNodeV2,
  googleCalendarNodeV2,
  googleCalendarTriggerNodeV2,
  googleContactsNodeV2,
  googleFormsNodeV2,
  googleTasksNodeV2,
  googleMeetNodeV2,
  googleSlidesNodeV2,
  googleChatNodeV2,
  googleAdminDirectoryNodeV2,
  googleKeepNodeV2,
  googleClassroomNodeV2,
  googleVaultNodeV2,
  googleGroupsSettingsNodeV2,
  googleAppsScriptNodeV2,
  googleFormsTriggerNodeV2,
  googleChatTriggerNodeV2,
  googleTasksTriggerNodeV2,
  whatsAppCloudNodeV2,
  razorpayNodeV2,
  upiNodeV2,
];

let registered = false;

export function registerBuiltinNodesV2(force = false): void {
  if (registered && !force) return;
  for (const node of BUILTIN_NODES_V2) {
    v2NodeRegistry.register(node);
  }
  registered = true;
}

export * from "./webhook";
export * from "./flow";
export * from "./http-request";
export * from "./code";
export * from "./ai-agent";
export * from "./google-workspace";
export * from "./google-workspace-extended";
export * from "./google-workspace-admin";
export * from "./google-vault";
export * from "./google-groups-settings";
export * from "./google-apps-script";
export * from "./google-forms-trigger";
export * from "./google-chat-trigger";
export * from "./google-tasks-trigger";
export * from "./india-connectors";
