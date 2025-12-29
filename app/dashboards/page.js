"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Layout, { Icons } from "../../components/Layout";
import { useAuth } from "../../contexts/AuthContext";
import { canCreateDashboard, canDeleteDashboard } from "../../utils/permissions";

export default function DashboardsList() {
  const router = useRouter();
  const { user, loading: authLoading, isAuthenticated, authFetch } = useAuth();
  const [dashboards, setDashboards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [accessDenied, setAccessDenied] = useState(false);

  // Create new dashboard state
  const [newDashboardName, setNewDashboardName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState(null);

  // Delete dashboard state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [dashboardToDelete, setDashboardToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  useEffect(() => {
    if (!authLoading) {
      loadDashboards();
    }
  }, [authLoading]);

  async function loadDashboards() {
    setLoading(true);
    setError(null);
    setAccessDenied(false);

    // Use legacy endpoint directly (the working one)
    // When backend implements RBAC, we can switch to /api/dashboards
    try {
      const res = await fetch("http://127.0.0.1:8000/api/projects/1/dashboards", {
        credentials: "include",
      });

      if (res.status === 403) {
        setAccessDenied(true);
        return;
      }

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Error ${res.status}: ${text}`);
      }

      const data = await res.json();
      // Handle both response formats: { dashboards: [...] } or [...]
      const dashboardList = data.dashboards || data;
      
      // Add default permissions (full access for now, backend will override when RBAC is ready)
      const enhancedDashboards = dashboardList.map((d) => ({
        ...d,
        effectivePermissions: d.effectivePermissions || {
          canView: true,
          canEdit: true,
          canManage: true,
        },
      }));
      
      setDashboards(enhancedDashboards);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function createDashboard() {
    if (!newDashboardName.trim()) {
      setCreateError("Dashboard name is required");
      return;
    }

    setCreating(true);
    setCreateError(null);
    try {
      const res = await authFetch("http://127.0.0.1:8000/api/projects/1/dashboards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newDashboardName.trim() }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Error ${res.status}: ${text}`);
      }
      const newDashboard = await res.json();
      setNewDashboardName("");
      loadDashboards();
      router.push(`/dashboards/${newDashboard.id}`);
    } catch (err) {
      setCreateError(err.message);
    } finally {
      setCreating(false);
    }
  }

  function openDeleteModal(dashboard, e) {
    e.stopPropagation();
    setDashboardToDelete(dashboard);
    setDeleteError(null);
    setDeleteModalOpen(true);
  }

  async function deleteDashboard() {
    if (!dashboardToDelete) return;
    
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`http://127.0.0.1:8000/api/dashboards/${dashboardToDelete.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      
      if (res.status === 404) {
        throw new Error("Dashboard not found or already deleted");
      }
      
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Error ${res.status}: ${text}`);
      }
      
      setDeleteModalOpen(false);
      setDashboardToDelete(null);
      loadDashboards();
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleting(false);
    }
  }

  // Permission badge component
  function PermissionBadge({ type }) {
    const styles = {
      admin: {
        background: "rgba(139, 92, 246, 0.15)",
        color: "var(--accent-purple)",
        border: "1px solid rgba(139, 92, 246, 0.3)",
      },
      edit: {
        background: "rgba(59, 130, 246, 0.15)",
        color: "var(--accent-blue)",
        border: "1px solid rgba(59, 130, 246, 0.3)",
      },
      view: {
        background: "rgba(16, 185, 129, 0.15)",
        color: "var(--accent-green)",
        border: "1px solid rgba(16, 185, 129, 0.3)",
      },
    };

    const labels = {
      admin: "Admin",
      edit: "Editable",
      view: "View Only",
    };

    return (
      <span
        style={{
          ...styles[type],
          padding: "2px 8px",
          borderRadius: "12px",
          fontSize: "10px",
          fontWeight: "600",
          textTransform: "uppercase",
          letterSpacing: "0.5px",
        }}
      >
        {labels[type]}
      </span>
    );
  }

  if (accessDenied) {
    return (
      <Layout activeSection="dashboards">
        <div className="empty-state">
          <div className="empty-icon" style={{ color: "var(--accent-red)" }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="48" height="48">
              <circle cx="12" cy="12" r="10" />
              <path d="M15 9l-6 6M9 9l6 6" />
            </svg>
          </div>
          <div className="empty-title">Access Denied</div>
          <div className="empty-description">You don't have permission to view dashboards</div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout activeSection="dashboards">
      <div className="page-header">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <h1 className="page-title">Dashboards</h1>
            <p className="page-subtitle">
              Manage and organize your data visualizations
              {user && <span style={{ marginLeft: "8px", opacity: 0.7 }}>({user.email || user.name || "User"})</span>}
            </p>
          </div>
        </div>
      </div>

      {/* Search and Create */}
      {canCreateDashboard(user) && (
        <div style={{ display: "flex", gap: "12px", marginBottom: "24px", alignItems: "center" }}>
          <div style={{ flex: "1 1 200px", minWidth: 0 }}>
            <input
              type="text"
              className="form-input"
              value={newDashboardName}
              onChange={(e) => {
                setNewDashboardName(e.target.value);
                setCreateError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && newDashboardName.trim()) {
                  e.preventDefault();
                  createDashboard();
                }
              }}
              placeholder="Search dashboards or type name to create..."
              style={{ width: "100%" }}
            />
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={createDashboard}
            disabled={creating || !newDashboardName.trim()}
          >
            {Icons.plus}
            {creating ? "Creating..." : "Create Dashboard"}
          </button>
        </div>
      )}
      {createError && (
        <div style={{ 
          padding: 12, 
          background: "var(--bg-danger)", 
          color: "var(--text-danger)", 
          borderRadius: 8, 
          marginBottom: 16 
        }}>
          {createError}
        </div>
      )}

      {/* Dashboards List */}
      {(loading || authLoading) && (
        <div className="empty-state">
          <p>Loading dashboards...</p>
        </div>
      )}

      {error && (
        <div
          style={{
            padding: "16px",
            background: "rgba(239, 68, 68, 0.1)",
            border: "1px solid rgba(239, 68, 68, 0.2)",
            borderRadius: "var(--radius-lg)",
            color: "var(--accent-red)",
          }}
        >
          <strong>Error:</strong> {error}
        </div>
      )}

      {!loading && !authLoading && !error && dashboards.length === 0 && (
        <div className="empty-state">
          <div className="empty-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="48" height="48">
              <rect x="3" y="3" width="7" height="9" rx="1" />
              <rect x="14" y="3" width="7" height="5" rx="1" />
              <rect x="14" y="12" width="7" height="9" rx="1" />
              <rect x="3" y="16" width="7" height="5" rx="1" />
            </svg>
          </div>
          <div className="empty-title">No dashboards yet</div>
          <div className="empty-description">Create your first dashboard above to get started</div>
        </div>
      )}

      {!loading && !authLoading && !error && dashboards.length > 0 && (
        <div className="grid-3">
          {dashboards.map((dashboard) => {
            const permissions = dashboard.effectivePermissions || {};
            const canManage = permissions.canManage;
            const canEdit = permissions.canEdit;

            return (
              <div
                key={dashboard.id}
                className="card"
                onClick={() => router.push(`/dashboards/${dashboard.id}`)}
                style={{ cursor: "pointer", transition: "all var(--transition-fast)" }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = "var(--accent-blue)";
                  e.currentTarget.style.transform = "translateY(-2px)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = "var(--border-subtle)";
                  e.currentTarget.style.transform = "translateY(0)";
                }}
              >
                <div className="card-body">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      marginBottom: "16px",
                    }}
                  >
                    <div
                      style={{
                        width: "48px",
                        height: "48px",
                        background: "linear-gradient(135deg, var(--accent-blue), var(--accent-purple))",
                        borderRadius: "var(--radius-md)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" width="24" height="24">
                        <rect x="3" y="3" width="7" height="9" rx="1" />
                        <rect x="14" y="3" width="7" height="5" rx="1" />
                        <rect x="14" y="12" width="7" height="9" rx="1" />
                        <rect x="3" y="16" width="7" height="5" rx="1" />
                      </svg>
                    </div>
                    {/* Permission badges */}
                    <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                      {canManage && <PermissionBadge type="admin" />}
                      {canEdit && !canManage && <PermissionBadge type="edit" />}
                      {!canEdit && !canManage && <PermissionBadge type="view" />}
                    </div>
                  </div>
                  <h3
                    style={{
                      fontSize: "16px",
                      fontWeight: "600",
                      marginBottom: "4px",
                      color: "var(--text-primary)",
                    }}
                  >
                    {dashboard.name}
                  </h3>
                  {dashboard.description && (
                    <p
                      style={{
                        fontSize: "13px",
                        color: "var(--text-secondary)",
                        marginBottom: "8px",
                        lineHeight: "1.4",
                      }}
                    >
                      {dashboard.description}
                    </p>
                  )}
                  <p style={{ fontSize: "11px", color: "var(--text-tertiary)", marginBottom: "12px" }}>
                    ID: {dashboard.id}
                  </p>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      fontSize: "12px",
                    }}
                  >
                    <span style={{ color: "var(--accent-blue)", display: "flex", alignItems: "center", gap: "6px" }}>
                      Open dashboard
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                        <path d="M5 12h14M12 5l7 7-7 7" />
                      </svg>
                    </span>
                    <div style={{ display: "flex", gap: "4px" }}>
                      {canManage && (
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            router.push(`/admin/dashboards/${dashboard.id}/permissions`);
                          }}
                          style={{ padding: "4px 8px", fontSize: "11px" }}
                        >
                          Permissions
                        </button>
                      )}
                      {canDeleteDashboard(user) && canManage && (
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => openDeleteModal(dashboard, e)}
                          style={{ 
                            padding: "4px 8px", 
                            fontSize: "11px",
                            color: "var(--accent-red)",
                          }}
                          title="Delete dashboard"
                        >
                          {Icons.trash}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Delete Dashboard Modal */}
      {deleteModalOpen && dashboardToDelete && (
        <div 
          style={{ 
            position: "fixed", 
            top: 0, 
            left: 0, 
            right: 0, 
            bottom: 0, 
            background: "rgba(0,0,0,0.6)", 
            display: "flex", 
            alignItems: "center", 
            justifyContent: "center", 
            zIndex: 1000 
          }} 
          onClick={() => setDeleteModalOpen(false)}
        >
          <div 
            className="card" 
            style={{ width: "450px", maxWidth: "90vw" }} 
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-header">
              <span className="card-title" style={{ color: "var(--accent-red)" }}>
                Delete Dashboard
              </span>
              <button 
                className="widget-action-btn" 
                onClick={() => setDeleteModalOpen(false)}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="card-body">
              <div style={{ 
                padding: "16px", 
                background: "rgba(239, 68, 68, 0.1)", 
                borderRadius: "8px", 
                marginBottom: "16px",
                border: "1px solid rgba(239, 68, 68, 0.2)"
              }}>
                <p style={{ fontSize: "14px", color: "var(--text-primary)", marginBottom: "8px" }}>
                  Are you sure you want to delete <strong>{dashboardToDelete.name}</strong>?
                </p>
                <p style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
                  This action cannot be undone. All widgets in this dashboard will be permanently deleted.
                </p>
              </div>

              {deleteError && (
                <div style={{ 
                  padding: "12px", 
                  background: "rgba(239, 68, 68, 0.1)", 
                  borderRadius: "6px", 
                  marginBottom: "16px",
                  color: "var(--accent-red)",
                  fontSize: "13px"
                }}>
                  {deleteError}
                </div>
              )}

              <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
                <button 
                  className="btn btn-ghost" 
                  onClick={() => setDeleteModalOpen(false)}
                  disabled={deleting}
                >
                  Cancel
                </button>
                <button 
                  className="btn" 
                  onClick={deleteDashboard}
                  disabled={deleting}
                  style={{ 
                    background: "var(--accent-red)", 
                    color: "white",
                    display: "flex",
                    alignItems: "center",
                    gap: "6px"
                  }}
                >
                  {Icons.trash}
                  {deleting ? "Deleting..." : "Delete Dashboard"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
