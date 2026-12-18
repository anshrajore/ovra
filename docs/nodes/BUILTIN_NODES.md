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
| `ovra.googleSheets` | Google Sheets | app | Declarative REST | `[1, 2]` (default `2`) | `googleOAuth2Api` |
| `ovra.googleDrive` | Google Drive | app | Declarative REST | `1` | `googleOAuth2Api` |
| `ovra.googleDocs` | Google Docs | app | Declarative REST | `1` | `googleOAuth2Api` |
| `ovra.googleCalendar` | Google Calendar | app | Declarative REST | `1` | `googleOAuth2Api` |
| `ovra.whatsAppCloud` | WhatsApp Business Cloud | india, app | Declarative REST | `1` | `whatsAppCloudApi` |
| `ovra.razorpay` | Razorpay | india, app | Declarative REST | `1` | `razorpayApi` |
| `ovra.upi` | UPI Intent / VPA | india | Programmatic | `1` | None |
