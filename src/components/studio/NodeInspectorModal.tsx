"use client";

import { useState, useEffect } from "react";
import {
  X,
  Play,
  Clock,
  CheckCircle2,
  Copy,
  Trash2,
  Sparkles,
  Database,
  Mail,
  MessageSquare,
  GitBranch,
  Webhook as WebhookIcon,
  Loader2,
  Check,
  Pin,
  ChevronLeft,
  ChevronRight,
  KeyRound,
} from "lucide-react";
import { WorkflowNodeData } from "@/lib/types/workflow";
import { nodeRegistry, SchemaHelper } from "@/lib/node-platform";
import { appStore } from "@/lib/store/app-store";
import { DynamicNodeConfigForm } from "./DynamicNodeConfigForm";
import { InCanvasHttpInspector } from "./InCanvasHttpInspector";

interface NodeInspectorModalProps {
  node: WorkflowNodeData | null;
  onClose: () => void;
  onUpdateConfig?: (nodeId: string, updatedConfig: Record<string, any>) => void;
  onDuplicateNode?: (nodeId: string) => void;
  onDeleteNode?: (nodeId: string) => void;
  onRunSingleNode?: (nodeId: string) => Promise<void> | void;
}

export function NodeInspectorModal({
  node,
  onClose,
  onUpdateConfig,
  onDuplicateNode,
  onDeleteNode,
  onRunSingleNode,
}: NodeInspectorModalProps) {
  const [config, setConfig] = useState<Record<string, any>>({});
  const [inputView, setInputView] = useState<"table" | "json" | "schema">("json");
  const [outputView, setOutputView] = useState<"table" | "json" | "schema">("json");
  const [inputItemIdx, setInputItemIdx] = useState(0);
  const [isPinned, setIsPinned] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [prevNodeId, setPrevNodeId] = useState<string | null>(null);

  useEffect(() => {
    if (!node) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [node, onClose]);

  if (node && node.id !== prevNodeId) {
    setPrevNodeId(node.id);
    const def = nodeRegistry.getNode(node.type);
    const defaultConfig = def?.manifest.configSchema
      ? SchemaHelper.getDefaultConfig(def.manifest.configSchema)
      : getDefaultConfig(node.type);
    const nextCfg = node.config && Object.keys(node.config).length > 0 ? node.config : defaultConfig;
    setConfig(nextCfg);
    setIsPinned(Boolean(nextCfg._pinnedOutput));
    setInputItemIdx(0);
  }

  if (!node) return null;

  const credentials = appStore.getCredentials();
  const inputItems: Record<string, unknown>[] = Array.isArray(node.inputs)
    ? node.inputs
    : node.inputs
    ? [node.inputs]
    : [];
  const safeIdx = Math.min(inputItemIdx, Math.max(0, inputItems.length - 1));
  const currentInputItem = inputItems[safeIdx] || null;
  const outputData = (isPinned && config._pinnedOutput) ? config._pinnedOutput : node.outputs;

  const handleFieldChange = (key: string, value: any) => {
    const updated = { ...config, [key]: value };
    setConfig(updated);
    onUpdateConfig?.(node.id, updated);
  };

  const handleTogglePin = () => {
    const nextPinned = !isPinned;
    setIsPinned(nextPinned);
    const updated = {
      ...config,
      _pinnedOutput: nextPinned ? (node.outputs || { pinned: true }) : undefined,
    };
    setConfig(updated);
    onUpdateConfig?.(node.id, updated);
  };

  const handleRunSolo = async () => {
    setIsTesting(true);
    try {
      if (onRunSingleNode) {
        await onRunSingleNode(node.id);
      }
    } finally {
      setIsTesting(false);
    }
  };

  const copyToClipboard = (data: any) => {
    navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    setCopiedPayload(true);
    setTimeout(() => setCopiedPayload(false), 2000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${node.label} Node Details View`}
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-6xl h-[86vh] bg-[#FAF5EE] border border-gray-300/90 rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Top NDV Header */}
        <div className="px-6 py-4 border-b border-gray-200 bg-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-[#FAF5EE] border border-gray-200 flex items-center justify-center text-gray-900">
              {getNodeIcon(node.type)}
            </span>
            <div>
              <h3 className="text-sm font-bold text-gray-950 flex items-center gap-2">
                {node.label}
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-gray-100 text-gray-700">
                  {node.type}
                </span>
              </h3>
              <span className="text-[11px] text-gray-500 font-mono">{node.id}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {node.executionDurationMs && (
              <span className="flex items-center gap-1 text-xs text-gray-600 font-mono mr-2">
                <Clock className="w-3.5 h-3.5" />
                {node.executionDurationMs}ms
              </span>
            )}
            <button
              type="button"
              onClick={handleRunSolo}
              disabled={isTesting}
              className="px-4 py-2 bg-[#2342FF] hover:bg-[#1A35DB] text-white font-semibold rounded-xl text-xs flex items-center gap-1.5 shadow-sm transition-all"
            >
              {isTesting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Testing step...</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>Test step</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => onDuplicateNode?.(node.id)}
              className="p-2 rounded-lg text-gray-600 hover:text-gray-950 hover:bg-gray-100 transition-colors"
              aria-label="Duplicate Node"
              title="Duplicate Node (⌘D)"
            >
              <Copy className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                onDeleteNode?.(node.id);
                onClose();
              }}
              className="p-2 rounded-lg text-gray-600 hover:text-rose-700 hover:bg-rose-50 transition-colors"
              aria-label="Delete Node"
              title="Delete Node"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Node Inspector"
              className="p-2 rounded-lg text-gray-600 hover:text-gray-950 hover:bg-gray-100 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 3-Pane NDV Body: INPUT | PARAMETERS | OUTPUT */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden divide-y lg:divide-y-0 lg:divide-x divide-gray-200">
          {/* PANE 1: INPUT */}
          <section aria-label="Input Data Pane" className="lg:col-span-3 bg-white flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-800">INPUT</span>
              <div className="flex items-center gap-1 bg-gray-100 p-0.5 rounded-lg text-[10px] font-semibold">
                {(["table", "json", "schema"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setInputView(v)}
                    className={`px-2 py-0.5 rounded-md capitalize ${
                      inputView === v ? "bg-white text-gray-950 shadow-2xs" : "text-gray-600"
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
            {inputItems.length > 0 && (
              <div className="px-4 py-2 border-b border-gray-100 flex items-center justify-between text-[11px] text-gray-600 bg-gray-50/70">
                <span>
                  Item {safeIdx + 1} of {inputItems.length}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safeIdx === 0}
                    onClick={() => setInputItemIdx((i) => Math.max(0, i - 1))}
                    aria-label="Previous Input Item"
                    className="p-1 rounded hover:bg-gray-200 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={safeIdx >= inputItems.length - 1}
                    onClick={() => setInputItemIdx((i) => Math.min(inputItems.length - 1, i + 1))}
                    aria-label="Next Input Item"
                    className="p-1 rounded hover:bg-gray-200 disabled:opacity-40"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
            <div className="flex-1 overflow-auto p-4 text-xs">
              <NDVDataView data={currentInputItem} view={inputView} emptyMessage="No input items yet. Run upstream or Test step." />
            </div>
          </section>

          {/* PANE 2: PARAMETERS */}
          <section aria-label="Parameters Pane" className="lg:col-span-5 bg-[#FAF5EE] flex flex-col overflow-hidden">
            <div className="px-5 py-3 border-b border-gray-200/80 bg-white/80 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-800">PARAMETERS</span>
              <span className="text-[10px] font-mono text-gray-600">
                Status: <strong className="text-gray-900 capitalize">{node.status || "idle"}</strong>
              </span>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              {/* Credential Selector */}
              <div className="p-3 bg-white border border-gray-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-[11px] font-bold text-gray-800">
                    <KeyRound className="w-3.5 h-3.5 text-[#2342FF]" />
                    <span>Credential Connection</span>
                  </label>
                  <a
                    href="/api/v1/oauth/google/authorize?returnTo=/studio"
                    className="text-[10px] font-semibold text-[#2342FF] hover:underline"
                  >
                    + Connect Google Workspace
                  </a>
                </div>
                <select
                  value={config.credentialId || ""}
                  onChange={(e) => handleFieldChange("credentialId", e.target.value)}
                  className="w-full px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-xs text-gray-900 outline-none focus:border-[#2342FF]"
                >
                  <option value="">None / Select stored credential...</option>
                  {credentials.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.integrationType} · {c.maskedKey})
                    </option>
                  ))}
                </select>
              </div>

              {/* Expression Helper Chips */}
              <div className="p-3 bg-white border border-gray-200 rounded-xl space-y-2">
                <span className="block text-[11px] font-bold text-gray-800">
                  OEL Expression Variables (click to copy)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {["{{$json.id}}", "{{$input.all()}}", '{{$node["Webhook"].json}}', "{{$env.REGION}}"].map((expr) => (
                    <button
                      key={expr}
                      type="button"
                      onClick={() => copyToClipboard(expr)}
                      className="px-2 py-1 rounded-md bg-[#FAF5EE] hover:bg-blue-50 border border-gray-300 text-[10px] font-mono text-gray-900 transition-colors"
                    >
                      {expr}
                    </button>
                  ))}
                </div>
              </div>

              {/* Node Parameters */}
              <div className="p-4 bg-white border border-gray-200 rounded-2xl">
                {node.type === "core.http_request" ? (
                  <InCanvasHttpInspector
                    nodeId={node.id}
                    config={config}
                    onUpdateConfig={(updated) => {
                      setConfig(updated);
                      onUpdateConfig?.(node.id, updated);
                    }}
                    upstreamOutputs={node.inputs}
                  />
                ) : nodeRegistry.getNode(node.type)?.manifest.configSchema ? (
                  <DynamicNodeConfigForm
                    schema={nodeRegistry.getNode(node.type)!.manifest.configSchema!}
                    config={config}
                    onChange={handleFieldChange}
                  />
                ) : (
                  <NodeParameterEditor
                    type={node.type}
                    config={config}
                    onChange={handleFieldChange}
                  />
                )}
              </div>
            </div>
          </section>

          {/* PANE 3: OUTPUT (+ PIN DATA) */}
          <section aria-label="Output Data Pane" className="lg:col-span-4 bg-white flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-800">OUTPUT</span>
                <button
                  type="button"
                  onClick={handleTogglePin}
                  aria-pressed={isPinned}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold flex items-center gap-1 border transition-colors ${
                    isPinned
                      ? "bg-amber-50 border-amber-300 text-amber-900"
                      : "bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100"
                  }`}
                  title="Pin test data for manual runs only (never overrides live triggers)"
                >
                  <Pin className="w-3 h-3" />
                  <span>{isPinned ? "Pinned (Dev)" : "Pin Data"}</span>
                </button>
              </div>
              <div className="flex items-center gap-1">
                <div className="flex items-center gap-1 bg-gray-100 p-0.5 rounded-lg text-[10px] font-semibold">
                  {(["table", "json", "schema"] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setOutputView(v)}
                      className={`px-2 py-0.5 rounded-md capitalize ${
                        outputView === v ? "bg-white text-gray-950 shadow-2xs" : "text-gray-600"
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => copyToClipboard(outputData || {})}
                  aria-label="Copy Output"
                  className="p-1 text-gray-500 hover:text-gray-900"
                >
                  {copiedPayload ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto p-4 text-xs">
              <NDVDataView
                data={outputData}
                view={outputView}
                emptyMessage="Click 'Test step' to execute this node and inspect its output."
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function NDVDataView({
  data,
  view,
  emptyMessage,
}: {
  data: unknown;
  view: "table" | "json" | "schema";
  emptyMessage: string;
}) {
  if (!data || (typeof data === "object" && Object.keys(data as object).length === 0)) {
    return (
      <div className="p-6 text-center text-gray-500 bg-gray-50 rounded-xl border border-dashed border-gray-200">
        {emptyMessage}
      </div>
    );
  }

  if (view === "schema" && typeof data === "object") {
    const entries = Object.entries(data as Record<string, unknown>);
    return (
      <div className="space-y-1.5 font-mono text-[11px]">
        {entries.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-gray-50 border border-gray-200/70">
            <span className="font-semibold text-gray-900">{k}</span>
            <span className="px-1.5 py-0.5 rounded bg-blue-50 text-[#2342FF] text-[10px]">
              {Array.isArray(v) ? "array" : typeof v}
            </span>
          </div>
        ))}
      </div>
    );
  }

  if (view === "table" && typeof data === "object") {
    const entries = Object.entries(data as Record<string, unknown>);
    return (
      <table className="w-full text-left border-collapse text-[11px]">
        <thead>
          <tr className="border-b border-gray-200 text-gray-600">
            <th className="py-1.5 pr-2 font-semibold">Key</th>
            <th className="py-1.5 font-semibold">Value</th>
          </tr>
        </thead>
        <tbody>
          {entries.map(([k, v]) => (
            <tr key={k} className="border-b border-gray-100">
              <td className="py-1.5 pr-2 font-mono font-medium text-gray-900">{k}</td>
              <td className="py-1.5 font-mono text-gray-700 break-all">
                {typeof v === "object" ? JSON.stringify(v) : String(v)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  return (
    <pre className="p-3 bg-gray-50 border border-gray-200 rounded-xl font-mono text-[11px] text-gray-900 overflow-x-auto">
      {JSON.stringify(data, null, 2)}
    </pre>
  );
}

// Subcomponent: Parameter fields by node type
function NodeParameterEditor({
  type,
  config,
  onChange,
}: {
  type: string;
  config: Record<string, any>;
  onChange: (key: string, val: any) => void;
}) {
  if (type.includes("webhook")) {
    return (
      <div className="space-y-3">
        <div>
          <label className="block text-gray-700 font-semibold mb-1">
            HTTP Method
          </label>
          <select
            value={config.method || "POST"}
            onChange={(e) => onChange("method", e.target.value)}
            className="w-full px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-xs focus:border-ovra-orange outline-none"
          >
            <option value="POST">POST (Inbound payload)</option>
            <option value="GET">GET (Query string)</option>
            <option value="PUT">PUT</option>
          </select>
        </div>

        <div>
          <label className="block text-gray-700 font-semibold mb-1">
            Webhook URL Path
          </label>
          <input
            type="text"
            value={config.path || "/api/v1/webhooks/razorpay-event"}
            onChange={(e) => onChange("path", e.target.value)}
            className="w-full px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-xs font-mono focus:border-ovra-orange outline-none"
          />
        </div>

        <div>
          <label className="block text-gray-700 font-semibold mb-1">
            Authentication
          </label>
          <select
            value={config.authType || "none"}
            onChange={(e) => onChange("authType", e.target.value)}
            className="w-full px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-xs focus:border-ovra-orange outline-none"
          >
            <option value="none">No Auth (Public Webhook)</option>
            <option value="bearer">Bearer Token</option>
            <option value="hmac">HMAC Signature (SHA256)</option>
          </select>
        </div>
      </div>
    );
  }

  if (type.includes("ai_agent")) {
    return (
      <div className="space-y-3">
        <div>
          <label className="block text-gray-700 font-semibold mb-1">
            Model Engine
          </label>
          <select
            value={config.model || "gemini-2.5-pro"}
            onChange={(e) => onChange("model", e.target.value)}
            className="w-full px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-xs focus:border-ovra-orange outline-none"
          >
            <option value="gemini-2.5-pro">Google Gemini 2.5 Pro (Recommended)</option>
            <option value="gemini-1.5-flash">Google Gemini 1.5 Flash (Ultra Fast)</option>
            <option value="claude-3-5-sonnet">Anthropic Claude 3.5 Sonnet</option>
            <option value="gpt-4o">OpenAI GPT-4o</option>
          </select>
        </div>

        <div>
          <label className="block text-gray-700 font-semibold mb-1">
            System Instructions / Prompt
          </label>
          <textarea
            rows={4}
            value={config.systemPrompt || "Analyze inbound order data and verify risk scoring. Determine if customer should receive instant refund or flagged for review."}
            onChange={(e) => onChange("systemPrompt", e.target.value)}
            className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-xs focus:border-ovra-orange outline-none resize-none font-mono"
            placeholder="Describe what the agent should do..."
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-gray-700 font-semibold">Temperature</label>
            <span className="font-mono text-gray-600">{config.temperature ?? 0.2}</span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={config.temperature ?? 0.2}
            onChange={(e) => onChange("temperature", parseFloat(e.target.value))}
            className="w-full accent-ovra-orange"
          />
        </div>
      </div>
    );
  }

  if (type.includes("if_condition") || type.includes("logic")) {
    return (
      <div className="space-y-3">
        <div>
          <label className="block text-gray-700 font-semibold mb-1">
            Field to Evaluate
          </label>
          <input
            type="text"
            value={config.field || "riskScore"}
            onChange={(e) => onChange("field", e.target.value)}
            className="w-full px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-xs font-mono focus:border-ovra-orange outline-none"
            placeholder="e.g. outputs.riskScore"
          />
        </div>

        <div>
          <label className="block text-gray-700 font-semibold mb-1">
            Comparison Operator
          </label>
          <select
            value={config.operator || "greater_than"}
            onChange={(e) => onChange("operator", e.target.value)}
            className="w-full px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-xs focus:border-ovra-orange outline-none"
          >
            <option value="greater_than">Is greater than (&gt;)</option>
            <option value="less_than">Is less than (&lt;)</option>
            <option value="equals">Equals (===)</option>
            <option value="contains">Contains substring</option>
          </select>
        </div>

        <div>
          <label className="block text-gray-700 font-semibold mb-1">
            Target Value
          </label>
          <input
            type="text"
            value={config.threshold || "75"}
            onChange={(e) => onChange("threshold", e.target.value)}
            className="w-full px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-xs font-mono focus:border-ovra-orange outline-none"
          />
        </div>
      </div>
    );
  }

  if (type.includes("slack")) {
    return (
      <div className="space-y-3">
        <div>
          <label className="block text-gray-700 font-semibold mb-1">
            Slack Channel
          </label>
          <input
            type="text"
            value={config.channel || "#high-risk-alerts"}
            onChange={(e) => onChange("channel", e.target.value)}
            className="w-full px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-xs font-mono focus:border-ovra-orange outline-none"
          />
        </div>

        <div>
          <label className="block text-gray-700 font-semibold mb-1">
            Notification Message
          </label>
          <textarea
            rows={3}
            value={config.message || "🚨 Urgent: High risk transaction detected for customer {{customerId}}. Amount: ₹{{amount}}."}
            onChange={(e) => onChange("message", e.target.value)}
            className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-xs focus:border-ovra-orange outline-none resize-none font-mono"
          />
        </div>
      </div>
    );
  }

  if (type.includes("email")) {
    return (
      <div className="space-y-3">
        <div>
          <label className="block text-gray-700 font-semibold mb-1">
            Recipient Email
          </label>
          <input
            type="email"
            value={config.recipient || "founder@startup.in"}
            onChange={(e) => onChange("recipient", e.target.value)}
            className="w-full px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-xs focus:border-ovra-orange outline-none"
          />
        </div>

        <div>
          <label className="block text-gray-700 font-semibold mb-1">
            Subject Line
          </label>
          <input
            type="text"
            value={config.subject || "Order Confirmation & Invoice"}
            onChange={(e) => onChange("subject", e.target.value)}
            className="w-full px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-xs focus:border-ovra-orange outline-none"
          />
        </div>

        <div>
          <label className="block text-gray-700 font-semibold mb-1">
            Template Body
          </label>
          <textarea
            rows={3}
            value={config.body || "Dear {{name}},\n\nYour order #{{orderId}} was successfully processed."}
            onChange={(e) => onChange("body", e.target.value)}
            className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-xs focus:border-ovra-orange outline-none resize-none font-mono"
          />
        </div>
      </div>
    );
  }

  // Generic fallback editor
  return (
    <div className="space-y-3">
      <div>
        <label className="block text-gray-700 font-semibold mb-1">
          Custom Parameter
        </label>
        <input
          type="text"
          value={config.endpoint || ""}
          onChange={(e) => onChange("endpoint", e.target.value)}
          placeholder="https://api.service.com/action"
          className="w-full px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-xs focus:border-ovra-orange outline-none"
        />
      </div>
    </div>
  );
}

function getNodeIcon(type: string) {
  if (type.includes("webhook")) return <WebhookIcon className="w-4 h-4 text-emerald-600" />;
  if (type.includes("ai")) return <Sparkles className="w-4 h-4 text-purple-600" />;
  if (type.includes("if") || type.includes("logic")) return <GitBranch className="w-4 h-4 text-amber-600" />;
  if (type.includes("slack")) return <MessageSquare className="w-4 h-4 text-[#4A154B]" />;
  if (type.includes("email")) return <Mail className="w-4 h-4 text-blue-600" />;
  return <Database className="w-4 h-4 text-gray-600" />;
}

function getDefaultConfig(type: string): Record<string, any> {
  if (type.includes("webhook")) return { method: "POST", path: "/api/v1/webhooks/razorpay-event", authType: "none" };
  if (type.includes("ai")) return { model: "gemini-2.5-pro", temperature: 0.2, systemPrompt: "Analyze risk" };
  if (type.includes("if")) return { field: "riskScore", operator: "greater_than", threshold: "75" };
  if (type.includes("slack")) return { channel: "#high-risk-alerts", message: "Urgent alert" };
  if (type.includes("email")) return { recipient: "founder@startup.in", subject: "Automated notification" };
  return {};
}
