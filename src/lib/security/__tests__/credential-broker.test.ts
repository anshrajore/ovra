import { describe, expect, it } from "vitest";
import { credentialBroker } from "../credential-broker";

describe("CredentialBroker Fail-Closed & Workspace Scoping", () => {
  it("fails closed when credential does not exist (never returns mock keys)", async () => {
    await expect(
      credentialBroker.acquireLease("nonexistent_cred_id", {
        workspaceId: "ws_alpha",
      })
    ).rejects.toThrow(/not found/i);
  });

  it("blocks cross-workspace and mismatched-connector credential leases", async () => {
    const stored = await credentialBroker.storeCredential({
      id: "cred_ws_alpha_1",
      workspaceId: "ws_alpha",
      connectorId: "googleOAuth2Api",
      accountLabel: "alpha@ovra.in",
      authType: "oauth2",
      secret: { accessToken: "secret_alpha_token" },
    });

    const valid = await credentialBroker.acquireLease(stored.id, {
      workspaceId: "ws_alpha",
      connectorId: "googleOAuth2Api",
    });
    expect(valid.decryptedData.accessToken).toBe("secret_alpha_token");

    await expect(
      credentialBroker.acquireLease(stored.id, {
        workspaceId: "ws_beta",
        connectorId: "googleOAuth2Api",
      })
    ).rejects.toThrow(/CREDENTIAL_ACCESS_DENIED/i);

    await expect(
      credentialBroker.acquireLease(stored.id, {
        workspaceId: "ws_alpha",
        connectorId: "slackApi",
      })
    ).rejects.toThrow(/CREDENTIAL_CONNECTOR_MISMATCH/i);
  });
});
