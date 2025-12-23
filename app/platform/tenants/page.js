"use client";

import { useEffect, useState } from "react";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export default function PlatformTenantsPage() {
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedTenant, setSelectedTenant] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    loadTenants();
  }, []);

  function getAuthHeaders() {
    const token = localStorage.getItem("platformAdminToken");
    return token ? { "Authorization": `Bearer ${token}` } : {};
  }

  async function loadTenants() {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/platform/tenants`, {
        credentials: "include",
        headers: getAuthHeaders(),
      });

      if (!res.ok) throw new Error("Failed to load tenants");

      const data = await res.json();
      setTenants(data.tenants || data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function toggleTenantStatus(tenant) {
    setActionLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/platform/tenants/${tenant.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        credentials: "include",
        body: JSON.stringify({ is_active: !tenant.is_active }),
      });

      if (!res.ok) throw new Error("Failed to update tenant");
      await loadTenants();
    } catch (err) {
      alert("Error: " + err.message);
    } finally {
      setActionLoading(false);
    }
  }

  async function deleteTenant(tenant) {
    if (!confirm(`Are you sure you want to delete "${tenant.name}"? This will delete ALL users, projects, and data.`)) {
      return;
    }

    setActionLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/platform/tenants/${tenant.id}`, {
        method: "DELETE",
        credentials: "include",
        headers: getAuthHeaders(),
      });

      if (!res.ok) throw new Error("Failed to delete tenant");
      await loadTenants();
    } catch (err) {
      alert("Error: " + err.message);
    } finally {
      setActionLoading(false);
    }
  }

  async function updatePlan(tenant, newPlan) {
    setActionLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/platform/tenants/${tenant.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        credentials: "include",
        body: JSON.stringify({ plan: newPlan }),
      });

      if (!res.ok) throw new Error("Failed to update plan");
      await loadTenants();
      setSelectedTenant(null);
    } catch (err) {
      alert("Error: " + err.message);
    } finally {
      setActionLoading(false);
    }
  }

  if (loading) {
    return (
      <div style={{ padding: "32px" }}>
        <p style={{ color: "#94a3b8" }}>Loading tenants...</p>
      </div>
    );
  }

  return (
    <div style={{ padding: "32px" }}>
      <div style={{ marginBottom: "24px" }}>
        <h1 style={{ fontSize: "24px", fontWeight: "700", color: "white", marginBottom: "8px" }}>Tenants</h1>
        <p style={{ color: "#94a3b8" }}>Manage all registered organizations</p>
      </div>

      {error && (
        <div style={{ padding: "16px", background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.3)", borderRadius: "8px", color: "#f87171", marginBottom: "24px" }}>
          {error}
        </div>
      )}

      <div style={{ background: "#1e293b", borderRadius: "12px", border: "1px solid #334155", overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ borderBottom: "1px solid #334155" }}>
              <th style={{ padding: "12px 16px", textAlign: "left", fontSize: "12px", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.5px" }}>Organization</th>
              <th style={{ padding: "12px 16px", textAlign: "left", fontSize: "12px", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.5px" }}>Owner</th>
              <th style={{ padding: "12px 16px", textAlign: "center", fontSize: "12px", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.5px" }}>Plan</th>
              <th style={{ padding: "12px 16px", textAlign: "center", fontSize: "12px", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.5px" }}>Users</th>
              <th style={{ padding: "12px 16px", textAlign: "center", fontSize: "12px", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.5px" }}>Projects</th>
              <th style={{ padding: "12px 16px", textAlign: "center", fontSize: "12px", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.5px" }}>Status</th>
              <th style={{ padding: "12px 16px", textAlign: "right", fontSize: "12px", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.5px" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {tenants.map((tenant) => (
              <tr key={tenant.id} style={{ borderBottom: "1px solid #334155" }}>
                <td style={{ padding: "16px" }}>
                  <div>
                    <div style={{ fontWeight: "500", color: "white", marginBottom: "2px" }}>{tenant.name}</div>
                    <div style={{ fontSize: "12px", color: "#64748b" }}>{tenant.slug}</div>
                  </div>
                </td>
                <td style={{ padding: "16px" }}>
                  <div style={{ fontSize: "13px", color: "#94a3b8" }}>{tenant.owner_email || "-"}</div>
                </td>
                <td style={{ padding: "16px", textAlign: "center" }}>
                  <span style={{
                    padding: "4px 8px",
                    borderRadius: "4px",
                    fontSize: "11px",
                    fontWeight: "500",
                    textTransform: "uppercase",
                    background: tenant.plan === "enterprise" ? "#7c3aed20" : tenant.plan === "pro" ? "#3b82f620" : "#64748b20",
                    color: tenant.plan === "enterprise" ? "#a78bfa" : tenant.plan === "pro" ? "#60a5fa" : "#94a3b8",
                  }}>
                    {tenant.plan || "free"}
                  </span>
                </td>
                <td style={{ padding: "16px", textAlign: "center", color: "#94a3b8" }}>{tenant.user_count || 0}</td>
                <td style={{ padding: "16px", textAlign: "center", color: "#94a3b8" }}>{tenant.project_count || 0}</td>
                <td style={{ padding: "16px", textAlign: "center" }}>
                  <span style={{
                    padding: "4px 8px",
                    borderRadius: "4px",
                    fontSize: "11px",
                    fontWeight: "500",
                    background: tenant.is_active ? "#10b98120" : "#ef444420",
                    color: tenant.is_active ? "#34d399" : "#f87171",
                  }}>
                    {tenant.is_active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td style={{ padding: "16px", textAlign: "right" }}>
                  <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
                    <button
                      onClick={() => setSelectedTenant(tenant)}
                      disabled={actionLoading}
                      style={{
                        padding: "6px 12px",
                        background: "#334155",
                        border: "none",
                        borderRadius: "6px",
                        color: "#94a3b8",
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => toggleTenantStatus(tenant)}
                      disabled={actionLoading}
                      style={{
                        padding: "6px 12px",
                        background: tenant.is_active ? "#f59e0b20" : "#10b98120",
                        border: "none",
                        borderRadius: "6px",
                        color: tenant.is_active ? "#fbbf24" : "#34d399",
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      {tenant.is_active ? "Deactivate" : "Activate"}
                    </button>
                    <button
                      onClick={() => deleteTenant(tenant)}
                      disabled={actionLoading}
                      style={{
                        padding: "6px 12px",
                        background: "#ef444420",
                        border: "none",
                        borderRadius: "6px",
                        color: "#f87171",
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {tenants.length === 0 && (
          <div style={{ padding: "48px", textAlign: "center", color: "#64748b" }}>
            No tenants registered yet
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {selectedTenant && (
        <div 
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}
          onClick={() => setSelectedTenant(null)}
        >
          <div 
            style={{ background: "#1e293b", borderRadius: "12px", padding: "24px", width: "400px", border: "1px solid #334155" }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ color: "white", marginBottom: "20px" }}>Edit Tenant: {selectedTenant.name}</h2>
            
            <div style={{ marginBottom: "16px" }}>
              <label style={{ display: "block", marginBottom: "6px", fontSize: "13px", color: "#94a3b8" }}>Plan</label>
              <select
                defaultValue={selectedTenant.plan || "free"}
                onChange={(e) => updatePlan(selectedTenant, e.target.value)}
                disabled={actionLoading}
                style={{
                  width: "100%",
                  padding: "10px",
                  background: "#0f172a",
                  border: "1px solid #334155",
                  borderRadius: "8px",
                  color: "white",
                }}
              >
                <option value="free">Free</option>
                <option value="pro">Pro</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </div>

            <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end", marginTop: "24px" }}>
              <button
                onClick={() => setSelectedTenant(null)}
                style={{
                  padding: "8px 16px",
                  background: "#334155",
                  border: "none",
                  borderRadius: "6px",
                  color: "#94a3b8",
                  cursor: "pointer",
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

