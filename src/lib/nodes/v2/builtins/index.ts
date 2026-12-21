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
  editFieldsNodeV2,
  dateTimeNodeV2,
  cryptoNodeV2,
  removeDuplicatesNodeV2,
  sortNodeV2,
  limitNodeV2,
  htmlExtractNodeV2,
  markdownNodeV2,
  summarizeNodeV2,
  noOpNodeV2,
  airtableNodeV2,
  hubspotNodeV2,
  linearNodeV2,
  jiraNodeV2,
  asanaNodeV2,
  trelloNodeV2,
  clickUpNodeV2,
  zendeskNodeV2,
  intercomNodeV2,
  salesforceNodeV2,
  shopifyNodeV2,
  twilioNodeV2,
  sendGridNodeV2,
  mailchimpNodeV2,
  cloudflareNodeV2,
  supabaseNodeV2,
  pineconeNodeV2,
  gitLabNodeV2,
  zohoCrmNodeV2,
  cashfreeNodeV2,
  microsoftTeamsNodeV2,
  microsoftOutlookNodeV2,
  dropboxNodeV2,
  boxNodeV2,
  pagerDutyNodeV2,
  sentryNodeV2,
  datadogNodeV2,
  postHogNodeV2,
  mixpanelNodeV2,
  figmaNodeV2,
  vercelNodeV2,
  netlifyNodeV2,
  digitalOceanNodeV2,
  todoistNodeV2,
  mondayNodeV2,
  pipedriveNodeV2,
  typeformNodeV2,
  calendlyNodeV2,
  freshdeskNodeV2,
  gupshupNodeV2,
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
export * from "./edit-fields";
export * from "./date-time";
export * from "./crypto";
export * from "./remove-duplicates";
export * from "./sort";
export * from "./limit";
export * from "./html-extract";
export * from "./markdown";
export * from "./summarize";
export * from "./no-op";
export * from "./airtable";
export * from "./hubspot";
export * from "./linear";
export * from "./jira";
export * from "./asana";
export * from "./trello";
export * from "./clickup";
export * from "./zendesk";
export * from "./intercom";
export * from "./salesforce";
export * from "./shopify";
export * from "./twilio";
export * from "./sendgrid";
export * from "./mailchimp";
export * from "./cloudflare";
export * from "./supabase";
export * from "./pinecone";
export * from "./gitlab";
export * from "./zoho-crm";
export * from "./cashfree";
export * from "./microsoft-teams";
export * from "./microsoft-outlook";
export * from "./dropbox";
export * from "./box";
export * from "./pagerduty";
export * from "./sentry";
export * from "./datadog";
export * from "./posthog";
export * from "./mixpanel";
export * from "./figma";
export * from "./vercel";
export * from "./netlify";
export * from "./digitalocean";
export * from "./todoist";
export * from "./monday";
export * from "./pipedrive";
export * from "./typeform";
export * from "./calendly";
export * from "./freshdesk";
export * from "./gupshup";
export * from "./india-connectors";
