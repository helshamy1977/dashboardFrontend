"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import Layout, { Icons } from "../../../../../components/Layout";
import { useAuth } from "../../../../../contexts/AuthContext";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export default function ProjectDashboardsPage() {
  const router = useRouter();
  const params = useParams();
  const projectId = params.projectId;
  
  const { authFetch, isAuthenticated, loading: authLoading } = useAuth();
  
  const [dashboards, setDashboards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!authLoading) {
      if (!isAuthenticated) router.push("/login");
      else loadDashboards();
    }
  }, [authLoading, isAuthenticated, projectId]);

  async function loadDashboards() {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch(`${API_BASE}/api/projects/${projectId}/dashboards`);
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Error ${res.status}: ${text}`);
      }
      const data = await res.json();
      setDashboards(data.dashboards || data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (authLoading || loading) {
    return <Layout activeSection="projects"><div className="empty-state">Loading dashboards...</div></Layout>;
  }

  return (
    <Layout activeSection="projects">
      <div className="page-header">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <Link href="/projects" style={{ color: "var(--text-tertiary)", fontSize: 13 }}>Projects</Link>
              <span style={{ color: "var(--text-tertiary)" }}>/</span>
              <Link href={`/projects/${projectId}`} style={{ color: "var(--text-tertiary)", fontSize: 13 }}>Project</Link>
              <span style={{ color: "var(--text-tertiary)" }}>/</span>
            </div>
            <h1 className="page-title">Dashboards</h1>
          </div>
          <Link href={`/projects/${projectId}/dashboards/new`} className="btn btn-primary">
            {Icons.plus} Create Dashboard
          </Link>
        </div>
      </div>

      {error && (
        <div style={{ 
          padding: 12, 
          background: "var(--bg-danger)", 
          color: "var(--text-danger)", 
          borderRadius: 8, 
          marginBottom: 16 
        }}>
          {error}
        </div>
      )}

      {dashboards.length === 0 ? (
        <div className="card" style={{ padding: 48, textAlign: "center" }}>
          <div className="empty-title">No dashboards yet</div>
          <div className="empty-description" style={{ marginBottom: 24 }}>
            Create your first dashboard to start visualizing your data
          </div>
          <Link href={`/projects/${projectId}/dashboards/new`} className="btn btn-primary">
            {Icons.plus} Create Dashboard
          </Link>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 16 }}>
          {dashboards.map((dash) => (
            <Link 
              key={dash.id} 
              href={`/dashboards/${dash.id}`} 
              className="card" 
              style={{ padding: 20, textDecoration: "none", color: "inherit" }}
            >
              <div style={{ fontWeight: 600, marginBottom: 8 }}>{dash.name || dash.title}</div>
              {dash.description && (
                <div style={{ fontSize: 13, color: "var(--text-tertiary)", marginBottom: 8 }}>
                  {dash.description}
                </div>
              )}
              <div style={{ fontSize: 12, color: "var(--text-tertiary)" }}>
                {dash.widget_count || 0} widgets
              </div>
            </Link>
          ))}
        </div>
      )}
    </Layout>
  );
}

