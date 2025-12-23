"use client";

import { useState, useEffect } from "react";
import Layout from "../../../components/Layout";

const API_BASE = "http://127.0.0.1:8000";

const ACTION_COLORS = {
  QUERY_EXECUTED: "var(--accent-blue)",
  QUERY_DENIED: "var(--accent-red)",
  DASHBOARD_VIEWED: "var(--accent-green)",
  DASHBOARD_CREATED: "var(--accent-purple)",
  DASHBOARD_UPDATED: "var(--accent-amber)",
  DASHBOARD_DELETED: "var(--accent-red)",
  WIDGET_CREATED: "var(--accent-purple)",
  WIDGET_UPDATED: "var(--accent-amber)",
  WIDGET_DELETED: "var(--accent-red)",
  PERMISSION_CHANGED: "var(--accent-amber)",
  USER_LOGIN: "var(--accent-green)",
  USER_LOGOUT: "var(--text-tertiary)",
  SHARE_LINK_CREATED: "var(--accent-purple)",
  SHARE_LINK_ACCESSED: "var(--accent-blue)",
  API_KEY_CREATED: "var(--accent-purple)",
  API_KEY_USED: "var(--accent-blue)",
};

const ACTION_ICONS = {
  QUERY_EXECUTED: "M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z M14 2v6h6 M16 13H8 M16 17H8 M10 9H8",
  QUERY_DENIED: "M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636",
  DASHBOARD_VIEWED: "M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z M12 9a3 3 0 100 6 3 3 0 000-6z",
  DASHBOARD_CREATED: "M12 5v14M5 12h14",
  DASHBOARD_UPDATED: "M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7 M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z",
  DASHBOARD_DELETED: "M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2",
  PERMISSION_CHANGED: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z",
  USER_LOGIN: "M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4 M10 17l5-5-5-5 M15 12H3",
  USER_LOGOUT: "M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4 M16 17l5-5-5-5 M21 12H9",
  SHARE_LINK_CREATED: "M4 12v8a2 2 0 002 2h12a2 2 0 002-2v-8 M16 6l-4-4-4 4 M12 2v13",
  API_KEY_CREATED: "M21 2l-2 2m-7.61 7.61a5.5 5.5 0 11-7.778 7.778 5.5 5.5 0 017.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4",
};

export default function AuditLog() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, limit: 50, total: 0, totalPages: 0 });
  
  // Filters
  const [filterAction, setFilterAction] = useState("");
  const [filterResourceType, setFilterResourceType] = useState("");
  const [filterUserId, setFilterUserId] = useState("");
  const [filterStartDate, setFilterStartDate] = useState("");
  const [filterEndDate, setFilterEndDate] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  // Expanded log details
  const [expandedLogId, setExpandedLogId] = useState(null);

  useEffect(() => {
    loadAuditLogs();
  }, [pagination.page]);

  async function loadAuditLogs() {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: pagination.page,
        limit: pagination.limit,
      });
      if (filterAction) params.append("action", filterAction);
      if (filterResourceType) params.append("resourceType", filterResourceType);
      if (filterUserId) params.append("userId", filterUserId);
      if (filterStartDate) params.append("startDate", filterStartDate);
      if (filterEndDate) params.append("endDate", filterEndDate);
      if (filterStatus) params.append("status", filterStatus);

      const resp = await fetch(`${API_BASE}/api/audit-logs?${params}`, {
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
      if (!resp.ok) throw new Error("Failed to load audit logs");
      const data = await resp.json();
      setLogs(data.logs || []);
      setPagination((prev) => ({
        ...prev,
        total: data.pagination?.total || 0,
        totalPages: data.pagination?.totalPages || 0,
      }));
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function applyFilters() {
    setPagination((prev) => ({ ...prev, page: 1 }));
    loadAuditLogs();
  }

  function clearFilters() {
    setFilterAction("");
    setFilterResourceType("");
    setFilterUserId("");
    setFilterStartDate("");
    setFilterEndDate("");
    setFilterStatus("");
    setPagination((prev) => ({ ...prev, page: 1 }));
    setTimeout(() => loadAuditLogs(), 10);
  }

  function formatTimestamp(ts) {
    if (!ts) return "-";
    const date = new Date(ts);
    const now = new Date();
    const diff = now - date;
    
    if (diff < 60000) return "Just now";
    if (diff < 3600000) return `${Math.floor(diff / 60000)} min ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)} hours ago`;
    if (diff < 604800000) return `${Math.floor(diff / 86400000)} days ago`;
    
    return date.toLocaleDateString() + " " + date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  function getActionIcon(action) {
    return ACTION_ICONS[action] || "M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z";
  }

  return (
    <Layout>
      <div className="page-header" style={{ marginBottom: "24px" }}>
        <h1 className="page-title">Audit Log</h1>
        <p className="page-subtitle">Security audit trail of all system activities</p>
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: "20px" }}>
        <div className="card-body">
          <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "flex-end" }}>
            <div className="form-group" style={{ marginBottom: 0, minWidth: "150px" }}>
              <label className="form-label">Action</label>
              <select className="form-select" value={filterAction} onChange={(e) => setFilterAction(e.target.value)}>
                <option value="">All Actions</option>
                <option value="QUERY_EXECUTED">Query Executed</option>
                <option value="QUERY_DENIED">Query Denied</option>
                <option value="DASHBOARD_VIEWED">Dashboard Viewed</option>
                <option value="DASHBOARD_CREATED">Dashboard Created</option>
                <option value="DASHBOARD_UPDATED">Dashboard Updated</option>
                <option value="DASHBOARD_DELETED">Dashboard Deleted</option>
                <option value="WIDGET_CREATED">Widget Created</option>
                <option value="WIDGET_UPDATED">Widget Updated</option>
                <option value="WIDGET_DELETED">Widget Deleted</option>
                <option value="PERMISSION_CHANGED">Permission Changed</option>
                <option value="USER_LOGIN">User Login</option>
                <option value="USER_LOGOUT">User Logout</option>
                <option value="SHARE_LINK_CREATED">Share Link Created</option>
                <option value="SHARE_LINK_ACCESSED">Share Link Accessed</option>
                <option value="API_KEY_CREATED">API Key Created</option>
                <option value="API_KEY_USED">API Key Used</option>
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0, minWidth: "130px" }}>
              <label className="form-label">Resource Type</label>
              <select className="form-select" value={filterResourceType} onChange={(e) => setFilterResourceType(e.target.value)}>
                <option value="">All Types</option>
                <option value="data_source">Data Source</option>
                <option value="dashboard">Dashboard</option>
                <option value="widget">Widget</option>
                <option value="user">User</option>
                <option value="share_link">Share Link</option>
                <option value="api_key">API Key</option>
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0, minWidth: "130px" }}>
              <label className="form-label">Status</label>
              <select className="form-select" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                <option value="">All</option>
                <option value="success">Success</option>
                <option value="denied">Denied</option>
                <option value="error">Error</option>
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0, minWidth: "140px" }}>
              <label className="form-label">From Date</label>
              <input type="date" className="form-input" value={filterStartDate} onChange={(e) => setFilterStartDate(e.target.value)} />
            </div>
            <div className="form-group" style={{ marginBottom: 0, minWidth: "140px" }}>
              <label className="form-label">To Date</label>
              <input type="date" className="form-input" value={filterEndDate} onChange={(e) => setFilterEndDate(e.target.value)} />
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <button className="btn btn-primary" onClick={applyFilters}>Apply</button>
              <button className="btn btn-secondary" onClick={clearFilters}>Clear</button>
            </div>
          </div>
        </div>
      </div>

      {/* Logs Table */}
      {loading ? (
        <div className="empty-state"><p>Loading audit logs...</p></div>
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
            The Audit Logs endpoint requires authentication. Please ensure you're logged in and your session is valid.
          </p>
          <p style={{ fontSize: "12px", color: "var(--text-tertiary)" }}>
            Backend endpoint: <code style={{ background: "var(--bg-tertiary)", padding: "2px 6px", borderRadius: "4px" }}>GET /api/audit-logs</code>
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
          <h3 style={{ fontSize: "18px", fontWeight: "600", marginBottom: "8px" }}>Audit Logs Endpoint Not Available</h3>
          <p style={{ color: "var(--text-secondary)", marginBottom: "16px" }}>
            The backend Audit Logs endpoint is not yet implemented or not found.
          </p>
          <p style={{ fontSize: "12px", color: "var(--text-tertiary)" }}>
            Required endpoint: <code style={{ background: "var(--bg-tertiary)", padding: "2px 6px", borderRadius: "4px" }}>GET /api/audit-logs</code>
          </p>
        </div>
      ) : error ? (
        <div className="empty-state"><p style={{ color: "var(--accent-red)" }}>{error}</p></div>
      ) : (
        <div className="card">
          <div style={{ overflowX: "auto" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: "180px" }}>Timestamp</th>
                  <th style={{ width: "180px" }}>Action</th>
                  <th>User</th>
                  <th>Resource</th>
                  <th style={{ width: "80px" }}>Status</th>
                  <th style={{ width: "100px" }}>IP Address</th>
                  <th style={{ width: "40px" }}></th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan="7" style={{ textAlign: "center", padding: "40px", color: "var(--text-tertiary)" }}>
                      No audit logs found matching your filters.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <>
                      <tr key={log.id} style={{ cursor: "pointer" }} onClick={() => setExpandedLogId(expandedLogId === log.id ? null : log.id)}>
                        <td style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
                          {formatTimestamp(log.createdAt)}
                        </td>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <div style={{ width: "24px", height: "24px", borderRadius: "4px", background: `${ACTION_COLORS[log.action] || "var(--bg-tertiary)"}20`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                              <svg viewBox="0 0 24 24" fill="none" stroke={ACTION_COLORS[log.action] || "var(--text-tertiary)"} strokeWidth="2" width="14" height="14">
                                <path d={getActionIcon(log.action)} />
                              </svg>
                            </div>
                            <span style={{ fontSize: "12px", fontFamily: "var(--font-mono)" }}>
                              {log.action.replace(/_/g, " ")}
                            </span>
                          </div>
                        </td>
                        <td>
                          <div style={{ fontSize: "13px" }}>{log.userEmail || "-"}</div>
                        </td>
                        <td>
                          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                            <span className="widget-tag" style={{ fontSize: "10px" }}>{log.resourceType}</span>
                            <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>{log.resourceName || log.resourceId || "-"}</span>
                          </div>
                        </td>
                        <td>
                          <span className={`status-badge ${log.status || "success"}`}>
                            <span className="status-dot"></span>
                            {log.status || "success"}
                          </span>
                        </td>
                        <td style={{ fontSize: "11px", fontFamily: "var(--font-mono)", color: "var(--text-tertiary)" }}>
                          {log.ipAddress || "-"}
                        </td>
                        <td>
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14" style={{ transform: expandedLogId === log.id ? "rotate(180deg)" : "rotate(0)", transition: "transform 0.2s" }}>
                            <path d="M6 9l6 6 6-6" />
                          </svg>
                        </td>
                      </tr>
                      {expandedLogId === log.id && (
                        <tr key={`${log.id}-details`}>
                          <td colSpan="7" style={{ background: "var(--bg-tertiary)", padding: "16px" }}>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px" }}>
                              <div>
                                <div style={{ fontSize: "11px", fontWeight: "600", color: "var(--text-tertiary)", marginBottom: "4px", textTransform: "uppercase" }}>User ID</div>
                                <div style={{ fontSize: "12px", fontFamily: "var(--font-mono)" }}>{log.userId || "-"}</div>
                              </div>
                              <div>
                                <div style={{ fontSize: "11px", fontWeight: "600", color: "var(--text-tertiary)", marginBottom: "4px", textTransform: "uppercase" }}>Resource ID</div>
                                <div style={{ fontSize: "12px", fontFamily: "var(--font-mono)" }}>{log.resourceId || "-"}</div>
                              </div>
                              <div>
                                <div style={{ fontSize: "11px", fontWeight: "600", color: "var(--text-tertiary)", marginBottom: "4px", textTransform: "uppercase" }}>User Agent</div>
                                <div style={{ fontSize: "12px", maxWidth: "300px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{log.userAgent || "-"}</div>
                              </div>
                              {log.errorMessage && (
                                <div style={{ gridColumn: "1 / -1" }}>
                                  <div style={{ fontSize: "11px", fontWeight: "600", color: "var(--accent-red)", marginBottom: "4px", textTransform: "uppercase" }}>Error Message</div>
                                  <div style={{ fontSize: "12px", color: "var(--accent-red)" }}>{log.errorMessage}</div>
                                </div>
                              )}
                              {log.details && Object.keys(log.details).length > 0 && (
                                <div style={{ gridColumn: "1 / -1" }}>
                                  <div style={{ fontSize: "11px", fontWeight: "600", color: "var(--text-tertiary)", marginBottom: "4px", textTransform: "uppercase" }}>Details</div>
                                  <pre style={{ fontSize: "11px", fontFamily: "var(--font-mono)", background: "var(--bg-secondary)", padding: "12px", borderRadius: "6px", overflow: "auto", maxHeight: "200px", margin: 0 }}>
                                    {JSON.stringify(log.details, null, 2)}
                                  </pre>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  ))
                )}
              </tbody>
            </table>
          </div>
          
          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="card-footer" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "12px", color: "var(--text-tertiary)" }}>
                Showing {((pagination.page - 1) * pagination.limit) + 1} - {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} logs
              </span>
              <div style={{ display: "flex", gap: "4px" }}>
                <button className="btn btn-secondary btn-sm" disabled={pagination.page <= 1} onClick={() => setPagination((p) => ({ ...p, page: p.page - 1 }))}>
                  Previous
                </button>
                <span style={{ padding: "5px 12px", fontSize: "12px", color: "var(--text-secondary)" }}>
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <button className="btn btn-secondary btn-sm" disabled={pagination.page >= pagination.totalPages} onClick={() => setPagination((p) => ({ ...p, page: p.page + 1 }))}>
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </Layout>
  );
}

