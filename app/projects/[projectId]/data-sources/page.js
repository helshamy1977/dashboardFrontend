"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import Layout, { Icons } from "../../../../components/Layout";
import { useAuth } from "../../../../contexts/AuthContext";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export default function ProjectDataSourcesPage() {
  const router = useRouter();
  const params = useParams();
  const projectId = params.projectId;
  
  const { authFetch, isAuthenticated, loading: authLoading } = useAuth();
  
  const [dataSources, setDataSources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Delete modal
  const [deleteModal, setDeleteModal] = useState({ open: false, ds: null });
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!authLoading) {
      if (!isAuthenticated) router.push("/login");
      else loadDataSources();
    }
  }, [authLoading, isAuthenticated, projectId]);

  async function loadDataSources() {
    setLoading(true);
    try {
      const res = await authFetch(`${API_BASE}/api/projects/${projectId}/data-sources`);
      if (res.ok) {
        const data = await res.json();
        setDataSources(data.data_sources || data || []);
      }
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  async function deleteDataSource() {
    if (!deleteModal.ds) return;
    setDeleting(true);
    try {
      const res = await authFetch(`${API_BASE}/api/projects/${projectId}/data-sources/${deleteModal.ds.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      setDeleteModal({ open: false, ds: null });
      loadDataSources();
    } catch (err) { alert(err.message); }
    finally { setDeleting(false); }
  }

  async function testConnection(ds) {
    try {
      const res = await authFetch(`${API_BASE}/api/data-sources/${ds.id}/test`);
      const data = await res.json();
      alert(data.success ? "Connection successful!" : `Connection failed: ${data.error}`);
    } catch { alert("Connection test failed"); }
  }

  if (authLoading || loading) {
    return <Layout activeSection="data-sources"><div className="empty-state">Loading...</div></Layout>;
  }

  return (
    <Layout activeSection="data-sources">
      <div className="page-header">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <Link href={`/projects/${projectId}`} style={{ color: "var(--text-tertiary)", fontSize: 13 }}>Project</Link>
              <span style={{ color: "var(--text-tertiary)" }}>/</span>
            </div>
            <h1 className="page-title">Data Sources</h1>
            <p className="page-subtitle">Connect to your databases and data warehouses</p>
          </div>
          <Link href={`/projects/${projectId}/data-sources/new`} className="btn btn-primary">
            {Icons.plus} Add Data Source
          </Link>
        </div>
      </div>

      {error && <div className="card" style={{ padding: 16, background: "rgba(239,68,68,0.1)", color: "var(--accent-red)", marginBottom: 20 }}>{error}</div>}

      {dataSources.length === 0 ? (
        <div className="card" style={{ padding: 60, textAlign: "center" }}>
          <div style={{ width: 64, height: 64, background: "var(--bg-tertiary)", borderRadius: 16, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 20px" }}>
            {Icons.dataSources}
          </div>
          <h3 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>No data sources yet</h3>
          <p style={{ color: "var(--text-secondary)", marginBottom: 24, maxWidth: 400, margin: "0 auto 24px" }}>
            Connect to your first database to start building queries and dashboards.
          </p>
          <Link href={`/projects/${projectId}/data-sources/new`} className="btn btn-primary">
            {Icons.plus} Add First Data Source
          </Link>
        </div>
      ) : (
        <div className="card">
          <table style={{ width: "100%" }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: "12px 0", borderBottom: "1px solid var(--border-subtle)" }}>Name</th>
                <th style={{ textAlign: "left", padding: "12px 0", borderBottom: "1px solid var(--border-subtle)" }}>Type</th>
                <th style={{ textAlign: "left", padding: "12px 0", borderBottom: "1px solid var(--border-subtle)" }}>Host</th>
                <th style={{ textAlign: "center", padding: "12px 0", borderBottom: "1px solid var(--border-subtle)" }}>Status</th>
                <th style={{ textAlign: "right", padding: "12px 0", borderBottom: "1px solid var(--border-subtle)" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {dataSources.map((ds) => (
                <tr key={ds.id}>
                  <td style={{ padding: "16px 0" }}>
                    <div style={{ fontWeight: 500 }}>{ds.name}</div>
                    <div style={{ fontSize: 12, color: "var(--text-tertiary)" }}>{ds.database || "-"}</div>
                  </td>
                  <td style={{ padding: "16px 0" }}>
                    <span style={{ padding: "4px 8px", background: "var(--bg-tertiary)", borderRadius: 4, fontSize: 12, fontWeight: 500 }}>
                      {ds.type?.toUpperCase()}
                    </span>
                  </td>
                  <td style={{ padding: "16px 0", color: "var(--text-secondary)", fontSize: 13 }}>
                    {ds.host}:{ds.port}
                  </td>
                  <td style={{ padding: "16px 0", textAlign: "center" }}>
                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: ds.status === "connected" ? "var(--accent-green)" : "var(--accent-yellow)", display: "inline-block" }}></span>
                  </td>
                  <td style={{ padding: "16px 0", textAlign: "right" }}>
                    <div style={{ display: "flex", gap: 4, justifyContent: "flex-end" }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => testConnection(ds)} title="Test connection">Test</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => router.push(`/projects/${projectId}/data-sources/${ds.id}`)} title="Edit">{Icons.edit}</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => setDeleteModal({ open: true, ds })} style={{ color: "var(--accent-red)" }} title="Delete">{Icons.trash}</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Delete Modal */}
      {deleteModal.open && (
        <div className="modal-overlay" onClick={() => setDeleteModal({ open: false, ds: null })}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h2 style={{ color: "var(--accent-red)", marginBottom: 12 }}>Delete Data Source?</h2>
            <p style={{ marginBottom: 16 }}>This will permanently delete "{deleteModal.ds?.name}" and may break existing queries and dashboards.</p>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button className="btn btn-secondary" onClick={() => setDeleteModal({ open: false, ds: null })}>Cancel</button>
              <button className="btn btn-danger" onClick={deleteDataSource} disabled={deleting}>{deleting ? "Deleting..." : "Delete"}</button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}

