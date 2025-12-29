"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import Layout, { Icons } from "../../../../components/Layout";
import { useAuth } from "../../../../contexts/AuthContext";
import { showToast } from "../../../../components/Toast";
import { canCreateDataSource, canEditDataSource, canDeleteDataSource } from "../../../../utils/permissions";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export default function ProjectDataSourcesPage() {
  const router = useRouter();
  const params = useParams();
  const projectId = params.projectId;
  
  const { authFetch, isAuthenticated, loading: authLoading, user } = useAuth();
  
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
      const res = await authFetch(`${API_BASE}/api/projects/${projectId}/data-sources/${deleteModal.ds.id}`, { 
        method: "DELETE",
        headers: {
          "Content-Type": "application/json"
        }
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ error: "Failed to delete data source" }));
        throw new Error(errorData.error || "Failed to delete data source");
      }
      setDeleteModal({ open: false, ds: null });
      showToast("Data source deleted successfully!", "success");
      loadDataSources();
    } catch (err) { 
      setError(err.message);
      setDeleteModal({ open: false, ds: null });
    } finally { 
      setDeleting(false); 
    }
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
              {dataSources.map((ds) => {
                // Extract connection details from connection_config
                const config = ds.connection_config || {};
                const host = config.host || config.dbname || "-";
                const port = config.port || "";
                const database = config.database || config.dbname || "-";
                const engine = ds.engine || "unknown";
                const status = ds.is_active ? "connected" : "disconnected";
                
                return (
                  <tr key={ds.id}>
                    <td style={{ padding: "16px 0" }}>
                      <div style={{ fontWeight: 500 }}>{ds.name || "-"}</div>
                      <div style={{ fontSize: 12, color: "var(--text-tertiary)" }}>{database}</div>
                    </td>
                    <td style={{ padding: "16px 0" }}>
                      <span style={{ padding: "4px 8px", background: "var(--bg-tertiary)", borderRadius: 4, fontSize: 12, fontWeight: 500 }}>
                        {engine.toUpperCase()}
                      </span>
                    </td>
                    <td style={{ padding: "16px 0", color: "var(--text-secondary)", fontSize: 13 }}>
                      {host}{port ? `:${port}` : ""}
                    </td>
                    <td style={{ padding: "16px 0", textAlign: "center" }}>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                        <span style={{ width: 8, height: 8, borderRadius: "50%", background: status === "connected" ? "var(--accent-green)" : "var(--accent-yellow)", display: "inline-block" }}></span>
                        <span style={{ fontSize: 11, color: "var(--text-tertiary)" }}>{status === "connected" ? "Active" : "Inactive"}</span>
                      </div>
                    </td>
                    <td style={{ padding: "16px 0", textAlign: "right" }}>
                      <div style={{ display: "flex", gap: 4, justifyContent: "flex-end" }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => testConnection(ds)} title="Test connection">Test</button>
                        {canEditDataSource(user) && (
                          <button className="btn btn-ghost btn-sm" onClick={() => router.push(`/projects/${projectId}/data-sources/${ds.id}/edit`)} title="Edit">{Icons.edit}</button>
                        )}
                        {canDeleteDataSource(user) && (
                          <button 
                            type="button"
                            className="btn btn-ghost btn-sm" 
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setDeleteModal({ open: true, ds });
                            }} 
                            style={{ color: "var(--accent-red)" }} 
                            title="Delete"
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

      {/* Delete Confirmation Modal */}
      {deleteModal.open && deleteModal.ds && (
        <div 
          className="modal-overlay" 
          onClick={() => !deleting && setDeleteModal({ open: false, ds: null })}
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000
          }}
        >
          <div 
            className="modal-content" 
            onClick={e => e.stopPropagation()}
            style={{
              background: "var(--bg-primary)",
              borderRadius: 8,
              padding: 24,
              maxWidth: 400,
              width: "90%",
              boxShadow: "0 4px 6px rgba(0, 0, 0, 0.1)"
            }}
          >
            <h2 style={{ color: "var(--accent-red)", marginBottom: 12, fontSize: 18, fontWeight: 600 }}>
              Delete Data Source?
            </h2>
            <p style={{ marginBottom: 20, color: "var(--text-secondary)", lineHeight: 1.5 }}>
              Are you sure you want to delete <strong>"{deleteModal.ds?.name}"</strong>? 
              This action cannot be undone and may break existing queries and dashboards that use this data source.
            </p>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button 
                className="btn btn-secondary" 
                onClick={() => setDeleteModal({ open: false, ds: null })} 
                disabled={deleting}
              >
                Cancel
              </button>
              <button 
                type="button"
                className="btn btn-danger" 
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  deleteDataSource();
                }} 
                disabled={deleting}
                style={{
                  background: deleting ? "var(--bg-tertiary)" : "var(--accent-red)",
                  color: "white",
                  border: "none"
                }}
              >
                {deleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}

