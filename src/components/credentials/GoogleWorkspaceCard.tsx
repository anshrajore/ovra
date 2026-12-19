"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, AlertCircle, Loader2, RefreshCw, Unlink, Plug } from "lucide-react";

interface GoogleConnection {
  id: string;
  accountLabel: string;
  maskedKey: string;
  expiresAt?: string | null;
  lastTestedAt?: string | null;
}

export function GoogleWorkspaceCard({
  workspaceId,
  returnTo = "/credentials",
}: {
  workspaceId: string;
  returnTo?: string;
}) {
  const [loading, setLoading] = useState(true);
  const [oauthConfigured, setOauthConfigured] = useState(false);
  const [connections, setConnections] = useState<GoogleConnection[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadStatus = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/oauth/google/status?workspaceId=${encodeURIComponent(workspaceId)}`);
      if (res.ok) {
        const data = await res.json();
        setOauthConfigured(Boolean(data.oauthConfigured));
        setConnections(Array.isArray(data.connections) ? data.connections : []);
      }
    } catch {
      // ignore unauthenticated preview state
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch(`/api/v1/oauth/google/status?workspaceId=${encodeURIComponent(workspaceId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setOauthConfigured(Boolean(data.oauthConfigured));
        setConnections(Array.isArray(data.connections) ? data.connections : []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [workspaceId]);

  const handleTest = async (id: string) => {
    setBusyId(id);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/v1/oauth/google/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credentialId: id, workspaceId }),
      });
      const data = await res.json();
      setStatusMessage(data.success ? `Connected as ${data.email || "Google user"}` : data.error || "Test failed");
    } catch {
      setStatusMessage("Failed to test Google Workspace connection");
    } finally {
      setBusyId(null);
    }
  };

  const handleDisconnect = async (id: string) => {
    setBusyId(id);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/v1/oauth/google/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credentialId: id, workspaceId }),
      });
      if (res.ok) {
        setStatusMessage("Google Workspace disconnected.");
        await loadStatus();
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="p-5 bg-white border border-gray-200 rounded-2xl shadow-2xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-gray-950 flex items-center gap-2">
            <span>Google Workspace (Direct OAuth2 PKCE)</span>
            {connections.length > 0 ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="w-3 h-3" /> Connected
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gray-100 text-gray-600">
                Not connected
              </span>
            )}
          </h2>
          <p className="text-xs text-gray-500 mt-1">
            Powers 24 nodes & triggers: Gmail, Sheets, Drive, Docs, Calendar, Contacts, Forms, Tasks, Meet, Slides, Chat, Admin Directory, Keep, Classroom, Vault, Groups Settings, and Apps Script.
          </p>
        </div>

        <a
          href={`/api/v1/oauth/google/authorize?workspaceId=${encodeURIComponent(workspaceId)}&returnTo=${encodeURIComponent(returnTo)}`}
          className="px-4 py-2 rounded-xl bg-[#2342FF] hover:bg-[#1A35DB] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
        >
          <Plug className="w-3.5 h-3.5" />
          {connections.length > 0 ? "Reconnect Google" : "Connect Google"}
        </a>
      </div>

      {!loading && !oauthConfigured && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Configure <code className="font-mono">GOOGLE_OAUTH_CLIENT_ID</code> and{" "}
            <code className="font-mono">GOOGLE_OAUTH_CLIENT_SECRET</code> on the server to enable live OAuth2 consent.
          </span>
        </div>
      )}

      {statusMessage && (
        <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900">
          {statusMessage}
        </div>
      )}

      {connections.length > 0 && (
        <div className="space-y-2">
          {connections.map((conn) => (
            <div
              key={conn.id}
              className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs"
            >
              <div>
                <div className="font-semibold text-gray-900">{conn.accountLabel}</div>
                <div className="text-[11px] font-mono text-gray-500">{conn.maskedKey}</div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleTest(conn.id)}
                  disabled={busyId === conn.id}
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-gray-300 hover:bg-gray-100 text-gray-800 font-medium inline-flex items-center gap-1"
                >
                  {busyId === conn.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                  Test
                </button>
                <button
                  type="button"
                  onClick={() => handleDisconnect(conn.id)}
                  disabled={busyId === conn.id}
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-rose-200 hover:bg-rose-50 text-rose-700 font-medium inline-flex items-center gap-1"
                >
                  <Unlink className="w-3 h-3" />
                  Disconnect
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
