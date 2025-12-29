"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import Layout, { Icons } from "../../../components/Layout";
import { useAuth } from "../../../contexts/AuthContext";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export default function ProjectDetailPage() {
  const router = useRouter();
  const params = useParams();
  const projectId = params.projectId;
  
  const { authFetch, switchProject, isAuthenticated, loading: authLoading } = useAuth();
  
  const [project, setProject] = useState(null);
  const [dataSources, setDataSources] = useState([]);
  const [dashboards, setDashboards] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading) {
      if (!isAuthenticated) router.push("/login");
      else loadProject();
    }
  }, [authLoading, isAuthenticated, projectId]);

  async function loadProject() {
    setLoading(true);
    try {
      const [projRes, dsRes, dashRes] = await Promise.all([
        authFetch(`${API_BASE}/api/projects/${projectId}`),
        authFetch(`${API_BASE}/api/projects/${projectId}/data-sources`),
        authFetch(`${API_BASE}/api/projects/${projectId}/dashboards`),
      ]);
      
      if (projRes.ok) {
        const data = await projRes.json();
        setProject(data.project || data);
        switchProject(projectId);
      }
      if (dsRes.ok) {
        const data = await dsRes.json();
        // Handle both response formats: {data_sources: [...]} or [...]
        setDataSources(Array.isArray(data) ? data : (data.data_sources || []));
      }
      if (dashRes.ok) {
        const data = await dashRes.json();
        // Handle both response formats: {dashboards: [...]} or [...]
        setDashboards(Array.isArray(data) ? data : (data.dashboards || []));
      }
    } catch { }
    finally { setLoading(false); }
  }

  if (authLoading || loading) {
    return <Layout activeSection="projects"><div className="empty-state">Loading project...</div></Layout>;
  }

  if (!project) {
    return <Layout activeSection="projects"><div className="empty-state">Project not found</div></Layout>;
  }

  return (
    <Layout activeSection="projects">
      <div className="page-header">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <Link href="/projects" style={{ color: "var(--text-tertiary)", fontSize: 13 }}>Projects</Link>
              <span style={{ color: "var(--text-tertiary)" }}>/</span>
            </div>
            <h1 className="page-title">{project.name}</h1>
            <p className="page-subtitle">{project.description || "No description"}</p>
          </div>
          <Link href={`/projects/${projectId}/settings`} className="btn btn-secondary">{Icons.settings} Settings</Link>
        </div>
      </div>

      {/* Quick Actions */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginBottom: 32 }}>
        <Link href={`/projects/${projectId}/data-sources/new`} className="card" style={{ padding: 20, textAlign: "center", textDecoration: "none", color: "inherit" }}>
          <div style={{ width: 48, height: 48, background: "linear-gradient(135deg, #10b981, #059669)", borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" width="24" height="24">
              <ellipse cx="12" cy="5" rx="9" ry="3" />
              <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
              <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
            </svg>
          </div>
          <div style={{ fontWeight: 600, marginBottom: 4 }}>Add Data Source</div>
          <div style={{ fontSize: 12, color: "var(--text-tertiary)" }}>Connect to your database</div>
        </Link>
        
        <Link href={`/projects/${projectId}/dashboards/new`} className="card" style={{ padding: 20, textAlign: "center", textDecoration: "none", color: "inherit" }}>
          <div style={{ width: 48, height: 48, background: "linear-gradient(135deg, #3b82f6, #1d4ed8)", borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" width="24" height="24">
              <rect x="3" y="3" width="7" height="9" rx="1" />
              <rect x="14" y="3" width="7" height="5" rx="1" />
              <rect x="14" y="12" width="7" height="9" rx="1" />
              <rect x="3" y="16" width="7" height="5" rx="1" />
            </svg>
          </div>
          <div style={{ fontWeight: 600, marginBottom: 4 }}>Create Dashboard</div>
          <div style={{ fontSize: 12, color: "var(--text-tertiary)" }}>Build visualizations</div>
        </Link>
        
        <Link href={`/projects/${projectId}/query`} className="card" style={{ padding: 20, textAlign: "center", textDecoration: "none", color: "inherit" }}>
          <div style={{ width: 48, height: 48, background: "linear-gradient(135deg, #8b5cf6, #6d28d9)", borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" width="24" height="24">
              <polyline points="16 18 22 12 16 6" />
              <polyline points="8 6 2 12 8 18" />
            </svg>
          </div>
          <div style={{ fontWeight: 600, marginBottom: 4 }}>Query Data</div>
          <div style={{ fontSize: 12, color: "var(--text-tertiary)" }}>Write SQL queries</div>
        </Link>
      </div>

      {/* Data Sources */}
      <div style={{ marginBottom: 32 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h2 style={{ fontSize: 16, fontWeight: 600 }}>Data Sources ({dataSources.length})</h2>
          <Link href={`/projects/${projectId}/data-sources`} style={{ fontSize: 13, color: "var(--accent-blue)" }}>View all</Link>
        </div>
        
        {dataSources.length === 0 ? (
          <div className="card" style={{ padding: 32, textAlign: "center", color: "var(--text-tertiary)" }}>
            No data sources yet. <Link href={`/projects/${projectId}/data-sources/new`} style={{ color: "var(--accent-blue)" }}>Add one</Link>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 16 }}>
            {dataSources.slice(0, 4).map((ds) => (
              <div key={ds.id} className="card" style={{ padding: 16 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div style={{ width: 40, height: 40, background: "var(--bg-tertiary)", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <span style={{ fontSize: 12, fontWeight: 600 }}>{(ds.engine || ds.type || "DS")?.slice(0,2).toUpperCase()}</span>
                  </div>
                  <div>
                    <div style={{ fontWeight: 500 }}>{ds.name}</div>
                    <div style={{ fontSize: 12, color: "var(--text-tertiary)" }}>{ds.engine || ds.type || "Unknown"}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Dashboards */}
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h2 style={{ fontSize: 16, fontWeight: 600 }}>Dashboards ({dashboards.length})</h2>
          <Link href={`/projects/${projectId}/dashboards`} style={{ fontSize: 13, color: "var(--accent-blue)" }}>View all</Link>
        </div>
        
        {dashboards.length === 0 ? (
          <div className="card" style={{ padding: 32, textAlign: "center", color: "var(--text-tertiary)" }}>
            No dashboards yet. <Link href={`/projects/${projectId}/dashboards/new`} style={{ color: "var(--accent-blue)" }}>Create one</Link>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 16 }}>
            {dashboards.slice(0, 4).map((dash) => (
              <Link key={dash.id} href={`/dashboards/${dash.id}`} className="card" style={{ padding: 16, textDecoration: "none", color: "inherit" }}>
                <div style={{ fontWeight: 500, marginBottom: 4 }}>{dash.name || dash.title || "Untitled Dashboard"}</div>
                <div style={{ fontSize: 12, color: "var(--text-tertiary)" }}>{dash.widget_count || 0} widget{dash.widget_count !== 1 ? 's' : ''}</div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}

