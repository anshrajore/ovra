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
import { editFieldsNodeV2 } from "./edit-fields";
import { dateTimeNodeV2 } from "./date-time";
import { cryptoNodeV2 } from "./crypto";
import { removeDuplicatesNodeV2 } from "./remove-duplicates";
import { sortNodeV2 } from "./sort";
import { limitNodeV2 } from "./limit";
import { htmlExtractNodeV2 } from "./html-extract";
import { markdownNodeV2 } from "./markdown";
import { summarizeNodeV2 } from "./summarize";
import { noOpNodeV2 } from "./no-op";
import { airtableNodeV2 } from "./airtable";
import { hubspotNodeV2 } from "./hubspot";
import { linearNodeV2 } from "./linear";
import { jiraNodeV2 } from "./jira";
import { asanaNodeV2 } from "./asana";
import { trelloNodeV2 } from "./trello";
import { clickUpNodeV2 } from "./clickup";
import { zendeskNodeV2 } from "./zendesk";
import { intercomNodeV2 } from "./intercom";
import { salesforceNodeV2 } from "./salesforce";
import { shopifyNodeV2 } from "./shopify";
import { twilioNodeV2 } from "./twilio";
import { sendGridNodeV2 } from "./sendgrid";
import { mailchimpNodeV2 } from "./mailchimp";
import { cloudflareNodeV2 } from "./cloudflare";
import { supabaseNodeV2 } from "./supabase";
import { pineconeNodeV2 } from "./pinecone";
import { gitLabNodeV2 } from "./gitlab";
import { zohoCrmNodeV2 } from "./zoho-crm";
import { cashfreeNodeV2 } from "./cashfree";
import { microsoftTeamsNodeV2 } from "./microsoft-teams";
import { microsoftOutlookNodeV2 } from "./microsoft-outlook";
import { dropboxNodeV2 } from "./dropbox";
import { boxNodeV2 } from "./box";
import { pagerDutyNodeV2 } from "./pagerduty";
import { sentryNodeV2 } from "./sentry";
import { datadogNodeV2 } from "./datadog";
import { postHogNodeV2 } from "./posthog";
import { mixpanelNodeV2 } from "./mixpanel";
import { figmaNodeV2 } from "./figma";
import { vercelNodeV2 } from "./vercel";
import { netlifyNodeV2 } from "./netlify";
import { digitalOceanNodeV2 } from "./digitalocean";
import { todoistNodeV2 } from "./todoist";
import { mondayNodeV2 } from "./monday";
import { pipedriveNodeV2 } from "./pipedrive";
import { typeformNodeV2 } from "./typeform";
import { calendlyNodeV2 } from "./calendly";
import { freshdeskNodeV2 } from "./freshdesk";
import { gupshupNodeV2 } from "./gupshup";
import { whatsAppCloudNodeV2, razorpayNodeV2, upiNodeV2 } from "./india-connectors";

/**
 * Browser-safe metadata catalog for all 102 built-in v2 nodes.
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
  editFieldsNodeV2.description,
  dateTimeNodeV2.description,
  cryptoNodeV2.description,
  removeDuplicatesNodeV2.description,
  sortNodeV2.description,
  limitNodeV2.description,
  htmlExtractNodeV2.description,
  markdownNodeV2.description,
  summarizeNodeV2.description,
  noOpNodeV2.description,
  airtableNodeV2.description,
  hubspotNodeV2.description,
  linearNodeV2.description,
  jiraNodeV2.description,
  asanaNodeV2.description,
  trelloNodeV2.description,
  clickUpNodeV2.description,
  zendeskNodeV2.description,
  intercomNodeV2.description,
  salesforceNodeV2.description,
  shopifyNodeV2.description,
  twilioNodeV2.description,
  sendGridNodeV2.description,
  mailchimpNodeV2.description,
  cloudflareNodeV2.description,
  supabaseNodeV2.description,
  pineconeNodeV2.description,
  gitLabNodeV2.description,
  zohoCrmNodeV2.description,
  cashfreeNodeV2.description,
  microsoftTeamsNodeV2.description,
  microsoftOutlookNodeV2.description,
  dropboxNodeV2.description,
  boxNodeV2.description,
  pagerDutyNodeV2.description,
  sentryNodeV2.description,
  datadogNodeV2.description,
  postHogNodeV2.description,
  mixpanelNodeV2.description,
  figmaNodeV2.description,
  vercelNodeV2.description,
  netlifyNodeV2.description,
  digitalOceanNodeV2.description,
  todoistNodeV2.description,
  mondayNodeV2.description,
  pipedriveNodeV2.description,
  typeformNodeV2.description,
  calendlyNodeV2.description,
  freshdeskNodeV2.description,
  gupshupNodeV2.description,
  whatsAppCloudNodeV2.description,
  razorpayNodeV2.description,
  upiNodeV2.description,
];
