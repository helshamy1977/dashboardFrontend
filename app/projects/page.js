"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Layout, { Icons } from "../../components/Layout";
import { useAuth } from "../../contexts/AuthContext";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export default function ProjectsPage() {
  const router = useRouter();
  const { user, tenant, projects, currentProject, switchProject, refreshProjects, authFetch, isAuthenticated, loading: authLoading } = useAuth();
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [projectsList, setProjectsList] = useState([]);
  
  // Modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newProject, setNewProject] = useState({ name: "", description: "" });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState(null);
  
  // Delete modal
  const [deleteModal, setDeleteModal] = useState({ open: false, project: null });
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!authLoading) {
      if (!isAuthenticated) {
        router.push("/login");
      } else {
        loadProjects();
      }
    }
  }, [authLoading, isAuthenticated]);

  async function loadProjects() {
    setLoading(true);
    setError(null);
    
    try {
      const res = await authFetch(`${API_BASE}/api/projects`);
      
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || "Failed to load projects");
      }
      
      const data = await res.json();
      setProjectsList(data.projects || data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function createProject(e) {
    e.preventDefault();
    setCreating(true);
    setCreateError(null);
    
    try {
      const res = await authFetch(`${API_BASE}/api/projects`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newProject),
      });
      
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to create project");
      }
      
      const data = await res.json();
      
      // Close modal and refresh
      setShowCreateModal(false);
      setNewProject({ name: "", description: "" });
      await loadProjects();
      await refreshProjects();
      
      // Navigate to the new project
      router.push(`/projects/${data.project?.id || data.id}`);
    } catch (err) {
      setCreateError(err.message);
    } finally {
      setCreating(false);
    }
  }

  async function deleteProject() {
    if (!deleteModal.project) return;
    setDeleting(true);
    
    try {
      const res = await authFetch(`${API_BASE}/api/projects/${deleteModal.project.id}`, {
        method: "DELETE",
      });
      
      if (!res.ok) {
        throw new Error("Failed to delete project");
      }
      
      setDeleteModal({ open: false, project: null });
      await loadProjects();
      await refreshProjects();
    } catch (err) {
      alert("Error: " + err.message);
    } finally {
      setDeleting(false);
    }
  }

  function selectProject(project) {
    switchProject(project.id);
    router.push(`/projects/${project.id}`);
  }

  if (authLoading || loading) {
    return (
      <Layout activeSection="projects">
        <div className="empty-state">
          <p>Loading projects...</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout activeSection="projects">
      <div className="page-header">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "16px" }}>
          <div>
            <h1 className="page-title">Projects</h1>
            <p className="page-subtitle">
              {tenant?.name ? `${tenant.name} workspace` : "Select a project to get started"}
            </p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
            {Icons.plus}
            New Project
          </button>
        </div>
      </div>

      {error && (
        <div style={{ padding: "16px", background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.2)", borderRadius: "var(--radius-lg)", color: "var(--accent-red)", marginBottom: "20px" }}>
          <strong>Error:</strong> {error}
        </div>
      )}

      {projectsList.length === 0 ? (
        <div className="card" style={{ padding: "60px 40px", textAlign: "center" }}>
          <div style={{ width: "64px", height: "64px", background: "var(--bg-tertiary)", borderRadius: "16px", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 20px" }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="32" height="32" style={{ color: "var(--text-tertiary)" }}>
              <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" />
            </svg>
          </div>
          <h3 style={{ fontSize: "18px", fontWeight: "600", marginBottom: "8px" }}>No projects yet</h3>
          <p style={{ color: "var(--text-secondary)", marginBottom: "24px", maxWidth: "400px", margin: "0 auto 24px" }}>
            Create your first project to start connecting data sources and building dashboards.
          </p>
          <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
            {Icons.plus}
            Create First Project
          </button>
        </div>
      ) : (
        <div className="grid-3" style={{ gap: "20px" }}>
          {projectsList.map((project) => (
            <div 
              key={project.id} 
              className="card" 
              style={{ 
                padding: "20px", 
                cursor: "pointer",
                border: currentProject?.id === project.id ? "2px solid var(--accent-blue)" : undefined,
              }}
              onClick={() => selectProject(project)}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "12px" }}>
                <div style={{ width: "48px", height: "48px", background: "linear-gradient(135deg, var(--accent-blue), var(--accent-purple))", borderRadius: "12px", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" width="24" height="24">
                    <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" />
                  </svg>
                </div>
                <div className="action-group" onClick={(e) => e.stopPropagation()}>
                  <button 
                    className="btn btn-ghost btn-sm" 
                    onClick={() => router.push(`/projects/${project.id}/settings`)}
                    title="Project settings"
                  >
                    {Icons.settings}
                  </button>
                  <button 
                    className="btn btn-ghost btn-sm"
                    onClick={() => setDeleteModal({ open: true, project })}
                    title="Delete project"
                  >
                    {Icons.trash}
                  </button>
                </div>
              </div>
              
              <h3 style={{ fontSize: "16px", fontWeight: "600", marginBottom: "4px" }}>
                {project.name}
                {currentProject?.id === project.id && (
                  <span style={{ marginLeft: "8px", fontSize: "10px", padding: "2px 6px", background: "var(--accent-blue)", color: "white", borderRadius: "4px" }}>
                    ACTIVE
                  </span>
                )}
              </h3>
              <p style={{ fontSize: "13px", color: "var(--text-secondary)", marginBottom: "16px", minHeight: "40px" }}>
                {project.description || "No description"}
              </p>
              
              <div style={{ display: "flex", gap: "16px", fontSize: "12px", color: "var(--text-tertiary)" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                    <ellipse cx="12" cy="5" rx="9" ry="3" />
                    <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
                    <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
                  </svg>
                  {project.data_source_count ?? project.data_sources_count ?? 0} sources
                </span>
                <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                    <rect x="3" y="3" width="7" height="9" rx="1" />
                    <rect x="14" y="3" width="7" height="5" rx="1" />
                    <rect x="14" y="12" width="7" height="9" rx="1" />
                    <rect x="3" y="16" width="7" height="5" rx="1" />
                  </svg>
                  {project.dashboard_count ?? project.dashboards_count ?? 0} dashboards
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Project Modal */}
      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: "18px", fontWeight: "600", marginBottom: "20px" }}>
              Create New Project
            </h2>
            
            <form onSubmit={createProject}>
              <div className="form-group">
                <label className="form-label">Project Name *</label>
                <input
                  type="text"
                  className="form-input"
                  value={newProject.name}
                  onChange={(e) => setNewProject({ ...newProject, name: e.target.value })}
                  placeholder="e.g., Sales Analytics"
                  required
                  autoFocus
                />
              </div>
              
              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea
                  className="form-textarea"
                  value={newProject.description}
                  onChange={(e) => setNewProject({ ...newProject, description: e.target.value })}
                  placeholder="What is this project for?"
                  rows={3}
                />
              </div>
              
              {createError && (
                <div style={{ padding: "12px", background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.2)", borderRadius: "var(--radius-md)", color: "var(--accent-red)", fontSize: "13px", marginBottom: "16px" }}>
                  {createError}
                </div>
              )}
              
              <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end", marginTop: "24px" }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreateModal(false)} disabled={creating}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={creating}>
                  {creating ? "Creating..." : "Create Project"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteModal.open && (
        <div className="modal-overlay" onClick={() => setDeleteModal({ open: false, project: null })}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: "18px", marginBottom: "12px", color: "var(--accent-red)" }}>Delete Project?</h2>
            <p style={{ marginBottom: "16px", color: "var(--text-secondary)" }}>
              Are you sure you want to delete <strong>"{deleteModal.project?.name}"</strong>?
              <br /><br />
              This will permanently delete all data sources, dashboards, and queries in this project.
            </p>
            <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
              <button className="btn btn-secondary" onClick={() => setDeleteModal({ open: false, project: null })} disabled={deleting}>
                Cancel
              </button>
              <button className="btn btn-danger" onClick={deleteProject} disabled={deleting}>
                {deleting ? "Deleting..." : "Delete Project"}
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}

