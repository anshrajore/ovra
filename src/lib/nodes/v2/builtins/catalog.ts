import type { INodeTypeDescription } from "../types";
import { webhookNodeV2 } from "./webhook";
import { ifNodeV2, switchNodeV2, mergeNodeV2, loopNodeV2, waitNodeV2 } from "./flow";
import { httpRequestNodeV2 } from "./http-request";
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

/**
 * Browser-safe metadata catalog for all 52 built-in v2 nodes.
 * Excludes server-only execution runners (such as child_process Code sandbox).
 */
export const codeNodeDescriptionV2: INodeTypeDescription = {
  displayName: "Code (Isolated)",
  name: "ovra.code",
  icon: "Code2",
  group: ["transform"],
  version: 1,
  description:
    "Runs JavaScript transformations in an isolated child process with zero network, zero env/secret access, and strict CPU/memory limits.",
  inputs: ["main"],
  outputs: ["main"],
  properties: [
    {
      displayName: "JavaScript Code",
      name: "jsCode",
      type: "string",
      required: true,
      noDataExpression: true,
      default: "return items.map((item, idx) => ({ ...item, processed: true, idx }));",
    },
    {
      displayName: "Timeout (ms)",
      name: "timeoutMs",
      type: "number",
      default: 2000,
    },
  ],
};

export const BUILTIN_NODE_CATALOG_V2: INodeTypeDescription[] = [
  webhookNodeV2.description,
  ifNodeV2.description,
  switchNodeV2.description,
  mergeNodeV2.description,
  loopNodeV2.description,
  waitNodeV2.description,
  httpRequestNodeV2.description,
  codeNodeDescriptionV2,
  aiAgentNodeV2.description,
  gmailNodeV2.description,
  gmailTriggerNodeV2.description,
  googleSheetsNodeV2.description,
  googleSheetsTriggerNodeV2.description,
  googleDriveNodeV2.description,
  googleDriveTriggerNodeV2.description,
  googleDocsNodeV2.description,
  googleCalendarNodeV2.description,
  googleCalendarTriggerNodeV2.description,
  googleContactsNodeV2.description,
  googleFormsNodeV2.description,
  googleTasksNodeV2.description,
  googleMeetNodeV2.description,
  googleSlidesNodeV2.description,
  googleChatNodeV2.description,
  googleAdminDirectoryNodeV2.description,
  googleKeepNodeV2.description,
  googleClassroomNodeV2.description,
  googleVaultNodeV2.description,
  googleGroupsSettingsNodeV2.description,
  googleAppsScriptNodeV2.description,
  googleFormsTriggerNodeV2.description,
  googleChatTriggerNodeV2.description,
  googleTasksTriggerNodeV2.description,
  filterNodeV2.description,
  aggregateNodeV2.description,
  splitOutNodeV2.description,
  stopAndErrorNodeV2.description,
  scheduleTriggerNodeV2.description,
  errorTriggerNodeV2.description,
  slackNodeV2.description,
  discordNodeV2.description,
  notionNodeV2.description,
  githubNodeV2.description,
  stripeNodeV2.description,
  openAiNodeV2.description,
  geminiNodeV2.description,
  anthropicNodeV2.description,
  telegramNodeV2.description,
  resendNodeV2.description,
  whatsAppCloudNodeV2.description,
  razorpayNodeV2.description,
  upiNodeV2.description,
];
