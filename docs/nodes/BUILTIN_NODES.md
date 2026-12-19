# OVRA Built-In Node Reference (`v2`)

All built-in nodes are Zod-validated at registration in `src/lib/nodes/v2/registry.ts` and support version pinning, `pairedItem` lineage, and per-node fixtures in `src/lib/nodes/v2/fixtures/index.ts`.

| Node Name | Display Name | Group | Style | Versions | Credentials |
|---|---|---|---|---|---|
| `ovra.webhook` | Webhook | trigger | Trigger (`webhook` + `execute`) | `[1, 2]` (default `2`) | Optional HMAC |
| `ovra.if` | IF | flow | Programmatic | `1` | None |
| `ovra.switch` | Switch | flow | Programmatic | `1` | None |
| `ovra.merge` | Merge | flow | Programmatic | `1` | None |
| `ovra.loop` | Loop Over Items | flow | Programmatic | `1` | None |
| `ovra.wait` | Wait | flow | Programmatic | `1` | None |
| `ovra.httpRequest` | HTTP Request | transform | Programmatic (SSRF-guarded) | `[1, 2]` (default `2`) | `httpHeaderAuth` |
| `ovra.code` | Code (Isolated) | transform | Isolated Child Process | `1` | None (zero env) |
| `ovra.aiAgent` | AI Agent | ai | Programmatic (Tool/Budget) | `1` | `aiProviderApi` |
| `ovra.gmail` | Gmail | app | Declarative REST | `1` | `googleOAuth2Api` |
| `ovra.gmailTrigger` | Gmail Trigger | trigger | Polling Trigger | `1` | `googleOAuth2Api` |
| `ovra.googleSheets` | Google Sheets | app | Declarative REST | `[1, 2]` (default `2`) | `googleOAuth2Api` |
| `ovra.googleSheetsTrigger` | Google Sheets Trigger | trigger | Polling Trigger | `1` | `googleOAuth2Api` |
| `ovra.googleDrive` | Google Drive | app | Declarative REST | `1` | `googleOAuth2Api` |
| `ovra.googleDriveTrigger` | Google Drive Trigger | trigger | Polling Trigger | `1` | `googleOAuth2Api` |
| `ovra.googleDocs` | Google Docs | app | Declarative REST | `1` | `googleOAuth2Api` |
| `ovra.googleCalendar` | Google Calendar | app | Declarative REST | `1` | `googleOAuth2Api` |
| `ovra.googleCalendarTrigger` | Google Calendar Trigger | trigger | Polling Trigger | `1` | `googleOAuth2Api` |
| `ovra.googleContacts` | Google Contacts | app | Declarative REST | `1` | `googleOAuth2Api` |
| `ovra.googleForms` | Google Forms | app | Declarative REST | `1` | `googleOAuth2Api` |
| `ovra.googleFormsTrigger` | Google Forms Trigger | trigger | Polling Trigger | `1` | `googleOAuth2Api` |
| `ovra.googleTasks` | Google Tasks | app | Declarative REST | `1` | `googleOAuth2Api` |
| `ovra.googleTasksTrigger` | Google Tasks Trigger | trigger | Polling Trigger | `1` | `googleOAuth2Api` |
| `ovra.googleMeet` | Google Meet | app | Declarative REST | `1` | `googleOAuth2Api` |
| `ovra.googleSlides` | Google Slides | app | Declarative REST | `1` | `googleOAuth2Api` |
| `ovra.googleChat` | Google Chat | app | Declarative REST | `1` | `googleOAuth2Api` |
| `ovra.googleChatTrigger` | Google Chat Trigger | trigger | Polling Trigger | `1` | `googleOAuth2Api` |
| `ovra.googleAdminDirectory` | Google Admin Directory | app | Declarative REST | `1` | `googleOAuth2Api` |
| `ovra.googleKeep` | Google Keep | app | Declarative REST | `1` | `googleOAuth2Api` |
| `ovra.googleClassroom` | Google Classroom | app | Declarative REST | `1` | `googleOAuth2Api` |
| `ovra.googleVault` | Google Vault | app | Declarative REST | `1` | `googleOAuth2Api` |
| `ovra.googleGroupsSettings` | Google Groups Settings | app | Declarative REST | `1` | `googleOAuth2Api` |
| `ovra.googleAppsScript` | Google Apps Script | app | Declarative REST | `1` | `googleOAuth2Api` |
| `ovra.filter` | Filter | flow | Programmatic | `1` | None |
| `ovra.aggregate` | Aggregate | flow | Programmatic | `1` | None |
| `ovra.splitOut` | Split Out | flow | Programmatic | `1` | None |
| `ovra.stopAndError` | Stop and Error | flow | Programmatic | `1` | None |
| `ovra.scheduleTrigger` | Schedule Trigger | trigger | Programmatic | `1` | None |
| `ovra.errorTrigger` | Error Trigger | trigger | Programmatic | `1` | None |
| `ovra.slack` | Slack | app | Declarative REST | `1` | `slackApi` |
| `ovra.discord` | Discord | app | Declarative REST | `1` | `discordApi` |
| `ovra.notion` | Notion | app | Declarative REST | `1` | `notionApi` |
| `ovra.github` | GitHub | app | Declarative REST | `1` | `githubApi` |
| `ovra.stripe` | Stripe | app | Declarative REST | `1` | `stripeApi` |
| `ovra.openai` | OpenAI | ai | Declarative REST | `1` | `openAiApi` |
| `ovra.gemini` | Google Gemini | ai | Declarative REST | `1` | `googleGeminiApi` |
| `ovra.anthropic` | Anthropic Claude | ai | Declarative REST | `1` | `anthropicApi` |
| `ovra.telegram` | Telegram | app | Declarative REST | `1` | `telegramApi` |
| `ovra.resend` | Resend Email | app | Declarative REST | `1` | `resendApi` |
| `ovra.whatsAppCloud` | WhatsApp Business Cloud | india, app | Declarative REST | `1` | `whatsAppCloudApi` |
| `ovra.razorpay` | Razorpay | india, app | Declarative REST | `1` | `razorpayApi` |
| `ovra.upi` | UPI Intent / VPA | india | Programmatic | `1` | None |
