"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import Layout, { Icons } from "../../../../../../components/Layout";
import { useAuth } from "../../../../../../contexts/AuthContext";
import { showToast } from "../../../../../../components/Toast";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

const DATA_SOURCE_TYPES = [
  { id: "trino", name: "Trino", description: "Distributed SQL query engine" },
  { id: "postgresql", name: "PostgreSQL", description: "Open source relational database" },
  { id: "mysql", name: "MySQL", description: "Popular relational database" },
  { id: "clickhouse", name: "ClickHouse", description: "Column-oriented database" },
  { id: "bigquery", name: "BigQuery", description: "Google Cloud data warehouse" },
  { id: "snowflake", name: "Snowflake", description: "Cloud data platform" },
];

export default function EditDataSourcePage() {
  const router = useRouter();
  const params = useParams();
  const projectId = params.projectId;
  const dataSourceId = params.dataSourceId;
  
  const { authFetch, isAuthenticated, loading: authLoading } = useAuth();
  
  const [loading, setLoading] = useState(true);
  const [selectedType, setSelectedType] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    host: "",
    port: "",
    database: "",
    username: "",
    password: "",
    ssl: false,
  });
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) router.push("/login");
    else if (dataSourceId) loadDataSource();
  }, [authLoading, isAuthenticated, dataSourceId]);

  async function loadDataSource() {
    setLoading(true);
    try {
      const res = await authFetch(`${API_BASE}/api/projects/${projectId}/data-sources`);
      if (res.ok) {
        const data = await res.json();
        const dataSources = data.data_sources || data || [];
        const ds = dataSources.find(d => d.id === dataSourceId || d.id === String(dataSourceId));
        
        if (!ds) {
          setError("Data source not found");
          return;
        }
        
        const config = ds.connection_config || {};
        
        setSelectedType({ id: ds.engine || "postgresql" });
        setFormData({
          name: ds.name || "",
          host: config.host || "",
          port: config.port?.toString() || "",
          database: config.database || config.dbname || "",
          username: config.user || config.username || "",
          password: config.password || "********", // Show placeholder for password
          ssl: config.ssl || false,
        });
      } else {
        setError("Failed to load data source");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function testConnection() {
    setTesting(true);
    setTestResult(null);
    try {
      const payload = {
        engine: selectedType.id,
        connection_config: {
          host: formData.host,
          port: parseInt(formData.port) || 5432,
          database: formData.database,
          user: formData.username,
          password: formData.password,
          ssl: formData.ssl,
        }
      };
      
      const res = await authFetch(`${API_BASE}/api/data-sources/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      
      const data = await res.json();
      setTestResult(data.success ? { success: true, message: "Connection successful!" } : { success: false, message: data.error || "Connection failed" });
    } catch (err) {
      setTestResult({ success: false, message: err.message });
    } finally {
      setTesting(false);
    }
  }

  async function saveDataSource(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    
    try {
      const connectionConfig = {
        host: formData.host,
        port: parseInt(formData.port) || 5432,
        database: formData.database,
        user: formData.username,
        password: formData.password,
        ssl: formData.ssl,
      };
      
      const payload = {
        name: formData.name,
        engine: selectedType.id,
        connection_config: connectionConfig,
      };
      
      // Only update password if it was changed (not the placeholder)
      if (formData.password === "********") {
        delete connectionConfig.password;
      }
      
      const res = await authFetch(`${API_BASE}/api/projects/${projectId}/data-sources/${dataSourceId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      
      if (res.ok) {
        showToast("Data source updated successfully!", "success");
      router.push(`/projects/${projectId}/data-sources`);
      } else {
        const data = await res.json();
        setError(data.error || "Failed to update data source");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (authLoading || loading) {
    return <Layout activeSection="data-sources"><div className="empty-state">Loading...</div></Layout>;
  }

  return (
    <Layout activeSection="data-sources">
      <div className="page-header">
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <Link href={`/projects/${projectId}/data-sources`} style={{ color: "var(--text-tertiary)", fontSize: 13 }}>Data Sources</Link>
          <span style={{ color: "var(--text-tertiary)" }}>/</span>
          <span style={{ color: "var(--text-tertiary)", fontSize: 13 }}>Edit</span>
        </div>
        <h1 className="page-title">Edit Data Source</h1>
      </div>

      {error && (
        <div className="card" style={{ padding: 16, background: "rgba(239,68,68,0.1)", color: "var(--accent-red)", marginBottom: 20 }}>
          {error}
        </div>
      )}

      {testResult && (
        <div 
          className="card" 
          style={{ 
            padding: 16, 
            background: testResult.success ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)", 
            color: testResult.success ? "var(--accent-green)" : "var(--accent-red)", 
            marginBottom: 20 
          }}
        >
          {testResult.message}
        </div>
      )}

      <div className="card">
        <form onSubmit={saveDataSource}>
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: "block", marginBottom: 8, fontWeight: 500 }}>Name</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              style={{ width: "100%", padding: 8, borderRadius: 4, border: "1px solid var(--border-subtle)" }}
            />
          </div>

          <div style={{ marginBottom: 20 }}>
            <label style={{ display: "block", marginBottom: 8, fontWeight: 500 }}>Type</label>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 12 }}>
              {DATA_SOURCE_TYPES.map((type) => (
                <div
                  key={type.id}
                  onClick={() => setSelectedType(type)}
                  style={{
                    padding: 16,
                    border: selectedType?.id === type.id ? "2px solid var(--accent-blue)" : "1px solid var(--border-subtle)",
                    borderRadius: 8,
                    cursor: "pointer",
                    background: selectedType?.id === type.id ? "var(--bg-tertiary)" : "transparent",
                  }}
                >
                  <div style={{ fontWeight: 500, marginBottom: 4 }}>{type.name}</div>
                  <div style={{ fontSize: 12, color: "var(--text-tertiary)" }}>{type.description}</div>
                </div>
              ))}
            </div>
          </div>

          {selectedType && (
            <>
              <div style={{ marginBottom: 20 }}>
                <label style={{ display: "block", marginBottom: 8, fontWeight: 500 }}>Host</label>
                <input
                  type="text"
                  value={formData.host}
                  onChange={(e) => setFormData({ ...formData, host: e.target.value })}
                  required
                  placeholder="localhost"
                  style={{ width: "100%", padding: 8, borderRadius: 4, border: "1px solid var(--border-subtle)" }}
                />
              </div>

              <div style={{ marginBottom: 20 }}>
                <label style={{ display: "block", marginBottom: 8, fontWeight: 500 }}>Port</label>
                <input
                  type="number"
                  value={formData.port}
                  onChange={(e) => setFormData({ ...formData, port: e.target.value })}
                  required
                  placeholder="5432"
                  style={{ width: "100%", padding: 8, borderRadius: 4, border: "1px solid var(--border-subtle)" }}
                />
              </div>

              <div style={{ marginBottom: 20 }}>
                <label style={{ display: "block", marginBottom: 8, fontWeight: 500 }}>Database</label>
                <input
                  type="text"
                  value={formData.database}
                  onChange={(e) => setFormData({ ...formData, database: e.target.value })}
                  required
                  style={{ width: "100%", padding: 8, borderRadius: 4, border: "1px solid var(--border-subtle)" }}
                />
              </div>

              <div style={{ marginBottom: 20 }}>
                <label style={{ display: "block", marginBottom: 8, fontWeight: 500 }}>Username</label>
                <input
                  type="text"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  required
                  style={{ width: "100%", padding: 8, borderRadius: 4, border: "1px solid var(--border-subtle)" }}
                />
              </div>

              <div style={{ marginBottom: 20 }}>
                <label style={{ display: "block", marginBottom: 8, fontWeight: 500 }}>Password</label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  required
                  style={{ width: "100%", padding: 8, borderRadius: 4, border: "1px solid var(--border-subtle)" }}
                />
              </div>

              <div style={{ marginBottom: 20 }}>
                <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input
                    type="checkbox"
                    checked={formData.ssl}
                    onChange={(e) => setFormData({ ...formData, ssl: e.target.checked })}
                  />
                  <span>Use SSL</span>
                </label>
              </div>

              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={testConnection}
                  disabled={testing}
                >
                  {testing ? "Testing..." : "Test Connection"}
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </Layout>
  );
}

