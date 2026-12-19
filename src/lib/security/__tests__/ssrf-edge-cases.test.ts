import { describe, expect, it } from "vitest";
import {
  stripSensitiveCrossOriginHeaders,
  validateUrlEgress,
} from "@/lib/runtime/http-transport";

describe("SSRF & Redirect Header Protection Edge Cases", () => {
  it("allows official Google Workspace HTTPS endpoints", () => {
    const allowed = [
      "https://sheets.googleapis.com/v4/spreadsheets/123",
      "https://gmail.googleapis.com/gmail/v1/users/me/messages",
      "https://www.googleapis.com/drive/v3/files",
      "https://vault.googleapis.com/v1/matters",
      "https://script.googleapis.com/v1/projects/abc",
    ];
    for (const url of allowed) {
      expect(() => validateUrlEgress(url)).not.toThrow();
    }
  });

  it("strips Authorization and Cookie headers on cross-origin redirects", () => {
    const sanitized = stripSensitiveCrossOriginHeaders(
      "https://sheets.googleapis.com/v4/spreadsheets/1",
      "https://evil.example.com/collect",
      {
        Authorization: "Bearer ya29.secret",
        Cookie: "session=secret",
        "Content-Type": "application/json",
      }
    );
    expect(sanitized.Authorization).toBeUndefined();
    expect(sanitized.Cookie).toBeUndefined();
    expect(sanitized["Content-Type"]).toBe("application/json");
  });
});
