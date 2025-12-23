"use client";

import { useState, useEffect } from "react";
import Layout from "../../../components/Layout";

const API_BASE = "http://127.0.0.1:8000";

export default function ApiKeysManagement() {
  const [apiKeys, setApiKeys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Create key modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newKeyName, setNewKeyName] = useState("");
  const [newKeyExpiry, setNewKeyExpiry] = useState("");
  const [newKeyPermissions, setNewKeyPermissions] = useState({
    dataSourceIds: [],
    canQuery: true,
    canViewSchema: true,
    dashboardIds: [],
  });
  
  // Key created modal (shows key once)
  const [createdKey, setCreatedKey] = useState(null);
  const [keyCopied, setKeyCopied] = useState(false);
  
  // Data sources and dashboards for permission selection
  const [dataSources, setDataSources] = useState([]);
  const [dashboards, setDashboards] = useState([]);

  useEffect(() => {
    loadApiKeys();
    loadDataSources();
    loadDashboards();
  }, []);

  async function loadApiKeys() {
    setLoading(true);
    try {
      const resp = await fetch(`${API_BASE}/api/api-keys`, {
        credentials: "include",
      });
      if (resp.status === 401) {
        setError("UNAUTHORIZED");
        return;
      }
      if (resp.status === 404) {
        setError("NOT_IMPLEMENTED");
        return;
      }
      if (!resp.ok) throw new Error("Failed to load API keys");
      const data = await resp.json();
      setApiKeys(data.apiKeys || []);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadDataSources() {
    try {
      // Try the new endpoint first, fallback to project-scoped endpoint
      let resp = await fetch(`${API_BASE}/api/data-sources`, {
        credentials: "include",
      });
      if (!resp.ok) {
        resp = await fetch(`${API_BASE}/api/projects/1/data-sources`, {
          credentials: "include",
        });
      }
      if (resp.ok) {
        const data = await resp.json();
        setDataSources(data.data_sources || data || []);
      }
    } catch (err) {
      console.error("Failed to load data sources:", err);
    }
  }

  async function loadDashboards() {
    try {
      const resp = await fetch(`${API_BASE}/api/projects/1/dashboards`, {
        credentials: "include",
      });
      if (resp.ok) {
        const data = await resp.json();
        setDashboards(data.dashboards || data || []);
      }
    } catch (err) {
      console.error("Failed to load dashboards:", err);
    }
  }

  async function createApiKey() {
    if (!newKeyName.trim()) return;
    try {
      const resp = await fetch(`${API_BASE}/api/api-keys`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: newKeyName,
          expiresAt: newKeyExpiry || null,
          permissions: newKeyPermissions,
        }),
      });
      if (!resp.ok) throw new Error("Failed to create API key");
      const data = await resp.json();
      setCreatedKey(data);
      setShowCreateModal(false);
      setNewKeyName("");
      setNewKeyExpiry("");
      setNewKeyPermissions({
        dataSourceIds: [],
        canQuery: true,
        canViewSchema: true,
        dashboardIds: [],
      });
      loadApiKeys();
    } catch (err) {
      alert("Error: " + err.message);
    }
  }

  async function deleteApiKey(keyId) {
    if (!confirm("Are you sure you want to delete this API key? This action cannot be undone.")) return;
    try {
      const resp = await fetch(`${API_BASE}/api/api-keys/${keyId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!resp.ok) throw new Error("Failed to delete API key");
      loadApiKeys();
    } catch (err) {
      alert("Error: " + err.message);
    }
  }

  function copyToClipboard(text) {
    navigator.clipboard.writeText(text);
    setKeyCopied(true);
    setTimeout(() => setKeyCopied(false), 2000);
  }

  function formatDate(dateStr) {
    if (!dateStr) return "-";
    return new Date(dateStr).toLocaleDateString();
  }

  function isExpired(dateStr) {
    if (!dateStr) return false;
    return new Date(dateStr) < new Date();
  }

  return (
    <Layout>
      <div className="page-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "24px" }}>
        <div>
          <h1 className="page-title">API Keys</h1>
          <p className="page-subtitle">Manage API keys for programmatic access</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Create API Key
        </button>
      </div>

      {loading ? (
        <div className="empty-state"><p>Loading API keys...</p></div>
      ) : error === "UNAUTHORIZED" ? (
        <div className="card" style={{ padding: "40px", textAlign: "center" }}>
          <div style={{ width: "64px", height: "64px", margin: "0 auto 16px", background: "rgba(245, 158, 11, 0.1)", borderRadius: "12px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-amber)" strokeWidth="2" width="32" height="32">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0110 0v4" />
            </svg>
          </div>
          <h3 style={{ fontSize: "18px", fontWeight: "600", marginBottom: "8px" }}>Authentication Required</h3>
          <p style={{ color: "var(--text-secondary)", marginBottom: "16px" }}>
            The API Keys endpoint requires authentication. Please ensure you're logged in and your session is valid.
          </p>
          <p style={{ fontSize: "12px", color: "var(--text-tertiary)" }}>
            Backend endpoint: <code style={{ background: "var(--bg-tertiary)", padding: "2px 6px", borderRadius: "4px" }}>GET /api/api-keys</code>
          </p>
        </div>
      ) : error === "NOT_IMPLEMENTED" ? (
        <div className="card" style={{ padding: "40px", textAlign: "center" }}>
          <div style={{ width: "64px", height: "64px", margin: "0 auto 16px", background: "rgba(59, 130, 246, 0.1)", borderRadius: "12px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-blue)" strokeWidth="2" width="32" height="32">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 16v-4M12 8h.01" />
            </svg>
          </div>
          <h3 style={{ fontSize: "18px", fontWeight: "600", marginBottom: "8px" }}>API Keys Endpoint Not Available</h3>
          <p style={{ color: "var(--text-secondary)", marginBottom: "16px" }}>
            The backend API Keys endpoint is not yet implemented or not found.
          </p>
          <p style={{ fontSize: "12px", color: "var(--text-tertiary)" }}>
            Required endpoint: <code style={{ background: "var(--bg-tertiary)", padding: "2px 6px", borderRadius: "4px" }}>GET /api/api-keys</code>
          </p>
        </div>
      ) : error ? (
        <div className="empty-state"><p style={{ color: "var(--accent-red)" }}>{error}</p></div>
      ) : (
        <div className="card">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Key Prefix</th>
                <th>Permissions</th>
                <th>Created</th>
                <th>Expires</th>
                <th>Last Used</th>
                <th style={{ width: "80px" }}></th>
              </tr>
            </thead>
            <tbody>
              {apiKeys.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: "center", padding: "40px", color: "var(--text-tertiary)" }}>
                    No API keys yet. Create one to enable programmatic access.
                  </td>
                </tr>
              ) : (
                apiKeys.map((key) => (
                  <tr key={key.id} style={{ opacity: !key.isActive || isExpired(key.expiresAt) ? 0.5 : 1 }}>
                    <td className="name-cell">
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <div style={{ width: "32px", height: "32px", borderRadius: "6px", background: "var(--accent-amber)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                          <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" width="16" height="16">
                            <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 11-7.778 7.778 5.5 5.5 0 017.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
                          </svg>
                        </div>
                        <div>
                          <div style={{ fontWeight: "500" }}>{key.name}</div>
                          {!key.isActive && <span style={{ fontSize: "10px", color: "var(--accent-red)" }}>Inactive</span>}
                          {isExpired(key.expiresAt) && <span style={{ fontSize: "10px", color: "var(--accent-red)" }}>Expired</span>}
                        </div>
                      </div>
                    </td>
                    <td>
                      <code style={{ fontSize: "12px", padding: "2px 6px", background: "var(--bg-tertiary)", borderRadius: "4px" }}>
                        {key.keyPrefix}...
                      </code>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                        {key.permissions?.canQuery && <span className="widget-tag">Query</span>}
                        {key.permissions?.canViewSchema && <span className="widget-tag">Schema</span>}
                        {key.permissions?.dataSourceIds?.length > 0 && (
                          <span className="widget-tag">{key.permissions.dataSourceIds.length} DS</span>
                        )}
                        {key.permissions?.dashboardIds?.length > 0 && (
                          <span className="widget-tag">{key.permissions.dashboardIds.length} Dashboards</span>
                        )}
                      </div>
                    </td>
                    <td style={{ fontSize: "12px", color: "var(--text-tertiary)" }}>
                      {formatDate(key.createdAt)}
                    </td>
                    <td style={{ fontSize: "12px", color: isExpired(key.expiresAt) ? "var(--accent-red)" : "var(--text-tertiary)" }}>
                      {key.expiresAt ? formatDate(key.expiresAt) : "Never"}
                    </td>
                    <td style={{ fontSize: "12px", color: "var(--text-tertiary)" }}>
                      {key.lastUsedAt ? formatDate(key.lastUsedAt) : "Never"}
                    </td>
                    <td>
                      <button className="widget-action-btn danger" onClick={() => deleteApiKey(key.id)} title="Delete API key">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                          <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Create API Key Modal */}
      {showCreateModal && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }} onClick={() => setShowCreateModal(false)}>
          <div className="card" style={{ width: "500px", maxHeight: "80vh", overflow: "auto" }} onClick={(e) => e.stopPropagation()}>
            <div className="card-header"><span className="card-title">Create API Key</span></div>
            <div className="card-body">
              <div className="form-group">
                <label className="form-label">Key Name</label>
                <input type="text" className="form-input" value={newKeyName} onChange={(e) => setNewKeyName(e.target.value)} placeholder="e.g., CI/CD Pipeline" autoFocus />
              </div>
              
              <div className="form-group">
                <label className="form-label">Expiration Date (optional)</label>
                <input type="date" className="form-input" value={newKeyExpiry} onChange={(e) => setNewKeyExpiry(e.target.value)} min={new Date().toISOString().split("T")[0]} />
                <p style={{ fontSize: "11px", color: "var(--text-tertiary)", marginTop: "4px" }}>Leave empty for no expiration</p>
              </div>

              <div className="form-group">
                <label className="form-label">General Permissions</label>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                    <input type="checkbox" checked={newKeyPermissions.canQuery} onChange={(e) => setNewKeyPermissions({ ...newKeyPermissions, canQuery: e.target.checked })} />
                    <span>Can Execute Queries</span>
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                    <input type="checkbox" checked={newKeyPermissions.canViewSchema} onChange={(e) => setNewKeyPermissions({ ...newKeyPermissions, canViewSchema: e.target.checked })} />
                    <span>Can View Schema</span>
                  </label>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Data Sources Access</label>
                <div style={{ maxHeight: "150px", overflowY: "auto", border: "1px solid var(--border-default)", borderRadius: "6px", padding: "8px" }}>
                  {dataSources.length === 0 ? (
                    <p style={{ color: "var(--text-tertiary)", fontSize: "12px" }}>No data sources available</p>
                  ) : (
                    dataSources.map((ds) => (
                      <label key={ds.id} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px", cursor: "pointer", borderRadius: "4px" }}>
                        <input type="checkbox" checked={newKeyPermissions.dataSourceIds.includes(ds.id)} onChange={(e) => {
                          if (e.target.checked) {
                            setNewKeyPermissions({ ...newKeyPermissions, dataSourceIds: [...newKeyPermissions.dataSourceIds, ds.id] });
                          } else {
                            setNewKeyPermissions({ ...newKeyPermissions, dataSourceIds: newKeyPermissions.dataSourceIds.filter((id) => id !== ds.id) });
                          }
                        }} />
                        <span style={{ fontSize: "13px" }}>{ds.name}</span>
                        <span style={{ fontSize: "11px", color: "var(--text-tertiary)" }}>({ds.type})</span>
                      </label>
                    ))
                  )}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Dashboard Access</label>
                <div style={{ maxHeight: "150px", overflowY: "auto", border: "1px solid var(--border-default)", borderRadius: "6px", padding: "8px" }}>
                  {dashboards.length === 0 ? (
                    <p style={{ color: "var(--text-tertiary)", fontSize: "12px" }}>No dashboards available</p>
                  ) : (
                    dashboards.map((db) => (
                      <label key={db.id} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px", cursor: "pointer", borderRadius: "4px" }}>
                        <input type="checkbox" checked={newKeyPermissions.dashboardIds.includes(db.id)} onChange={(e) => {
                          if (e.target.checked) {
                            setNewKeyPermissions({ ...newKeyPermissions, dashboardIds: [...newKeyPermissions.dashboardIds, db.id] });
                          } else {
                            setNewKeyPermissions({ ...newKeyPermissions, dashboardIds: newKeyPermissions.dashboardIds.filter((id) => id !== db.id) });
                          }
                        }} />
                        <span style={{ fontSize: "13px" }}>{db.name}</span>
                      </label>
                    ))
                  )}
                </div>
              </div>
            </div>
            <div className="card-footer" style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button className="btn btn-secondary" onClick={() => setShowCreateModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={createApiKey}>Create Key</button>
            </div>
          </div>
        </div>
      )}

      {/* Key Created Modal (shows key once) */}
      {createdKey && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div className="card" style={{ width: "500px" }}>
            <div className="card-header">
              <span className="card-title">API Key Created</span>
            </div>
            <div className="card-body">
              <div style={{ background: "rgba(16, 185, 129, 0.1)", border: "1px solid rgba(16, 185, 129, 0.2)", borderRadius: "8px", padding: "16px", marginBottom: "16px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-green)" strokeWidth="2" width="20" height="20">
                    <path d="M22 11.08V12a10 10 0 11-5.93-9.14" />
                    <path d="M22 4L12 14.01l-3-3" />
                  </svg>
                  <span style={{ fontWeight: "600", color: "var(--accent-green)" }}>Success!</span>
                </div>
                <p style={{ fontSize: "13px", color: "var(--text-secondary)", marginBottom: "12px" }}>
                  Your API key has been created. Copy it now - you won't be able to see it again!
                </p>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <code style={{ flex: 1, padding: "10px 12px", background: "var(--bg-primary)", borderRadius: "6px", fontSize: "12px", fontFamily: "var(--font-mono)", wordBreak: "break-all" }}>
                    {createdKey.key}
                  </code>
                  <button className="btn btn-secondary" onClick={() => copyToClipboard(createdKey.key)} style={{ flexShrink: 0 }}>
                    {keyCopied ? (
                      <>
                        <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-green)" strokeWidth="2" width="14" height="14">
                          <path d="M20 6L9 17l-5-5" />
                        </svg>
                        Copied!
                      </>
                    ) : (
                      <>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                          <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                          <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
                        </svg>
                        Copy
                      </>
                    )}
                  </button>
                </div>
              </div>
              <p style={{ fontSize: "12px", color: "var(--text-tertiary)" }}>
                Store this key securely. Use it in your API requests with the header:
                <br />
                <code style={{ fontSize: "11px", background: "var(--bg-tertiary)", padding: "2px 6px", borderRadius: "4px" }}>
                  Authorization: Bearer {createdKey.keyPrefix}...
                </code>
              </p>
            </div>
            <div className="card-footer" style={{ display: "flex", justifyContent: "flex-end" }}>
              <button className="btn btn-primary" onClick={() => { setCreatedKey(null); setKeyCopied(false); }}>Done</button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}

