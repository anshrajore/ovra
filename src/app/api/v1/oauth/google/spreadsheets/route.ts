import { NextResponse } from "next/server";
import { requireSessionContext } from "@/lib/security/auth-guard";
import { credentialBroker } from "@/lib/security/credential-broker";
import { safeFetch } from "@/lib/runtime/http-transport";

/**
 * Dynamically lists Google Spreadsheets or sheet tabs for an authorized Google Workspace credential.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const credentialId = searchParams.get("credentialId");
  const workspaceId = searchParams.get("workspaceId") || undefined;
  const spreadsheetId = searchParams.get("spreadsheetId");

  if (!credentialId) {
    return NextResponse.json({ success: false, error: "Missing credentialId" }, { status: 400 });
  }

  const auth = await requireSessionContext(request, {
    minRole: "viewer",
    requestedWorkspaceId: workspaceId,
  });
  if (!auth.ok) return auth.response;

  try {
    const lease = await credentialBroker.acquireLease(credentialId, {
      workspaceId: auth.ctx.workspaceId,
      userId: auth.ctx.userId,
    });
    const accessToken = lease.decryptedData.accessToken || lease.decryptedData.access_token;
    if (!accessToken) {
      return NextResponse.json({ success: false, error: "Missing access token" }, { status: 400 });
    }

    if (spreadsheetId) {
      const metaRes = await safeFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,properties.title,sheets.properties`,
        {
          method: "GET",
          headers: { Authorization: `Bearer ${accessToken}` },
          timeoutMs: 8000,
        }
      );
      const data = (metaRes.data || {}) as {
        spreadsheetId?: string;
        properties?: { title?: string };
        sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
      };
      return NextResponse.json({
        success: true,
        spreadsheetId: data.spreadsheetId,
        title: data.properties?.title,
        sheets: (data.sheets || []).map((s) => ({
          id: s.properties?.sheetId,
          title: s.properties?.title,
        })),
      });
    }

    const q = encodeURIComponent("mimeType='application/vnd.google-apps.spreadsheet' and trashed=false");
    const listRes = await safeFetch(
      `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&orderBy=modifiedTime%20desc&pageSize=50`,
      {
        method: "GET",
        headers: { Authorization: `Bearer ${accessToken}` },
        timeoutMs: 8000,
      }
    );
    const files = ((listRes.data as any)?.files || []) as Array<{
      id: string;
      name: string;
      modifiedTime?: string;
    }>;

    return NextResponse.json({
      success: true,
      spreadsheets: files.map((f) => ({
        id: f.id,
        name: f.name,
        modifiedTime: f.modifiedTime,
      })),
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to discover Google Spreadsheets" },
      { status: 502 }
    );
  }
}
