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
import { filterNodeV2 } from "./filter";
import { aggregateNodeV2 } from "./aggregate";
import { splitOutNodeV2 } from "./split-out";
import { stopAndErrorNodeV2 } from "./stop-and-error";
import { scheduleTriggerNodeV2 } from "./schedule-trigger";
import { errorTriggerNodeV2 } from "./error-trigger";
import { slackNodeV2 } from "./slack";
import { discordNodeV2 } from "./discord";
import { notionNodeV2 } from "./notion";
import { githubNodeV2 } from "./github";
import { stripeNodeV2 } from "./stripe";
import { openAiNodeV2 } from "./openai";
import { geminiNodeV2 } from "./gemini";
import { anthropicNodeV2 } from "./anthropic";
import { telegramNodeV2 } from "./telegram";
import { resendNodeV2 } from "./resend";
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
  filterNodeV2,
  aggregateNodeV2,
  splitOutNodeV2,
  stopAndErrorNodeV2,
  scheduleTriggerNodeV2,
  errorTriggerNodeV2,
  slackNodeV2,
  discordNodeV2,
  notionNodeV2,
  githubNodeV2,
  stripeNodeV2,
  openAiNodeV2,
  geminiNodeV2,
  anthropicNodeV2,
  telegramNodeV2,
  resendNodeV2,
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
export * from "./filter";
export * from "./aggregate";
export * from "./split-out";
export * from "./stop-and-error";
export * from "./schedule-trigger";
export * from "./error-trigger";
export * from "./slack";
export * from "./discord";
export * from "./notion";
export * from "./github";
export * from "./stripe";
export * from "./openai";
export * from "./gemini";
export * from "./anthropic";
export * from "./telegram";
export * from "./resend";
export * from "./india-connectors";
