"use client";

import { useEffect, useState } from "react";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export default function PlatformDashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadStats();
  }, []);

  async function loadStats() {
    try {
      const token = localStorage.getItem("platformAdminToken");
      const res = await fetch(`${API_BASE}/api/platform/stats`, {
        credentials: "include",
        headers: token ? { "Authorization": `Bearer ${token}` } : {},
      });

      if (!res.ok) {
        throw new Error("Failed to load stats");
      }

      const data = await res.json();
      setStats(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div style={{ padding: "32px" }}>
        <p style={{ color: "#94a3b8" }}>Loading platform statistics...</p>
      </div>
    );
  }

  return (
    <div style={{ padding: "32px" }}>
      <div style={{ marginBottom: "32px" }}>
        <h1 style={{ fontSize: "24px", fontWeight: "700", color: "white", marginBottom: "8px" }}>Platform Dashboard</h1>
        <p style={{ color: "#94a3b8" }}>Overview of your multi-tenant platform</p>
      </div>

      {error && (
        <div style={{ padding: "16px", background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.3)", borderRadius: "8px", color: "#f87171", marginBottom: "24px" }}>
          {error}
        </div>
      )}

      {/* Stats Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "20px", marginBottom: "32px" }}>
        <StatCard
          title="Total Tenants"
          value={stats?.tenants?.total ?? stats?.total_tenants ?? 0}
          subtitle={`${stats?.tenants?.active ?? stats?.active_tenants ?? 0} active`}
          color="#3b82f6"
        />
        <StatCard
          title="Total Users"
          value={stats?.users?.total ?? stats?.total_users ?? 0}
          subtitle={`${stats?.users?.active ?? stats?.active_users ?? 0} active`}
          color="#10b981"
        />
        <StatCard
          title="Total Projects"
          value={stats?.resources?.projects ?? stats?.total_projects ?? 0}
          color="#8b5cf6"
        />
        <StatCard
          title="Total Dashboards"
          value={stats?.resources?.dashboards ?? stats?.total_dashboards ?? 0}
          color="#f59e0b"
        />
      </div>

      {/* Plan Distribution */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "20px" }}>
        <div style={{ background: "#1e293b", borderRadius: "12px", padding: "20px", border: "1px solid #334155" }}>
          <h3 style={{ fontSize: "14px", fontWeight: "600", color: "white", marginBottom: "16px" }}>Tenants by Plan</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {stats?.tenants_by_plan ? Object.entries(stats.tenants_by_plan).map(([plan, count]) => (
              <div key={plan} style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ color: "#94a3b8", fontSize: "13px", textTransform: "capitalize" }}>{plan}</span>
                <span style={{ color: "white", fontWeight: "600" }}>{count}</span>
              </div>
            )) : (
              <p style={{ color: "#64748b", fontSize: "13px" }}>No data available</p>
            )}
          </div>
        </div>

        <div style={{ background: "#1e293b", borderRadius: "12px", padding: "20px", border: "1px solid #334155" }}>
          <h3 style={{ fontSize: "14px", fontWeight: "600", color: "white", marginBottom: "16px" }}>Recent Activity</h3>
          {stats?.recent_signups?.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {stats.recent_signups.slice(0, 5).map((tenant, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#10b981" }}></div>
                  <span style={{ color: "#94a3b8", fontSize: "13px" }}>
                    <strong style={{ color: "white" }}>{tenant.name}</strong> signed up
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ color: "#64748b", fontSize: "13px" }}>No recent signups</p>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, subtitle, color }) {
  return (
    <div style={{ background: "#1e293b", borderRadius: "12px", padding: "20px", border: "1px solid #334155" }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
        <div>
          <p style={{ fontSize: "12px", color: "#64748b", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.5px" }}>{title}</p>
          <p style={{ fontSize: "28px", fontWeight: "700", color: "white" }}>{value}</p>
          {subtitle && <p style={{ fontSize: "12px", color: "#94a3b8", marginTop: "4px" }}>{subtitle}</p>}
        </div>
        <div style={{ width: "40px", height: "40px", background: `${color}20`, borderRadius: "10px", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ width: "12px", height: "12px", borderRadius: "50%", background: color }}></div>
        </div>
      </div>
    </div>
  );
}

