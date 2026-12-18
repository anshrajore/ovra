# DPDP Rules 2025 — Breach Notification & Incident Runbook

1. **Detection & Containment (0–2 Hours):** Isolate compromised worker/API keys, rotate `OVRA_CREDENTIAL_KEK`, revoke affected OAuth tokens via `credentialBroker.revokeCredential()`.
2. **Impact Assessment (2–12 Hours):** Query `audit_logs` and `credential_audit` scoped by `workspace_id` to identify affected Data Principals and PII categories (`EMAIL`, `PHONE_IN`, `PAN`, `AADHAAR`).
3. **Notification (Within 72 Hours):** Notify the Data Protection Board of India (DPBI), CERT-In (within 6 hours for reportable cyber incidents), and affected Data Principals with plain-language mitigation steps.
4. **Post-Incident Audit:** Preserve immutable audit records and update `THREAT_MODEL.md`.
