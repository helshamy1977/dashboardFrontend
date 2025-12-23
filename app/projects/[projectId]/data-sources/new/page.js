"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import Layout, { Icons } from "../../../../../components/Layout";
import { useAuth } from "../../../../../contexts/AuthContext";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

const DATA_SOURCE_TYPES = [
  { id: "trino", name: "Trino", description: "Distributed SQL query engine" },
  { id: "postgresql", name: "PostgreSQL", description: "Open source relational database" },
  { id: "mysql", name: "MySQL", description: "Popular relational database" },
  { id: "clickhouse", name: "ClickHouse", description: "Column-oriented database" },
  { id: "bigquery", name: "BigQuery", description: "Google Cloud data warehouse" },
  { id: "snowflake", name: "Snowflake", description: "Cloud data platform" },
];

export default function NewDataSourcePage() {
  const router = useRouter();
  const params = useParams();
  const projectId = params.projectId;
  
  const { authFetch, isAuthenticated, loading: authLoading } = useAuth();
  
  const [step, setStep] = useState(1);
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

  useEffect(() => {
    if (!authLoading && !isAuthenticated) router.push("/login");
  }, [authLoading, isAuthenticated]);

  function selectType(type) {
    setSelectedType(type);
    // Set default port
    const ports = { trino: "8080", postgresql: "5432", mysql: "3306", clickhouse: "8123" };
    setFormData({ ...formData, port: ports[type.id] || "" });
    setStep(2);
  }

  async function testConnection() {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await authFetch(`${API_BASE}/api/data-sources/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: selectedType.id, ...formData }),
      });
      const data = await res.json();
      setTestResult(data.success ? { success: true } : { success: false, error: data.error });
    } catch (err) {
      setTestResult({ success: false, error: err.message });
    } finally {
      setTesting(false);
    }
  }

  async function saveDataSource() {
    setSaving(true);
    try {
      const res = await authFetch(`${API_BASE}/api/projects/${projectId}/data-sources`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: selectedType.id, ...formData }),
      });
      if (!res.ok) throw new Error("Failed to create");
      router.push(`/projects/${projectId}/data-sources`);
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (authLoading) {
    return <Layout activeSection="data-sources"><div className="empty-state">Loading...</div></Layout>;
  }

  return (
    <Layout activeSection="data-sources">
      <div className="page-header">
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <Link href={`/projects/${projectId}/data-sources`} style={{ color: "var(--text-tertiary)", fontSize: 13 }}>Data Sources</Link>
          <span style={{ color: "var(--text-tertiary)" }}>/</span>
        </div>
        <h1 className="page-title">Add Data Source</h1>
      </div>

      {step === 1 && (
        <div className="card">
          <h3 style={{ marginBottom: 20 }}>Select Database Type</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 16 }}>
            {DATA_SOURCE_TYPES.map((type) => (
              <button
                key={type.id}
                onClick={() => selectType(type)}
                style={{
                  padding: 20,
                  background: "var(--bg-secondary)",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: "var(--radius-lg)",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <div style={{ fontWeight: 600, marginBottom: 4 }}>{type.name}</div>
                <div style={{ fontSize: 12, color: "var(--text-tertiary)" }}>{type.description}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="card">
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 20 }}>
            <button onClick={() => setStep(1)} className="btn btn-ghost btn-sm">{Icons.chevronLeft} Back</button>
            <h3 style={{ margin: 0 }}>Configure {selectedType?.name}</h3>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <div className="form-group" style={{ gridColumn: "1 / -1" }}>
              <label className="form-label">Connection Name *</label>
              <input type="text" className="form-input" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="My Database" required />
            </div>
            
            <div className="form-group">
              <label className="form-label">Host *</label>
              <input type="text" className="form-input" value={formData.host} onChange={e => setFormData({...formData, host: e.target.value})} placeholder="localhost" required />
            </div>
            
            <div className="form-group">
              <label className="form-label">Port *</label>
              <input type="text" className="form-input" value={formData.port} onChange={e => setFormData({...formData, port: e.target.value})} placeholder="5432" required />
            </div>
            
            <div className="form-group">
              <label className="form-label">Database</label>
              <input type="text" className="form-input" value={formData.database} onChange={e => setFormData({...formData, database: e.target.value})} placeholder="mydb" />
            </div>
            
            <div className="form-group">
              <label className="form-label">Username</label>
              <input type="text" className="form-input" value={formData.username} onChange={e => setFormData({...formData, username: e.target.value})} placeholder="admin" />
            </div>
            
            <div className="form-group" style={{ gridColumn: "1 / -1" }}>
              <label className="form-label">Password</label>
              <input type="password" className="form-input" value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} placeholder="••••••••" />
            </div>
            
            <div className="form-group" style={{ gridColumn: "1 / -1" }}>
              <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
                <input type="checkbox" checked={formData.ssl} onChange={e => setFormData({...formData, ssl: e.target.checked})} />
                <span>Use SSL</span>
              </label>
            </div>
          </div>

          {testResult && (
            <div style={{ padding: 12, background: testResult.success ? "rgba(16,185,129,0.1)" : "rgba(239,68,68,0.1)", border: `1px solid ${testResult.success ? "rgba(16,185,129,0.2)" : "rgba(239,68,68,0.2)"}`, borderRadius: "var(--radius-md)", marginTop: 16 }}>
              {testResult.success ? "Connection successful!" : `Connection failed: ${testResult.error}`}
            </div>
          )}

          <div style={{ display: "flex", gap: 8, marginTop: 24 }}>
            <button className="btn btn-secondary" onClick={testConnection} disabled={testing}>
              {testing ? "Testing..." : "Test Connection"}
            </button>
            <button className="btn btn-primary" onClick={saveDataSource} disabled={saving || !formData.name || !formData.host}>
              {saving ? "Saving..." : "Save Data Source"}
            </button>
          </div>
        </div>
      )}
    </Layout>
  );
}

