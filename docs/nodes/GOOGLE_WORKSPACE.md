# Google Workspace Integration Guide

OVRA connects directly to Google Workspace using **OAuth2 Authorization Code + S256 PKCE** (`src/lib/security/google-oauth.ts`), with AES-256-GCM encrypted token storage and automatic refresh locking in `CredentialBroker`.

## OAuth2 Endpoints

- `GET /api/v1/oauth/google/authorize?workspaceId=...&returnTo=...` — Same-tab OAuth2 PKCE redirect (no popups or new tabs).
- `GET /api/v1/oauth/google/callback` — Validates `state` and `code_verifier` cookies, exchanges code for tokens, and stores encrypted `googleOAuth2Api` credentials.
- `GET /api/v1/oauth/google/status?workspaceId=...` — Returns masked connection status (never exposes secrets).
- `POST /api/v1/oauth/google/test` — Verifies the live token against `https://www.googleapis.com/oauth2/v2/userinfo`.
- `POST /api/v1/oauth/google/disconnect` — Marks the workspace credential revoked.
- `GET /api/v1/oauth/google/spreadsheets?credentialId=...&spreadsheetId=...` — Dynamically discovers spreadsheets and sheet tabs.

## Supported Nodes & Triggers (24)

- **Mail & Messaging:** `ovra.gmail`, `ovra.gmailTrigger`, `ovra.googleChat`, `ovra.googleChatTrigger`
- **Spreadsheets & Docs:** `ovra.googleSheets`, `ovra.googleSheetsTrigger`, `ovra.googleDocs`, `ovra.googleSlides`, `ovra.googleForms`, `ovra.googleFormsTrigger`
- **Storage & Collaboration:** `ovra.googleDrive`, `ovra.googleDriveTrigger`, `ovra.googleCalendar`, `ovra.googleCalendarTrigger`, `ovra.googleContacts`, `ovra.googleTasks`, `ovra.googleTasksTrigger`, `ovra.googleMeet`, `ovra.googleKeep`
- **Admin, Education & Governance:** `ovra.googleAdminDirectory`, `ovra.googleClassroom`, `ovra.googleVault`, `ovra.googleGroupsSettings`, `ovra.googleAppsScript`
