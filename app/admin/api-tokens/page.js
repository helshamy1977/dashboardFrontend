"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Layout, { Icons } from "../../../components/Layout";
import { useAuth } from "../../../contexts/AuthContext";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export default function APITokensPage() {
  const { user: currentUser, loading: authLoading, isAdmin: checkIsAdmin, authFetch, tenant } = useAuth();
  const router = useRouter();
  
  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Create token modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    expires_in_days: 90,
    never_expires: false,
    permissions: {
      dashboards: [],
      scopes: ["read"],
    },
  });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState(null);
  
  // New token display
  const [newToken, setNewToken] = useState(null);
  const [copied, setCopied] = useState(false);
  
  // Revoke confirmation
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [revokingToken, setRevokingToken] = useState(null);
  const [revoking, setRevoking] = useState(false);
  
  const [dashboards, setDashboards] = useState([]);

  const isAdmin = checkIsAdmin();

  useEffect(() => {
    if (!authLoading && authFetch) {
      loadTokens();
      loadDashboards();
    }
  }, [authLoading, authFetch]);

  async function loadTokens() {
    if (!authFetch) return;
    
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch(`${API_BASE}/api/admin/api-tokens`);
      
      if (res.status === 401) {
        setError("Unauthorized - Please login as admin");
        return;
      }
      
      if (!res.ok) {
        const text = await res.text();
        setError(`Failed to load API tokens: ${text || res.status}`);
        return;
      }
      
      const data = await res.json();
      setTokens(data.tokens || data || []);
    } catch (err) {
      setError(`Network error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  async function loadDashboards() {
    if (!authFetch) return;
    
    try {
      const res = await authFetch(`${API_BASE}/api/dashboards-list`);
      if (res.ok) {
        const data = await res.json();
        setDashboards(data || []);
      }
    } catch (err) {
      console.error("Error loading dashboards:", err);
    }
  }

  function openCreateModal() {
    setFormData({
      name: "",
      expires_in_days: 90,
      never_expires: false,
      permissions: {
        dashboards: [],
        scopes: ["read"],
      },
    });
    setCreateError(null);
    setNewToken(null);
    setCreateModalOpen(true);
  }

  function closeModal() {
    setCreateModalOpen(false);
    setNewToken(null);
    setCopied(false);
    setCreateError(null);
  }

  async function createToken(e) {
    e.preventDefault();
    setCreating(true);
    setCreateError(null);

    try {
      const payload = {
        name: formData.name,
        expires_in_days: formData.never_expires ? null : formData.expires_in_days,
        permissions: formData.permissions,
      };

      const res = await authFetch(`${API_BASE}/api/admin/api-tokens`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || `Error ${res.status}`);
      }

      const data = await res.json();
      setNewToken(data.token);
      loadTokens();
    } catch (err) {
      setCreateError(err.message);
    } finally {
      setCreating(false);
    }
  }

  async function revokeToken() {
    if (!revokingToken) return;
    setRevoking(true);

    try {
      const res = await authFetch(`${API_BASE}/api/admin/api-tokens/${revokingToken.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        throw new Error("Failed to revoke token");
      }

      setRevokeOpen(false);
      setRevokingToken(null);
      loadTokens();
    } catch (err) {
      alert("Error revoking token: " + err.message);
    } finally {
      setRevoking(false);
    }
  }

  function copyToken() {
    if (newToken) {
      navigator.clipboard.writeText(newToken);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  function formatDate(dateStr) {
    if (!dateStr) return "Never";
    return new Date(dateStr).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }

  function isExpired(token) {
    if (!token.expires_at) return false;
    return new Date(token.expires_at) < new Date();
  }

  if (authLoading) {
    return (
      <Layout activeSection="admin-api-tokens">
        <div className="empty-state">
          <p>Loading...</p>
        </div>
      </Layout>
    );
  }

  if (!isAdmin) {
    return (
      <Layout activeSection="admin-api-tokens">
        <div className="page-header">
          <h1 className="page-title">Access Denied</h1>
          <p className="page-subtitle">You need Admin privileges to access this page.</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout activeSection="admin-api-tokens">
      <div className="page-header">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "16px" }}>
          <div>
            <h1 className="page-title">API Tokens</h1>
            <p className="page-subtitle">Manage API tokens for embedded dashboards and external integrations</p>
          </div>
          <button className="btn btn-primary" onClick={openCreateModal}>
            {Icons.plus}
            Create Token
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid-3" style={{ marginBottom: "24px" }}>
        <div className="card" style={{ padding: "20px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div style={{ width: "48px", height: "48px", borderRadius: "var(--radius-lg)", background: "rgba(59, 130, 246, 0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-blue)" strokeWidth="2" width="24" height="24">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </div>
            <div>
              <div style={{ fontSize: "24px", fontWeight: "700", color: "var(--text-primary)" }}>{tokens.length}</div>
              <div style={{ fontSize: "13px", color: "var(--text-secondary)" }}>Total Tokens</div>
            </div>
          </div>
        </div>
        <div className="card" style={{ padding: "20px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div style={{ width: "48px", height: "48px", borderRadius: "var(--radius-lg)", background: "rgba(34, 197, 94, 0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-green)" strokeWidth="2" width="24" height="24">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22,4 12,14.01 9,11.01" />
              </svg>
            </div>
            <div>
              <div style={{ fontSize: "24px", fontWeight: "700", color: "var(--text-primary)" }}>
                {tokens.filter(t => t.is_active && !isExpired(t)).length}
              </div>
              <div style={{ fontSize: "13px", color: "var(--text-secondary)" }}>Active Tokens</div>
            </div>
          </div>
        </div>
        <div className="card" style={{ padding: "20px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div style={{ width: "48px", height: "48px", borderRadius: "var(--radius-lg)", background: "rgba(239, 68, 68, 0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-red)" strokeWidth="2" width="24" height="24">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            </div>
            <div>
              <div style={{ fontSize: "24px", fontWeight: "700", color: "var(--text-primary)" }}>
                {tokens.filter(t => isExpired(t) || !t.is_active).length}
              </div>
              <div style={{ fontSize: "13px", color: "var(--text-secondary)" }}>Expired/Revoked</div>
            </div>
          </div>
        </div>
      </div>

      {loading && (
        <div className="empty-state">
          <p>Loading tokens...</p>
        </div>
      )}

      {error && (
        <div style={{ padding: "16px", background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.2)", borderRadius: "var(--radius-lg)", color: "var(--accent-red)", marginBottom: "20px" }}>
          <strong>Error:</strong> {error}
        </div>
      )}

      {!loading && !error && tokens.length === 0 && (
        <div className="card">
          <div className="empty-state" style={{ padding: "60px 20px" }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="48" height="48" style={{ margin: "0 auto 16px", opacity: 0.3 }}>
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <h3 style={{ fontSize: "16px", fontWeight: "600", marginBottom: "8px", color: "var(--text-primary)" }}>No API Tokens Yet</h3>
            <p style={{ color: "var(--text-secondary)", marginBottom: "20px" }}>Create API tokens to enable embedded dashboards and external integrations</p>
            <button className="btn btn-primary" onClick={openCreateModal}>
              Create Your First Token
            </button>
          </div>
        </div>
      )}

      {!loading && !error && tokens.length > 0 && (
        <div className="card">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Scopes</th>
                <th>Created</th>
                <th>Expires</th>
                <th>Last Used</th>
                <th>Status</th>
                <th style={{ width: "100px" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {tokens.map((token) => {
                const expired = isExpired(token);
                const active = token.is_active && !expired;
                
                return (
                  <tr key={token.id}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <div style={{ fontWeight: "500" }}>{token.name}</div>
                        {token.permissions?.dashboards?.length > 0 && (
                          <span style={{ fontSize: "11px", padding: "2px 6px", background: "var(--bg-tertiary)", borderRadius: "4px", color: "var(--text-tertiary)" }}>
                            {token.permissions.dashboards.length} dashboard{token.permissions.dashboards.length !== 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                        {token.permissions?.scopes?.map((scope) => (
                          <span key={scope} className="status-badge status-info">
                            {scope}
                          </span>
                        ))}
                        {(!token.permissions?.scopes || token.permissions.scopes.length === 0) && (
                          <span className="status-badge status-default">No scopes</span>
                        )}
                      </div>
                    </td>
                    <td style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
                      {formatDate(token.created_at)}
                    </td>
                    <td style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
                      {formatDate(token.expires_at)}
                    </td>
                    <td style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
                      {formatDate(token.last_used_at)}
                    </td>
                    <td>
                      {active ? (
                        <span className="status-badge status-success">Active</span>
                      ) : expired ? (
                        <span className="status-badge status-error">Expired</span>
                      ) : (
                        <span className="status-badge status-default">Revoked</span>
                      )}
                    </td>
                    <td>
                      <div className="action-group">
                        {active && (
                          <button 
                            className="btn btn-ghost btn-sm"
                            onClick={() => { setRevokingToken(token); setRevokeOpen(true); }}
                            title="Revoke token"
                          >
                            {Icons.trash}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Token Modal */}
      {createModalOpen && !newToken && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content" style={{ maxWidth: "600px" }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: "18px", fontWeight: "600", marginBottom: "8px" }}>
              Create API Token
            </h2>
            <p style={{ fontSize: "13px", color: "var(--text-secondary)", marginBottom: "20px" }}>
              Generate a secure API token for embedding dashboards or accessing the API programmatically.
            </p>

            <form onSubmit={createToken}>
              <div className="form-group">
                <label className="form-label">Token Name *</label>
                <input
                  type="text"
                  className="form-input"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Production Dashboard Embed"
                  required
                />
                <small style={{ color: "var(--text-tertiary)", fontSize: "12px" }}>
                  A descriptive name to help you identify this token
                </small>
              </div>

              <div className="form-group">
                <label className="form-label">Expiration</label>
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={formData.never_expires}
                      onChange={(e) => setFormData({ ...formData, never_expires: e.target.checked })}
                      style={{ width: "16px", height: "16px" }}
                    />
                    <span>Never expires (not recommended for production)</span>
                  </label>
                  
                  {!formData.never_expires && (
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                      <label style={{ fontSize: "14px", color: "var(--text-secondary)" }}>Expires in:</label>
                      <select 
                        className="form-select" 
                        value={formData.expires_in_days}
                        onChange={(e) => setFormData({ ...formData, expires_in_days: parseInt(e.target.value) })}
                        style={{ flex: "1" }}
                      >
                        <option value={7}>7 days</option>
                        <option value={30}>30 days</option>
                        <option value={90}>90 days (recommended)</option>
                        <option value={180}>180 days</option>
                        <option value={365}>1 year</option>
                      </select>
                    </div>
                  )}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Scopes</label>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "12px", background: "var(--bg-tertiary)", borderRadius: "var(--radius-md)" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={formData.permissions.scopes.includes("read")}
                      onChange={(e) => {
                        const scopes = e.target.checked 
                          ? [...formData.permissions.scopes, "read"]
                          : formData.permissions.scopes.filter(s => s !== "read");
                        setFormData({ ...formData, permissions: { ...formData.permissions, scopes } });
                      }}
                      style={{ width: "16px", height: "16px" }}
                    />
                    <span><strong>Read</strong> - View dashboards and data</span>
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={formData.permissions.scopes.includes("write")}
                      onChange={(e) => {
                        const scopes = e.target.checked 
                          ? [...formData.permissions.scopes, "write"]
                          : formData.permissions.scopes.filter(s => s !== "write");
                        setFormData({ ...formData, permissions: { ...formData.permissions, scopes } });
                      }}
                      style={{ width: "16px", height: "16px" }}
                    />
                    <span><strong>Write</strong> - Update dashboards and widgets (use with caution)</span>
                  </label>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Dashboard Access (Optional)</label>
                <div style={{ 
                  maxHeight: "200px", 
                  overflowY: "auto", 
                  padding: "12px", 
                  background: "var(--bg-tertiary)", 
                  borderRadius: "var(--radius-md)", 
                  display: "flex", 
                  flexDirection: "column", 
                  gap: "8px" 
                }}>
                  {dashboards.length === 0 && (
                    <div style={{ color: "var(--text-tertiary)", fontSize: "13px", padding: "8px" }}>
                      No dashboards available. Create dashboards first.
                    </div>
                  )}
                  {dashboards.map((dashboard) => (
                    <label key={dashboard.id} style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={formData.permissions.dashboards.includes(dashboard.id)}
                        onChange={(e) => {
                          const dashboards = e.target.checked 
                            ? [...formData.permissions.dashboards, dashboard.id]
                            : formData.permissions.dashboards.filter(d => d !== dashboard.id);
                          setFormData({ ...formData, permissions: { ...formData.permissions, dashboards } });
                        }}
                        style={{ width: "16px", height: "16px" }}
                      />
                      <span style={{ fontWeight: "500" }}>{dashboard.name}</span>
                    </label>
                  ))}
                </div>
                <small style={{ color: "var(--text-tertiary)", fontSize: "12px", marginTop: "4px", display: "block" }}>
                  Leave empty to allow access to all dashboards
                </small>
              </div>

              {createError && (
                <div style={{ marginTop: "16px", padding: "12px", background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.2)", borderRadius: "var(--radius-md)", color: "var(--accent-red)", fontSize: "13px" }}>
                  {createError}
                </div>
              )}

              <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end", marginTop: "24px" }}>
                <button type="button" className="btn btn-secondary" onClick={closeModal} disabled={creating}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={creating}>
                  {creating ? "Creating..." : "Create Token"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Token Display Modal */}
      {createModalOpen && newToken && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content" style={{ maxWidth: "600px" }} onClick={(e) => e.stopPropagation()}>
            <div style={{ textAlign: "center", marginBottom: "24px" }}>
              <div style={{ 
                width: "64px", 
                height: "64px", 
                borderRadius: "50%", 
                background: "rgba(34, 197, 94, 0.1)", 
                display: "flex", 
                alignItems: "center", 
                justifyContent: "center",
                margin: "0 auto 16px",
              }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-green)" strokeWidth="2" width="32" height="32">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22,4 12,14.01 9,11.01" />
                </svg>
              </div>
              <h2 style={{ fontSize: "20px", fontWeight: "700", marginBottom: "8px", color: "var(--text-primary)" }}>
                Token Created Successfully!
              </h2>
              <p style={{ color: "var(--text-secondary)", fontSize: "14px" }}>
                Copy this token now. For security reasons, it won't be shown again.
              </p>
            </div>

            <div style={{ 
              padding: "16px", 
              background: "var(--bg-tertiary)", 
              borderRadius: "var(--radius-md)", 
              border: "2px dashed var(--border-default)",
              marginBottom: "20px",
            }}>
              <div style={{ 
                fontFamily: "var(--font-mono)", 
                fontSize: "13px", 
                color: "var(--text-primary)", 
                wordBreak: "break-all",
                marginBottom: "12px",
                padding: "12px",
                background: "var(--bg-primary)",
                borderRadius: "var(--radius-md)",
              }}>
                {newToken}
              </div>
              
              <button 
                className="btn btn-primary" 
                style={{ width: "100%", justifyContent: "center" }}
                onClick={copyToken}
              >
                {copied ? (
                  <>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" width="16" height="16">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    Copied!
                  </>
                ) : (
                  <>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                    Copy Token
                  </>
                )}
              </button>
            </div>

            <div style={{ 
              padding: "16px", 
              background: "rgba(251, 191, 36, 0.1)", 
              borderRadius: "var(--radius-md)", 
              border: "1px solid rgba(251, 191, 36, 0.2)",
              marginBottom: "20px",
            }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: "12px" }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-amber)" strokeWidth="2" width="20" height="20" style={{ flexShrink: 0, marginTop: "2px" }}>
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
                <div style={{ fontSize: "13px", color: "var(--text-primary)" }}>
                  <strong>Security Notice:</strong> Store this token securely. Anyone with this token can access your dashboards as configured. Never commit it to version control or share it publicly.
                </div>
              </div>
            </div>

            <div style={{ 
              padding: "16px", 
              background: "var(--bg-tertiary)", 
              borderRadius: "var(--radius-md)",
              marginBottom: "20px",
            }}>
              <div style={{ fontSize: "13px", fontWeight: "600", color: "var(--text-primary)", marginBottom: "12px" }}>
                Usage Example:
              </div>
              <div style={{ 
                fontFamily: "var(--font-mono)", 
                fontSize: "12px", 
                color: "var(--text-secondary)", 
                background: "var(--bg-primary)",
                padding: "12px",
                borderRadius: "var(--radius-md)",
                overflowX: "auto",
              }}>
                <div>curl {process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"}/api/embed/dashboards/1 \</div>
                <div>  -H "Authorization: Bearer {newToken.substring(0, 20)}..."</div>
              </div>
            </div>

            <button 
              className="btn btn-secondary" 
              style={{ width: "100%", justifyContent: "center" }}
              onClick={closeModal}
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Revoke Confirmation Modal */}
      {revokeOpen && (
        <div className="modal-overlay" onClick={() => setRevokeOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: "18px", marginBottom: "12px", color: "var(--accent-red)" }}>Revoke Token?</h2>
            <p style={{ marginBottom: "16px", color: "var(--text-secondary)" }}>
              Are you sure you want to revoke <strong>{revokingToken?.name}</strong>?
              This action cannot be undone and will immediately invalidate all API requests using this token.
            </p>
            <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
              <button className="btn btn-secondary" onClick={() => setRevokeOpen(false)} disabled={revoking}>
                Cancel
              </button>
              <button className="btn btn-danger" onClick={revokeToken} disabled={revoking}>
                {revoking ? "Revoking..." : "Revoke Token"}
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}

