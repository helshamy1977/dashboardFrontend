"use client";

import { useEffect, useState } from "react";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export default function PlatformAuditLogPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => { loadLogs(); }, []);

  async function loadLogs() {
    try {
      const token = localStorage.getItem("platformAdminToken");
      const headers = token ? { "Authorization": `Bearer ${token}` } : {};
      const res = await fetch(`${API_BASE}/api/platform/audit-log`, { credentials: "include", headers });
      if (!res.ok) throw new Error("Failed to load");
      const data = await res.json();
      setLogs(data.logs || data || []);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  if (loading) return <div style={{ padding: 32, color: "#94a3b8" }}>Loading...</div>;

  return (
    <div style={{ padding: 32 }}>
      <h1 style={{ fontSize: 24, fontWeight: 700, color: "white", marginBottom: 8 }}>Platform Audit Log</h1>
      <p style={{ color: "#94a3b8", marginBottom: 24 }}>Track all administrative actions</p>

      {error && <div style={{ padding: 16, background: "rgba(239,68,68,0.1)", borderRadius: 8, color: "#f87171", marginBottom: 24 }}>{error}</div>}

      <div style={{ background: "#1e293b", borderRadius: 12, border: "1px solid #334155" }}>
        {logs.length > 0 ? (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid #334155" }}>
                <th style={{ padding: "12px 16px", textAlign: "left", fontSize: 12, color: "#64748b" }}>Time</th>
                <th style={{ padding: "12px 16px", textAlign: "left", fontSize: 12, color: "#64748b" }}>Action</th>
                <th style={{ padding: "12px 16px", textAlign: "left", fontSize: 12, color: "#64748b" }}>Admin</th>
                <th style={{ padding: "12px 16px", textAlign: "left", fontSize: 12, color: "#64748b" }}>Target</th>
                <th style={{ padding: "12px 16px", textAlign: "left", fontSize: 12, color: "#64748b" }}>Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log, i) => (
                <tr key={i} style={{ borderBottom: "1px solid #334155" }}>
                  <td style={{ padding: 16, fontSize: 13, color: "#64748b" }}>{new Date(log.created_at).toLocaleString()}</td>
                  <td style={{ padding: 16 }}>
                    <span style={{ padding: "4px 8px", borderRadius: 4, fontSize: 11, fontWeight: 500, background: getActionColor(log.action).bg, color: getActionColor(log.action).text }}>
                      {log.action}
                    </span>
                  </td>
                  <td style={{ padding: 16, fontSize: 13, color: "#94a3b8" }}>{log.admin_email || "-"}</td>
                  <td style={{ padding: 16, fontSize: 13, color: "#94a3b8" }}>{log.target_type}: {log.target_id}</td>
                  <td style={{ padding: 16, fontSize: 12, color: "#64748b", maxWidth: 300, overflow: "hidden", textOverflow: "ellipsis" }}>{JSON.stringify(log.details || {})}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div style={{ padding: 48, textAlign: "center", color: "#64748b" }}>No audit logs yet</div>
        )}
      </div>
    </div>
  );
}

function getActionColor(action) {
  if (action?.includes("delete")) return { bg: "#ef444420", text: "#f87171" };
  if (action?.includes("create")) return { bg: "#10b98120", text: "#34d399" };
  if (action?.includes("update")) return { bg: "#3b82f620", text: "#60a5fa" };
  return { bg: "#64748b20", text: "#94a3b8" };
}

