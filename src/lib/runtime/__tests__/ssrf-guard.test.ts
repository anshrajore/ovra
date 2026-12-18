import { describe, expect, it } from "vitest";
import {
  validateUrlEgress,
  validateUrlAndDnsEgress,
  stripSensitiveCrossOriginHeaders,
  safeFetch,
} from "../http-transport";
import { OVRAExecutionError } from "../types";

describe("Phase 4: SSRF Guard Matrix", () => {
  it("blocks RFC1918, loopback, link-local metadata, IPv6 ::1/ULA/link-local, IPv4-mapped IPv6, and decimal/octal/hex IPs", () => {
    const blocked = [
      "http://localhost/admin",
      "http://127.0.0.1:8080/health",
      "http://169.254.169.254/latest/meta-data/",
      "http://metadata.google.internal/computeMetadata/v1/",
      "http://10.0.0.1/internal",
      "http://172.16.5.4/internal",
      "http://192.168.1.1/router",
      "http://100.64.0.1/cgnat",
      "http://[::1]:3000/",
      "http://[fd00::1]/ula",
      "http://[fe80::1]/link-local",
      "http://[::ffff:127.0.0.1]/mapped-loopback",
      "http://[::ffff:169.254.169.254]/mapped-metadata",
      "http://2130706433/", // decimal 127.0.0.1
      "http://0x7f000001/", // hex 127.0.0.1
      "http://0177.0.0.1/", // octal 127.0.0.1
      "file:///etc/passwd",
    ];

    for (const url of blocked) {
      expect(validateUrlEgress(url).safe).toBe(false);
    }

    expect(validateUrlEgress("https://api.github.com/zen").safe).toBe(true);
  });

  it("blocks DNS rebinding when hostname resolves to private/metadata IP", async () => {
    const res = await validateUrlAndDnsEgress("https://rebind.attacker.example/hook", async () => [
      { address: "169.254.169.254", family: 4 },
    ]);
    expect(res.safe).toBe(false);
    expect(res.reason).toContain("DNS rebinding blocked");
  });

  it("blocks redirect-to-metadata and strips Authorization/Cookie on cross-origin redirects", async () => {
    const stripped = stripSensitiveCrossOriginHeaders(
      { Authorization: "Bearer secret", Cookie: "sid=abc", "Content-Type": "application/json" },
      "https://api.partner.com",
      "https://cdn.other.com"
    );
    expect(stripped["Authorization"]).toBeUndefined();
    expect(stripped["Cookie"]).toBeUndefined();
    expect(stripped["Content-Type"]).toBe("application/json");

    // Redirect to metadata IP must throw SSRF_BLOCKED
    await expect(
      safeFetch("https://safe.example.com/start", {
        lookupFn: async () => [{ address: "93.184.216.34", family: 4 }],
        fetchFn: async () =>
          new Response(null, {
            status: 302,
            headers: { Location: "http://169.254.169.254/latest/meta-data/" },
          }),
      })
    ).rejects.toMatchObject({ code: "SSRF_BLOCKED" } satisfies Partial<OVRAExecutionError>);

    // Cross-origin redirect to safe host strips Authorization header
    let secondCallAuthHeader: string | undefined;
    const okRes = await safeFetch("https://origin-a.example.com/step1", {
      headers: { Authorization: "Bearer top-secret" },
      lookupFn: async () => [{ address: "93.184.216.34", family: 4 }],
      fetchFn: async (input, init) => {
        if (String(input).includes("origin-a")) {
          return new Response(null, {
            status: 302,
            headers: { Location: "https://origin-b.example.com/step2" },
          });
        }
        secondCallAuthHeader = (init?.headers as Record<string, string>)["Authorization"];
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      },
    });
    expect(okRes.statusCode).toBe(200);
    expect(secondCallAuthHeader).toBeUndefined();
  });
});
