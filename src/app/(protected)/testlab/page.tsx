"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  FlaskConical,
  Play,
  RotateCcw,
  CheckCircle2,
  XCircle,
  ArrowLeft,
  ShieldCheck,
  AlertTriangle,
  History,
  Terminal,
  Sparkles,
} from "lucide-react";
import { useAppStore } from "@/lib/store/use-app-store";
import { BUILTIN_NODE_CATALOG_V2 } from "@/lib/nodes/v2/builtins/catalog";
import { TESTLAB_SAMPLE_WORKFLOWS } from "@/lib/testlab/samples";

interface TestLabRunResponse {
  success: boolean;
  error?: string;
  validation?: {
    valid: boolean;
    errors: Array<{ code: string; message: string; nodeId?: string }>;
    warnings: Array<{ code: string; message: string }>;
  };
  credentialChecks?: Array<{
    nodeId: string;
    nodeLabel: string;
    connectorId: string | null;
    status: "valid" | "missing" | "not_required";
  }>;
  result?: {
    executionId: string;
    status: string;
    durationMs: number;
    error?: string;
    nodeResults: Record<
      string,
      {
        nodeId: string;
        status: "success" | "failed" | "skipped";
        attempts: number;
        durationMs: number;
        outputs: unknown[][];
        error?: string;
      }
    >;
  };
  logs?: string[];
}

export default function TestLabPage() {
  const store = useAppStore();
  const activeWorkspace = store.getActiveWorkspace();
  const workflows = store.getWorkflows();

  const [testMode, setTestMode] = useState<"full_workflow" | "single_node">("single_node");
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string>(TESTLAB_SAMPLE_WORKFLOWS[0]?.id || "");
  const [scenario, setScenario] = useState<string>("normal");
  const [selectedNodeType, setSelectedNodeType] = useState<string>(
    BUILTIN_NODE_CATALOG_V2[0]?.name || "ovra.editFields"
  );
  const [nodeConfigText, setNodeConfigText] = useState<string>('{\n  "mode": "merge",\n  "assignments": { "verified": true }\n}');
  const [mockInputText, setMockInputText] = useState<string>('{\n  "leadName": "Aarav Sharma",\n  "email": "aarav@ovra.in",\n  "amount": 1500\n}');
  const [useLiveCredentials, setUseLiveCredentials] = useState<boolean>(false);

  const [isRunning, setIsRunning] = useState(false);
  const [response, setResponse] = useState<TestLabRunResponse | null>(null);
  const [aiAnalysis, setAiAnalysis] = useState<any>(null);
  const [clientError, setClientError] = useState<string | null>(null);
  const [history, setHistory] = useState<Array<{ id: string; label: string; status: string; durationMs: number; ranAt: string }>>([]);

  useEffect(() => {
    void fetch(`/api/v1/testlab/run?workspaceId=${encodeURIComponent(activeWorkspace.id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (Array.isArray(json?.data?.history)) {
          setHistory(
            json.data.history.map((h: any) => ({
              id: h.executionId || h.id,
              label: `${h.workflowName} (${h.scenario || "normal"})`,
              status: h.status,
              durationMs: h.durationMs || 0,
              ranAt: new Date(h.createdAt).toLocaleTimeString(),
            }))
          );
        }
      })
      .catch(() => {});
  }, [activeWorkspace.id]);

  const allWorkflowChoices = useMemo(
    () => [
      ...workflows,
      ...TESTLAB_SAMPLE_WORKFLOWS.map((s) => ({ ...s.workflow, name: `[Sample] ${s.name}` })),
    ],
    [workflows]
  );

  const activeWorkflow = useMemo(
    () => allWorkflowChoices.find((w) => w.id === selectedWorkflowId) || allWorkflowChoices[0] || null,
    [allWorkflowChoices, selectedWorkflowId]
  );

  const handleRunTest = async () => {
    setClientError(null);
    let mockInput: Record<string, unknown> = {};
    let nodeConfig: Record<string, unknown> = {};
    try {
      mockInput = JSON.parse(mockInputText || "{}");
    } catch {
      setClientError("Mock Input JSON is invalid.");
      return;
    }
    try {
      nodeConfig = JSON.parse(nodeConfigText || "{}");
    } catch {
      setClientError("Node Config JSON is invalid.");
      return;
    }

    if (testMode === "full_workflow" && (!activeWorkflow || activeWorkflow.nodes.length === 0)) {
      setClientError("Select a workflow with at least one node, or switch to Single Node Test.");
      return;
    }

    setIsRunning(true);
    setAiAnalysis(null);
    try {
      const res = await fetch("/api/v1/testlab/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: testMode,
          scenario,
          workspaceId: activeWorkspace.id,
          useLiveCredentials,
          mockInput,
          nodeType: selectedNodeType,
          nodeConfig,
          workflow: testMode === "full_workflow" ? activeWorkflow : undefined,
        }),
      });
      const data = (await res.json()) as TestLabRunResponse;
      setResponse(data);
      if (!res.ok && data.error) {
        setClientError(data.error);
      }
      if (data.result) {
        setHistory((prev) => [
          {
            id: data.result!.executionId,
            label:
              testMode === "single_node"
                ? selectedNodeType
                : activeWorkflow?.name || "Workflow",
            status: data.result!.status,
            durationMs: data.result!.durationMs,
            ranAt: new Date().toLocaleTimeString(),
          },
          ...prev.slice(0, 9),
        ]);
      }
    } catch (err: any) {
      setClientError(err?.message || "Failed to execute TestLab run.");
    } finally {
      setIsRunning(false);
    }
  };

  const handleAnalyzeFailure = async () => {
    if (!response?.result) return;
    const res = await fetch("/api/v1/ai/analyze-failure", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workspaceId: activeWorkspace.id,
        result: {
          ...response.result,
          startedAt: new Date().toISOString(),
        },
      }),
    });
    const json = await res.json().catch(() => null);
    if (json?.data) setAiAnalysis(json.data);
  };

  const handleReset = () => {
    setResponse(null);
    setAiAnalysis(null);
    setClientError(null);
  };

  const nodeResultsList = response?.result
    ? Object.values(response.result.nodeResults)
    : [];

  return (
    <div className="min-h-screen bg-[#FAF5EE] text-gray-950 p-6 sm:p-10">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center gap-2">
          <Link
            href="/studio"
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white hover:bg-gray-100 text-xs font-semibold text-gray-700 hover:text-gray-950 transition-all border border-gray-200 shadow-2xs"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Canvas</span>
          </Link>
          <span className="text-gray-400 text-xs">/</span>
          <span className="text-xs font-mono text-gray-500">TestLab</span>
        </div>

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-gray-200">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#2342FF] font-bold uppercase tracking-wider mb-1">
              <FlaskConical className="w-4 h-4 text-[#2342FF]" />
              <span>Isolated DAG & Node Verification Environment</span>
            </div>
            <h1 className="text-3xl font-black text-gray-950 tracking-tight">
              OVRA TestLab
            </h1>
            <p className="text-sm text-gray-600 mt-1">
              Execute individual nodes or complete workflows against the real v2 DAG runtime using mock payloads or workspace credentials—isolated from production runs.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleRunTest}
              disabled={isRunning}
              className="px-5 py-2.5 rounded-xl bg-[#2342FF] hover:bg-[#1A35DB] text-white font-bold text-xs shadow-lg shadow-[#2342FF]/20 flex items-center gap-2 transition-all disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5 fill-white" />
              <span>{isRunning ? "Running Isolated Test..." : "Run Isolated Test"}</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-gray-100 text-gray-700 font-semibold text-xs border border-gray-200 flex items-center gap-1.5 transition-all"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>
        </div>

        {clientError && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{clientError}</span>
          </div>
        )}

        {/* Controls Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-4 bg-white p-5 rounded-2xl border border-gray-200 shadow-2xs">
            <div className="flex items-center gap-2 p-1 bg-gray-100 rounded-xl">
              <button
                type="button"
                onClick={() => setTestMode("single_node")}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  testMode === "single_node"
                    ? "bg-white text-gray-950 shadow-2xs"
                    : "text-gray-500 hover:text-gray-900"
                }`}
              >
                Single Node Test
              </button>
              <button
                type="button"
                onClick={() => setTestMode("full_workflow")}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  testMode === "full_workflow"
                    ? "bg-white text-gray-950 shadow-2xs"
                    : "text-gray-500 hover:text-gray-900"
                }`}
              >
                Full Workflow Test
              </button>
            </div>

            {testMode === "single_node" ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Select v2 Node ({BUILTIN_NODE_CATALOG_V2.length} registered)
                  </label>
                  <select
                    value={selectedNodeType}
                    onChange={(e) => setSelectedNodeType(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs text-gray-900 outline-none focus:border-[#2342FF]"
                  >
                    {BUILTIN_NODE_CATALOG_V2.map((n) => (
                      <option key={n.name} value={n.name}>
                        {n.displayName} ({n.name})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Node Config (JSON)
                  </label>
                  <textarea
                    rows={4}
                    value={nodeConfigText}
                    onChange={(e) => setNodeConfigText(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200 font-mono text-[11px] text-gray-900 outline-none focus:border-[#2342FF]"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Select Workspace or Sample Workflow
                </label>
                <select
                  value={activeWorkflow?.id || ""}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedWorkflowId(id);
                    const sample = TESTLAB_SAMPLE_WORKFLOWS.find((s) => s.id === id);
                    if (sample) setMockInputText(JSON.stringify(sample.mockInput, null, 2));
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs text-gray-900 outline-none focus:border-[#2342FF]"
                >
                  {allWorkflowChoices.map((wf) => (
                    <option key={wf.id} value={wf.id}>
                      {wf.name} ({wf.nodes.length} nodes)
                    </option>
                  ))}
                </select>
                <div className="mt-3">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Fault Injection Scenario
                  </label>
                  <select
                    value={scenario}
                    onChange={(e) => setScenario(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs text-gray-900 outline-none focus:border-[#2342FF]"
                  >
                    <option value="normal">Normal Execution (Dry-Run)</option>
                    <option value="rate_limit_429">HTTP 429 Rate Limit</option>
                    <option value="timeout">Execution Timeout &amp; AbortSignal</option>
                    <option value="large_payload">Large Payload (&gt;64 KiB)</option>
                    <option value="network_failure">Network Failure (ECONNREFUSED)</option>
                    <option value="cancellation">Mid-Run Cancellation</option>
                  </select>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Mock Input Item (JSON)
              </label>
              <textarea
                rows={4}
                value={mockInputText}
                onChange={(e) => setMockInputText(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-gray-50 border border-gray-200 font-mono text-[11px] text-gray-900 outline-none focus:border-[#2342FF]"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={useLiveCredentials}
                onChange={(e) => setUseLiveCredentials(e.target.checked)}
                className="rounded border-gray-300 text-[#2342FF]"
              />
              <span>
                Use real workspace credentials &amp; live API calls (unchecked = dry-run preview)
              </span>
            </label>
          </div>

          {/* Results, Credential Validation & Logs */}
          <div className="lg:col-span-7 space-y-4">
            {/* Credential Checks */}
            {response?.credentialChecks && response.credentialChecks.length > 0 && (
              <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-2xs space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-gray-800">
                  <ShieldCheck className="w-4 h-4 text-[#2342FF]" />
                  <span>Credential Validation</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {response.credentialChecks.map((c) => (
                    <div
                      key={c.nodeId}
                      className="px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs flex items-center justify-between"
                    >
                      <span className="font-medium text-gray-800 truncate">{c.nodeLabel}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          c.status === "valid"
                            ? "bg-emerald-50 text-emerald-700"
                            : c.status === "missing"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {c.status === "not_required"
                          ? "No Cred Needed"
                          : `${c.connectorId}: ${c.status}`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Node Execution Results & Error Trace */}
            <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-2xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                  Step Execution Results &amp; Outputs
                </span>
                {response?.result && (
                  <div className="flex items-center gap-3">
                    {response.result.status !== "SUCCESS" && (
                      <button
                        type="button"
                        onClick={handleAnalyzeFailure}
                        className="px-2.5 py-1 rounded-lg bg-[#2342FF]/10 text-[#2342FF] text-[11px] font-semibold flex items-center gap-1 hover:bg-[#2342FF]/20"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>Analyze Failure with AI</span>
                      </button>
                    )}
                    <span className="text-[11px] font-mono text-gray-500">
                      {response.result.status} • {response.result.durationMs}ms
                    </span>
                  </div>
                )}
              </div>
              {aiAnalysis && (
                <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-xs space-y-1.5">
                  <div className="font-bold text-indigo-950">
                    AI Failure Diagnosis ({aiAnalysis.category}) — Reviewable Only
                  </div>
                  <p className="text-indigo-900">{aiAnalysis.summary}</p>
                  <div className="text-[11px] text-indigo-800">
                    Recommended Retry: {aiAnalysis.recommendedRetryPolicy?.maxRetries}x ({aiAnalysis.recommendedRetryPolicy?.backoffMs}ms) • Timeout: {aiAnalysis.recommendedTimeoutMs}ms
                  </div>
                </div>
              )}

              {nodeResultsList.length === 0 ? (
                <p className="text-xs text-gray-500 py-6 text-center">
                  Run an isolated test to inspect real node outputs, lineage, and errors.
                </p>
              ) : (
                <div className="space-y-3">
                  {nodeResultsList.map((nr) => (
                    <div
                      key={nr.nodeId}
                      className={`p-3.5 rounded-xl border ${
                        nr.status === "failed"
                          ? "bg-red-50/50 border-red-200"
                          : "bg-gray-50 border-gray-200"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          {nr.status === "failed" ? (
                            <XCircle className="w-4 h-4 text-red-600" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          )}
                          <span className="font-bold text-xs text-gray-900">{nr.nodeId}</span>
                        </div>
                        <span className="font-mono text-[11px] text-gray-500">
                          {nr.durationMs}ms • attempts: {nr.attempts}
                        </span>
                      </div>

                      {nr.error && (
                        <div className="mb-2 p-2 rounded-lg bg-red-100/70 text-red-800 font-mono text-[11px]">
                          {nr.error}
                        </div>
                      )}

                      <pre className="p-2.5 rounded-lg bg-white border border-gray-200 font-mono text-[11px] text-gray-800 overflow-x-auto max-h-48">
                        {JSON.stringify(nr.outputs, null, 2)}
                      </pre>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Execution Logs & Test History */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-gray-950 text-gray-200 p-4 rounded-2xl space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-gray-400 uppercase">
                  <Terminal className="w-3.5 h-3.5" />
                  <span>Execution Logs</span>
                </div>
                <div className="font-mono text-[11px] max-h-40 overflow-y-auto space-y-1">
                  {(response?.logs || []).length === 0 ? (
                    <span className="text-gray-500">No logs yet.</span>
                  ) : (
                    response!.logs!.map((line, i) => <div key={i}>{line}</div>)
                  )}
                </div>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-gray-200 space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-gray-500 uppercase">
                  <History className="w-3.5 h-3.5" />
                  <span>Session Test History</span>
                </div>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {history.length === 0 ? (
                    <p className="text-xs text-gray-400">No test runs yet.</p>
                  ) : (
                    history.map((h) => (
                      <div
                        key={h.id}
                        className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-gray-50"
                      >
                        <span className="font-medium text-gray-800 truncate">{h.label}</span>
                        <span className="font-mono text-[10px] text-gray-500">
                          {h.status} · {h.durationMs}ms
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
