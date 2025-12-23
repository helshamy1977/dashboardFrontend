"use client";

import { useState, useEffect } from "react";
import Layout from "../../../components/Layout";

const API_BASE = "http://127.0.0.1:8000";

const PROVIDER_TYPES = [
  { value: "groq", label: "Groq", description: "Fast inference with Llama models" },
  { value: "openai", label: "OpenAI", description: "GPT-4 and GPT-3.5 models" },
  { value: "local", label: "Local (Ollama)", description: "Self-hosted models via Ollama" },
  { value: "custom_http", label: "Custom HTTP", description: "Custom OpenAI-compatible endpoint" },
];

const PRESET_MODELS = {
  groq: ["llama-3.1-70b-versatile", "llama-3.1-8b-instant", "mixtral-8x7b-32768"],
  openai: ["gpt-4-turbo", "gpt-4", "gpt-3.5-turbo"],
  local: ["llama3", "mistral", "codellama"],
  custom_http: [],
};

export default function AISettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  // Config state
  const [configured, setConfigured] = useState(false);
  const [providerType, setProviderType] = useState("groq");
  const [apiBaseUrl, setApiBaseUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [modelName, setModelName] = useState("");
  const [temperature, setTemperature] = useState(0.1);
  const [maxTokens, setMaxTokens] = useState(2048);
  const [embeddingModel, setEmbeddingModel] = useState("");

  // Data sources for reindexing
  const [dataSources, setDataSources] = useState([]);
  const [reindexingSchema, setReindexingSchema] = useState(null);
  const [reindexingDashboards, setReindexingDashboards] = useState(false);

  // AI Logs
  const [logs, setLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [showLogs, setShowLogs] = useState(false);

  useEffect(() => {
    loadConfig();
    loadDataSources();
  }, []);

  async function loadConfig() {
    setLoading(true);
    try {
      const resp = await fetch(`${API_BASE}/api/ai/config`, {
        credentials: "include",
      });
      if (resp.ok) {
        const data = await resp.json();
        setConfigured(data.configured || false);
        if (data.configured) {
          setProviderType(data.provider_type || "groq");
          setApiBaseUrl(data.api_base_url || "");
          setModelName(data.model_name || "");
          setTemperature(data.temperature ?? 0.1);
          setMaxTokens(data.max_tokens ?? 2048);
          setEmbeddingModel(data.embedding_model || "");
        }
      }
    } catch (err) {
      setError("Failed to load AI configuration");
    } finally {
      setLoading(false);
    }
  }

  async function loadDataSources() {
    try {
      const resp = await fetch(`${API_BASE}/api/projects/1/data-sources`, {
        credentials: "include",
      });
      if (resp.ok) {
        const data = await resp.json();
        setDataSources(data || []);
      }
    } catch (err) {
      console.error("Failed to load data sources:", err);
    }
  }

  async function saveConfig() {
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const payload = {
        provider_type: providerType,
        api_base_url: apiBaseUrl || getDefaultApiUrl(providerType),
        model_name: modelName,
        temperature,
        max_tokens: maxTokens,
        embedding_model: embeddingModel || undefined,
      };

      // Only include API key if it was entered (for updates without changing key)
      if (apiKey) {
        payload.api_key = apiKey;
      }

      const resp = await fetch(`${API_BASE}/api/ai/config`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const data = await resp.json();

      if (!resp.ok) {
        throw new Error(data.error || "Failed to save configuration");
      }

      setSuccess("AI configuration saved successfully!");
      setConfigured(true);
      setApiKey(""); // Clear API key after save
      
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function reindexSchema(dataSourceId) {
    setReindexingSchema(dataSourceId);
    try {
      const resp = await fetch(`${API_BASE}/api/ai/reindex/schema`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ data_source_id: dataSourceId }),
      });

      const data = await resp.json();

      if (!data.success) {
        throw new Error(data.error || "Failed to reindex schema");
      }

      alert(`Schema indexed! ${data.entries_count} entries created.`);
    } catch (err) {
      alert("Error: " + err.message);
    } finally {
      setReindexingSchema(null);
    }
  }

  async function reindexDashboards() {
    setReindexingDashboards(true);
    try {
      const resp = await fetch(`${API_BASE}/api/ai/reindex/dashboards`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ project_id: 1 }),
      });

      const data = await resp.json();

      if (!data.success) {
        throw new Error(data.error || "Failed to reindex dashboards");
      }

      alert(`Dashboards indexed! ${data.entries_count} entries created.`);
    } catch (err) {
      alert("Error: " + err.message);
    } finally {
      setReindexingDashboards(false);
    }
  }

  async function loadLogs() {
    setLogsLoading(true);
    try {
      const resp = await fetch(`${API_BASE}/api/ai/logs`, {
        credentials: "include",
      });
      if (resp.ok) {
        const data = await resp.json();
        setLogs(data.logs || []);
      }
    } catch (err) {
      console.error("Failed to load AI logs:", err);
    } finally {
      setLogsLoading(false);
    }
  }

  function getDefaultApiUrl(provider) {
    switch (provider) {
      case "groq":
        return "https://api.groq.com/openai/v1";
      case "openai":
        return "https://api.openai.com/v1";
      case "local":
        return "http://localhost:11434/api";
      default:
        return "";
    }
  }

  function handleProviderChange(provider) {
    setProviderType(provider);
    setApiBaseUrl(getDefaultApiUrl(provider));
    setModelName(PRESET_MODELS[provider]?.[0] || "");
  }

  return (
    <Layout>
      <div className="page-header" style={{ marginBottom: "24px" }}>
        <h1 className="page-title">AI Settings</h1>
        <p className="page-subtitle">Configure the AI provider for natural language queries</p>
      </div>

      {loading ? (
        <div className="empty-state"><p>Loading configuration...</p></div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 360px", gap: "24px" }}>
          {/* Main Config Form */}
          <div>
            <div className="card">
              <div className="card-header">
                <span className="card-title">AI Provider Configuration</span>
                {configured && (
                  <span className="status-badge connected">
                    <span className="status-dot"></span>
                    Configured
                  </span>
                )}
              </div>
              <div className="card-body">
                {error && (
                  <div style={{ padding: "12px", background: "rgba(239, 68, 68, 0.1)", borderRadius: "8px", marginBottom: "16px", color: "var(--accent-red)", fontSize: "13px" }}>
                    {error}
                  </div>
                )}
                {success && (
                  <div style={{ padding: "12px", background: "rgba(16, 185, 129, 0.1)", borderRadius: "8px", marginBottom: "16px", color: "var(--accent-green)", fontSize: "13px" }}>
                    {success}
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">Provider Type</label>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "8px" }}>
                    {PROVIDER_TYPES.map((provider) => (
                      <button
                        key={provider.value}
                        type="button"
                        onClick={() => handleProviderChange(provider.value)}
                        style={{
                          padding: "12px",
                          borderRadius: "8px",
                          border: `2px solid ${providerType === provider.value ? "var(--accent-blue)" : "var(--border-default)"}`,
                          background: providerType === provider.value ? "rgba(59, 130, 246, 0.1)" : "var(--bg-tertiary)",
                          cursor: "pointer",
                          textAlign: "left",
                        }}
                      >
                        <div style={{ fontWeight: "600", fontSize: "13px", color: "var(--text-primary)", marginBottom: "2px" }}>
                          {provider.label}
                        </div>
                        <div style={{ fontSize: "11px", color: "var(--text-tertiary)" }}>
                          {provider.description}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">API Base URL</label>
                  <input
                    type="text"
                    className="form-input"
                    value={apiBaseUrl}
                    onChange={(e) => setApiBaseUrl(e.target.value)}
                    placeholder={getDefaultApiUrl(providerType)}
                  />
                  <p style={{ fontSize: "11px", color: "var(--text-tertiary)", marginTop: "4px" }}>
                    Default: {getDefaultApiUrl(providerType)}
                  </p>
                </div>

                <div className="form-group">
                  <label className="form-label">API Key</label>
                  <input
                    type="password"
                    className="form-input"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={configured ? "••••••••••••••••" : "Enter your API key"}
                  />
                  {configured && (
                    <p style={{ fontSize: "11px", color: "var(--text-tertiary)", marginTop: "4px" }}>
                      Leave empty to keep the existing key
                    </p>
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label">Model Name</label>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <input
                      type="text"
                      className="form-input"
                      value={modelName}
                      onChange={(e) => setModelName(e.target.value)}
                      placeholder="e.g., llama-3.1-70b-versatile"
                      style={{ flex: 1 }}
                    />
                    {PRESET_MODELS[providerType]?.length > 0 && (
                      <select
                        className="form-select"
                        value=""
                        onChange={(e) => e.target.value && setModelName(e.target.value)}
                        style={{ width: "auto" }}
                      >
                        <option value="">Presets...</option>
                        {PRESET_MODELS[providerType].map((model) => (
                          <option key={model} value={model}>{model}</option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Temperature</label>
                    <input
                      type="number"
                      className="form-input"
                      value={temperature}
                      onChange={(e) => setTemperature(parseFloat(e.target.value))}
                      min="0"
                      max="1"
                      step="0.1"
                    />
                    <p style={{ fontSize: "11px", color: "var(--text-tertiary)", marginTop: "4px" }}>
                      0.0 = deterministic, 1.0 = creative
                    </p>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Max Tokens</label>
                    <input
                      type="number"
                      className="form-input"
                      value={maxTokens}
                      onChange={(e) => setMaxTokens(parseInt(e.target.value))}
                      min="256"
                      max="8192"
                      step="256"
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Embedding Model (optional)</label>
                  <input
                    type="text"
                    className="form-input"
                    value={embeddingModel}
                    onChange={(e) => setEmbeddingModel(e.target.value)}
                    placeholder="e.g., nomic-embed-text"
                  />
                  <p style={{ fontSize: "11px", color: "var(--text-tertiary)", marginTop: "4px" }}>
                    Used for semantic search of schemas and dashboards
                  </p>
                </div>
              </div>
              <div className="card-footer" style={{ display: "flex", justifyContent: "flex-end" }}>
                <button className="btn btn-primary" onClick={saveConfig} disabled={saving}>
                  {saving ? "Saving..." : "Save Configuration"}
                </button>
              </div>
            </div>

            {/* AI Logs Section */}
            <div className="card" style={{ marginTop: "24px" }}>
              <div className="card-header">
                <span className="card-title">AI Query Logs</span>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    if (!showLogs) loadLogs();
                    setShowLogs(!showLogs);
                  }}
                >
                  {showLogs ? "Hide Logs" : "View Logs"}
                </button>
              </div>
              {showLogs && (
                <div className="card-body" style={{ padding: 0 }}>
                  {logsLoading ? (
                    <div style={{ padding: "24px", textAlign: "center", color: "var(--text-tertiary)" }}>
                      Loading logs...
                    </div>
                  ) : logs.length === 0 ? (
                    <div style={{ padding: "24px", textAlign: "center", color: "var(--text-tertiary)" }}>
                      No AI query logs yet.
                    </div>
                  ) : (
                    <div style={{ maxHeight: "400px", overflow: "auto" }}>
                      <table className="data-table" style={{ fontSize: "12px" }}>
                        <thead>
                          <tr>
                            <th>Time</th>
                            <th>Type</th>
                            <th>Query</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {logs.slice(0, 50).map((log, idx) => (
                            <tr key={idx}>
                              <td style={{ whiteSpace: "nowrap" }}>
                                {new Date(log.created_at).toLocaleString()}
                              </td>
                              <td>
                                <span className="widget-tag">{log.query_type}</span>
                              </td>
                              <td style={{ maxWidth: "300px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {log.query || log.question}
                              </td>
                              <td>
                                <span className={`status-badge ${log.success ? "connected" : "disconnected"}`}>
                                  <span className="status-dot"></span>
                                  {log.success ? "Success" : "Failed"}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Sidebar - Indexing & Info */}
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {/* Reindexing */}
            <div className="card">
              <div className="card-header">
                <span className="card-title">Schema Indexing</span>
              </div>
              <div className="card-body">
                <p style={{ fontSize: "12px", color: "var(--text-secondary)", marginBottom: "12px" }}>
                  Rebuild the AI's knowledge of your database schemas for better query generation.
                </p>
                {dataSources.length === 0 ? (
                  <p style={{ fontSize: "12px", color: "var(--text-tertiary)" }}>
                    No data sources found.
                  </p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    {dataSources.map((ds) => (
                      <div
                        key={ds.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: "8px 10px",
                          background: "var(--bg-tertiary)",
                          borderRadius: "6px",
                        }}
                      >
                        <div>
                          <div style={{ fontSize: "13px", fontWeight: "500" }}>{ds.name}</div>
                          <div style={{ fontSize: "11px", color: "var(--text-tertiary)" }}>{ds.engine}</div>
                        </div>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => reindexSchema(ds.id)}
                          disabled={reindexingSchema === ds.id}
                        >
                          {reindexingSchema === ds.id ? "..." : "Reindex"}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <span className="card-title">Dashboard Indexing</span>
              </div>
              <div className="card-body">
                <p style={{ fontSize: "12px", color: "var(--text-secondary)", marginBottom: "12px" }}>
                  Index dashboard titles and widget descriptions for AI search.
                </p>
                <button
                  className="btn btn-secondary"
                  style={{ width: "100%" }}
                  onClick={reindexDashboards}
                  disabled={reindexingDashboards}
                >
                  {reindexingDashboards ? "Indexing..." : "Reindex All Dashboards"}
                </button>
              </div>
            </div>

            {/* Info */}
            <div className="card">
              <div className="card-header">
                <span className="card-title">About AI Features</span>
              </div>
              <div className="card-body" style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
                <div style={{ marginBottom: "12px" }}>
                  <strong style={{ color: "var(--text-primary)" }}>Chat with Data</strong>
                  <p style={{ margin: "4px 0 0 0" }}>
                    Ask questions about your data in natural language.
                  </p>
                </div>
                <div style={{ marginBottom: "12px" }}>
                  <strong style={{ color: "var(--text-primary)" }}>Build Charts</strong>
                  <p style={{ margin: "4px 0 0 0" }}>
                    Describe what you want to visualize and AI creates the chart.
                  </p>
                </div>
                <div style={{ marginBottom: "12px" }}>
                  <strong style={{ color: "var(--text-primary)" }}>Text to SQL</strong>
                  <p style={{ margin: "4px 0 0 0" }}>
                    Convert plain English questions into SQL queries.
                  </p>
                </div>
                <div>
                  <strong style={{ color: "var(--text-primary)" }}>Explain Charts</strong>
                  <p style={{ margin: "4px 0 0 0" }}>
                    Get AI-powered insights and explanations for any widget.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}

