"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Layout, { Icons } from "../../../../../components/Layout";
import { useAuth } from "../../../../../contexts/AuthContext";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export default function DashboardPermissionsPage({ params }) {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  
  const [dashboardId, setDashboardId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [accessDenied, setAccessDenied] = useState(false);
  
  // Dashboard info
  const [dashboardName, setDashboardName] = useState("");
  
  // Permissions data
  const [roles, setRoles] = useState([]);
  const [dashboardPermissions, setDashboardPermissions] = useState([]);
  const [widgetPermissions, setWidgetPermissions] = useState([]);
  const [widgets, setWidgets] = useState([]);
  
  // Saving state
  const [savingRole, setSavingRole] = useState(null);
  const [savingWidget, setSavingWidget] = useState(null);
  const [saveError, setSaveError] = useState(null);
  
  // Sync state
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState(null);
  const [syncSuccess, setSyncSuccess] = useState(false);
  
  // Active tab
  const [activeTab, setActiveTab] = useState("dashboard");

  // Extract dashboard ID from params
  useEffect(() => {
    if (params && typeof params.then === "function") {
      params.then((p) => setDashboardId(p.dashboardId));
    } else if (params && params.dashboardId) {
      setDashboardId(params.dashboardId);
    }
  }, [params]);

  // Load permissions data
  useEffect(() => {
    if (!dashboardId || authLoading) return;
    loadPermissions();
  }, [dashboardId, authLoading]);

  async function loadPermissions() {
    setLoading(true);
    setError(null);
    setAccessDenied(false);

    try {
      // First, try to load roles from /api/roles (doesn't require tenant auth)
      // Fallback to /api/tenant/roles if that fails
      let rolesData = [];
      try {
        // Try /api/roles first (more lenient)
        const rolesRes = await fetch(`${API_BASE}/api/roles`, {
          credentials: "include",
        });
        if (rolesRes.ok) {
          const data = await rolesRes.json();
          rolesData = data.roles || data || [];
        } else {
          // Fallback to /api/tenant/roles
          const tenantRolesRes = await fetch(`${API_BASE}/api/tenant/roles`, {
            credentials: "include",
            headers: {
              "Authorization": `Bearer ${localStorage.getItem("authToken")}`
            }
          });
          if (tenantRolesRes.ok) {
            const data = await tenantRolesRes.json();
            rolesData = data.roles || data || [];
          } else if (tenantRolesRes.status === 404 || tenantRolesRes.status === 401) {
            // Endpoint not available or not authenticated - roles will come from permissions endpoint
            console.warn("⚠️ Role management endpoints not available. Roles will be loaded from permissions endpoint.");
            rolesData = [];
          }
        }
      } catch (err) {
        console.error("Error loading roles:", err.message);
        // Continue - roles will be loaded from permissions endpoint
      }
      
      // Now load dashboard-specific permissions
      const res = await fetch(`${API_BASE}/api/dashboards/${dashboardId}/permissions`, {
        credentials: "include",
      });

      if (res.status === 403) {
        setAccessDenied(true);
        return;
      }

      if (res.status === 401) {
        router.push("/");
        return;
      }

      if (res.status === 404) {
        // Endpoint doesn't exist yet - show helpful message
        setError("RBAC_NOT_IMPLEMENTED");
        setRoles(rolesData);
        // Still try to load dashboard name and widgets from existing endpoints
        try {
          const dashRes = await fetch(`${API_BASE}/api/dashboards/${dashboardId}`);
          if (dashRes.ok) {
            const dashData = await dashRes.json();
            setDashboardName(dashData.name || `Dashboard ${dashboardId}`);
          }
          const widgetsRes = await fetch(`${API_BASE}/api/dashboards/${dashboardId}/widgets`);
          if (widgetsRes.ok) {
            const widgetsData = await widgetsRes.json();
            // Handle both array response and {widgets: [...]} response
            const widgetsList = Array.isArray(widgetsData) 
              ? widgetsData 
              : (widgetsData.widgets || []);
            // Convert to expected format: {id, title}
            const formattedWidgets = widgetsList.map(w => ({
              id: String(w.id || w.widget_id || w.id),
              title: w.title || w.name || `Widget ${w.id || w.widget_id}`
            }));
            setWidgets(formattedWidgets);
          }
        } catch {
          // Ignore errors from fallback requests
        }
        return;
      }

      if (!res.ok) {
        const text = await res.text();
        // Check if it's an HTML error page
        if (text.includes("<!doctype html>") || text.includes("<html")) {
          setError("RBAC_NOT_IMPLEMENTED");
          setRoles(rolesData);
          return;
        }
        throw new Error(`Error ${res.status}: ${text}`);
      }

      const data = await res.json();
      
      // Merge roles from admin/roles with roles from permissions endpoint
      // Prioritize admin roles (with full permissions data), but include any
      // additional roles from the permissions endpoint
      const permRoles = data.roles || [];
      
      // Create a map of admin roles by name for quick lookup
      const adminRolesMap = new Map(rolesData.map(r => [r.name, r]));
      
      // Build merged roles list:
      // 1. Start with all roles that have dashboard permissions
      // 2. Enrich with permissions data from admin roles if available
      // 3. Mark roles with hasFullPermissions if we have global permission data
      const mergedRoles = permRoles.map(permRole => {
        const roleName = typeof permRole === 'string' ? permRole : permRole.name;
        const adminRole = adminRolesMap.get(roleName);
        if (adminRole) {
          // Merge: use admin role data (has permissions) but keep permRole extras
          return { ...permRole, ...adminRole, hasFullPermissions: true };
        }
        // No matching admin role - this is a dashboard-specific role (e.g., external)
        // Mark it so we don't disable its checkboxes
        return { ...permRole, hasFullPermissions: false };
      });
      
      // Also add any admin roles that don't have dashboard permissions yet
      rolesData.forEach(adminRole => {
        const exists = mergedRoles.some(r => r.name === adminRole.name);
        if (!exists) {
          mergedRoles.push({ ...adminRole, hasFullPermissions: true });
        }
      });
      
      setRoles(mergedRoles);
      setDashboardPermissions(data.dashboardPermissions || []);
      setWidgetPermissions(data.widgetPermissions || []);
      
      // Set widgets - if empty, try to load from widgets endpoint as fallback
      const widgetsFromPerms = data.widgets || [];
      if (widgetsFromPerms.length === 0) {
        // Try to load widgets from the widgets endpoint
        try {
          const widgetsRes = await fetch(`${API_BASE}/api/dashboards/${dashboardId}/widgets`, {
            credentials: "include",
          });
          if (widgetsRes.ok) {
            const widgetsData = await widgetsRes.json();
            // Handle both array response and {widgets: [...]} response
            const widgetsList = Array.isArray(widgetsData) 
              ? widgetsData 
              : (widgetsData.widgets || []);
            
            // Convert to expected format: {id, title}
            const formattedWidgets = widgetsList.map(w => ({
              id: String(w.id || w.widget_id || w.id),
              title: w.title || w.name || `Widget ${w.id || w.widget_id}`
            }));
            
            console.log("Loaded widgets from widgets endpoint:", formattedWidgets);
            setWidgets(formattedWidgets);
          } else {
            console.warn("Failed to load widgets, status:", widgetsRes.status);
            setWidgets([]);
          }
        } catch (err) {
          console.error("Failed to load widgets:", err);
          setWidgets([]);
        }
      } else {
        console.log("Using widgets from permissions endpoint:", widgetsFromPerms);
        setWidgets(widgetsFromPerms);
      }
      
      setDashboardName(data.dashboardName || data.name || `Dashboard ${dashboardId}`);
    } catch (err) {
      // Check for network errors or HTML responses
      if (err.message?.includes("<!doctype") || err.message?.includes("<html")) {
        setError("RBAC_NOT_IMPLEMENTED");
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  }
  
  // Check if a role has a global permission
  function roleHasGlobalPermission(role, permission) {
    return role.permissions?.includes(permission) || false;
  }

  // Get dashboard permission for a role
  function getDashboardPermission(roleName) {
    const perm = dashboardPermissions.find((p) => p.roleName === roleName);
    return perm || { roleName, canView: false, canEdit: false, canManage: false };
  }

  // Get widget permission for a role
  function getWidgetPermission(widgetId, roleName) {
    const perm = widgetPermissions.find((p) => p.widgetId === widgetId && p.roleName === roleName);
    return perm || { widgetId, roleName, canView: false, canEdit: false };
  }

  // Update dashboard permission
  async function updateDashboardPermission(roleName, field, value) {
    setSavingRole(roleName);
    setSaveError(null);

    // Update local state optimistically
    const currentPerm = getDashboardPermission(roleName);
    const newPerm = { ...currentPerm, [field]: value };

    setDashboardPermissions((prev) => {
      const existing = prev.findIndex((p) => p.roleName === roleName);
      if (existing >= 0) {
        const updated = [...prev];
        updated[existing] = newPerm;
        return updated;
      }
      return [...prev, newPerm];
    });

    try {
      const res = await fetch(`${API_BASE}/api/dashboards/${dashboardId}/permissions/roles`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          roleName,
          canView: newPerm.canView,
          canEdit: newPerm.canEdit,
          canManage: newPerm.canManage,
        }),
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(text);
      }
    } catch (err) {
      // Revert on error
      setSaveError(`Failed to update permission: ${err.message}`);
      setDashboardPermissions((prev) => {
        const existing = prev.findIndex((p) => p.roleName === roleName);
        if (existing >= 0) {
          const updated = [...prev];
          updated[existing] = currentPerm;
          return updated;
        }
        return prev;
      });
    } finally {
      setSavingRole(null);
    }
  }

  // Update widget permission
  async function updateWidgetPermission(widgetId, roleName, field, value) {
    const key = `${widgetId}-${roleName}`;
    setSavingWidget(key);
    setSaveError(null);

    // Update local state optimistically
    const currentPerm = getWidgetPermission(widgetId, roleName);
    const newPerm = { ...currentPerm, [field]: value };

    setWidgetPermissions((prev) => {
      const existing = prev.findIndex((p) => p.widgetId === widgetId && p.roleName === roleName);
      if (existing >= 0) {
        const updated = [...prev];
        updated[existing] = newPerm;
        return updated;
      }
      return [...prev, newPerm];
    });

    try {
      const token = localStorage.getItem("authToken");
      const headers = {
        "Content-Type": "application/json",
      };
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
      
      const res = await fetch(`${API_BASE}/api/widgets/${widgetId}/permissions/roles`, {
        method: "POST",
        headers,
        credentials: "include",
        body: JSON.stringify({
          roleName,
          canView: newPerm.canView,
          canEdit: newPerm.canEdit,
        }),
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(text);
      }
    } catch (err) {
      // Revert on error
      setSaveError(`Failed to update widget permission: ${err.message}`);
      setWidgetPermissions((prev) => {
        const existing = prev.findIndex((p) => p.widgetId === widgetId && p.roleName === roleName);
        if (existing >= 0) {
          const updated = [...prev];
          updated[existing] = currentPerm;
          return updated;
        }
        return prev;
      });
    } finally {
      setSavingWidget(null);
    }
  }

  // Sync roles from external app
  async function syncRoles() {
    setSyncing(true);
    setSyncError(null);
    setSyncSuccess(false);

    try {
      const res = await fetch(`${API_BASE}/api/roles/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({}), // Backend may require specific payload
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ error: "Unknown error" }));
        // If it's an authentication error, show a helpful message
        if (res.status === 401) {
          setSyncError("Authentication required. Please log in to sync roles.");
        } else {
          setSyncError(errorData.message || errorData.error || "Failed to sync roles");
      }
        return;
      }

      const data = await res.json();
      setSyncSuccess(true);
      // Reload permissions to get new roles
      await loadPermissions();
      
      setTimeout(() => setSyncSuccess(false), 3000);
    } catch (err) {
      // Handle JSON parse errors
      try {
        const errorData = JSON.parse(err.message);
        setSyncError(errorData.message || errorData.error || "Failed to sync roles");
      } catch {
        setSyncError(err.message || "Failed to sync roles");
      }
    } finally {
      setSyncing(false);
    }
  }

  // Permission checkbox component
  function PermCheckbox({ checked, onChange, disabled, saving, title }) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center" }} title={title}>
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          disabled={disabled || saving}
          style={{ 
            cursor: disabled ? "not-allowed" : "pointer",
            opacity: disabled ? 0.4 : 1,
          }}
        />
        {saving && (
          <span style={{ marginLeft: "4px", fontSize: "10px", color: "var(--text-tertiary)" }}>...</span>
        )}
      </div>
    );
  }

  if (loading || authLoading) {
    return (
      <Layout activeSection="dashboards">
        <div className="empty-state">
          <p>Loading permissions...</p>
        </div>
      </Layout>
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
          <div className="empty-description">You don't have permission to manage this dashboard</div>
          <button
            className="btn btn-primary"
            style={{ marginTop: "16px" }}
            onClick={() => router.push(`/dashboards/${dashboardId}`)}
          >
            Back to Dashboard
          </button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout activeSection="dashboards">
      <div className="page-header">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "4px" }}>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => router.push(`/dashboards/${dashboardId}`)}
                style={{ padding: "4px 8px" }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                  <path d="M19 12H5M12 19l-7-7 7-7" />
                </svg>
              </button>
              <h1 className="page-title">Permissions: {dashboardName}</h1>
            </div>
            <p className="page-subtitle">Configure role-based access for this dashboard and its widgets</p>
          </div>
          <div className="action-group" style={{ flexWrap: "wrap" }}>
            <Link href="/admin/roles" className="btn btn-secondary">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
              Manage Roles
            </Link>
            <button className="btn btn-secondary" onClick={syncRoles} disabled={syncing}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                <path d="M23 4v6h-6M1 20v-6h6" />
                <path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15" />
              </svg>
              {syncing ? "Syncing..." : "Sync Roles"}
            </button>
          </div>
        </div>
      </div>

      {/* Permission Levels Explanation */}
      <div style={{
        padding: "16px",
        background: "var(--bg-tertiary)",
        border: "1px solid var(--border-subtle)",
        borderRadius: "var(--radius-lg)",
        marginBottom: "20px",
        fontSize: "13px",
      }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: "12px" }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-blue)" strokeWidth="2" width="20" height="20" style={{ flexShrink: 0, marginTop: "2px" }}>
            <circle cx="12" cy="12" r="10" />
            <path d="M12 16v-4M12 8h.01" />
          </svg>
          <div>
            <div style={{ fontWeight: "600", marginBottom: "4px" }}>Two-Level Permission System</div>
            <div style={{ color: "var(--text-secondary)", lineHeight: 1.6 }}>
              <strong>Global Permissions</strong> (configured in <Link href="/admin/roles" style={{ color: "var(--accent-blue)" }}>Role Management</Link>): Define what actions a role can do across the system (e.g., can view any dashboard).
              <br />
              <strong>Resource Permissions</strong> (configured below): Define which specific dashboards each role can access.
              <br />
              <em style={{ color: "var(--text-tertiary)" }}>Both must be enabled for access. Checkboxes are disabled if the role lacks global permission.</em>
            </div>
          </div>
        </div>
      </div>

      {error === "RBAC_NOT_IMPLEMENTED" && (
        <div
          style={{
            padding: "24px",
            background: "rgba(245, 158, 11, 0.1)",
            border: "1px solid rgba(245, 158, 11, 0.2)",
            borderRadius: "var(--radius-lg)",
            marginBottom: "20px",
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", gap: "16px" }}>
            <div style={{ 
              width: "48px", 
              height: "48px", 
              background: "rgba(245, 158, 11, 0.2)", 
              borderRadius: "var(--radius-md)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0
            }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-amber)" strokeWidth="2" width="24" height="24">
                <path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div>
              <h3 style={{ color: "var(--accent-amber)", fontSize: "16px", fontWeight: "600", marginBottom: "8px" }}>
                RBAC Endpoints Not Available
              </h3>
              <p style={{ color: "var(--text-secondary)", fontSize: "13px", lineHeight: "1.6", marginBottom: "12px" }}>
                The backend permission management endpoints are not implemented yet. 
                To enable this feature, the backend needs to implement:
              </p>
              <ul style={{ color: "var(--text-tertiary)", fontSize: "12px", marginLeft: "16px", lineHeight: "1.8" }}>
                <li><code style={{ background: "var(--bg-tertiary)", padding: "2px 6px", borderRadius: "4px" }}>GET /api/dashboards/:id/permissions</code></li>
                <li><code style={{ background: "var(--bg-tertiary)", padding: "2px 6px", borderRadius: "4px" }}>POST /api/dashboards/:id/permissions/roles</code></li>
                <li><code style={{ background: "var(--bg-tertiary)", padding: "2px 6px", borderRadius: "4px" }}>POST /api/widgets/:id/permissions/roles</code></li>
                <li><code style={{ background: "var(--bg-tertiary)", padding: "2px 6px", borderRadius: "4px" }}>POST /api/roles/import</code></li>
              </ul>
              <p style={{ color: "var(--text-tertiary)", fontSize: "12px", marginTop: "12px" }}>
                Once implemented, this panel will allow you to configure role-based access control.
              </p>
            </div>
          </div>
        </div>
      )}

      {error && error !== "RBAC_NOT_IMPLEMENTED" && (
        <div
          style={{
            padding: "16px",
            background: "rgba(239, 68, 68, 0.1)",
            border: "1px solid rgba(239, 68, 68, 0.2)",
            borderRadius: "var(--radius-lg)",
            color: "var(--accent-red)",
            marginBottom: "20px",
          }}
        >
          <strong>Error:</strong> {error}
        </div>
      )}

      {saveError && (
        <div
          style={{
            padding: "12px 16px",
            background: "rgba(239, 68, 68, 0.1)",
            border: "1px solid rgba(239, 68, 68, 0.2)",
            borderRadius: "var(--radius-md)",
            color: "var(--accent-red)",
            marginBottom: "16px",
            fontSize: "13px",
          }}
        >
          {saveError}
        </div>
      )}

      {syncError && (
        <div
          style={{
            padding: "12px 16px",
            background: "rgba(239, 68, 68, 0.1)",
            border: "1px solid rgba(239, 68, 68, 0.2)",
            borderRadius: "var(--radius-md)",
            color: "var(--accent-red)",
            marginBottom: "16px",
            fontSize: "13px",
          }}
        >
          Sync failed: {syncError}
        </div>
      )}

      {syncSuccess && (
        <div
          style={{
            padding: "12px 16px",
            background: "rgba(16, 185, 129, 0.1)",
            border: "1px solid rgba(16, 185, 129, 0.2)",
            borderRadius: "var(--radius-md)",
            color: "var(--accent-green)",
            marginBottom: "16px",
            fontSize: "13px",
          }}
        >
          Roles synced successfully!
        </div>
      )}

      {/* Dashboard vs Roles Matrix - only show when RBAC is implemented */}
      {error !== "RBAC_NOT_IMPLEMENTED" && (
      <div className="card" style={{ marginBottom: "24px" }}>
        <div className="card-header">
          <span className="card-title">Dashboard Permissions by Role</span>
          <span style={{ fontSize: "12px", color: "var(--text-tertiary)" }}>
            {roles.length} role{roles.length !== 1 ? "s" : ""}
          </span>
        </div>
        <div className="card-body" style={{ padding: 0, overflow: "auto" }}>
          {roles.length === 0 ? (
            <div style={{ padding: "24px", textAlign: "center", color: "var(--text-tertiary)" }}>
              No roles available. Click "Sync Roles from App" to import roles.
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: "180px" }}>Role</th>
                  <th style={{ textAlign: "center", width: "140px" }}>Global Permissions</th>
                  <th style={{ textAlign: "center", width: "80px" }}>View</th>
                  <th style={{ textAlign: "center", width: "80px" }}>Edit</th>
                  <th style={{ textAlign: "center", width: "80px" }}>Manage</th>
                </tr>
              </thead>
              <tbody>
                {roles.map((role) => {
                  const roleName = typeof role === "string" ? role : role.name;
                  const roleObj = typeof role === "object" ? role : { name: role, permissions: [] };
                  const perm = getDashboardPermission(roleName);
                  const isSaving = savingRole === roleName;
                  
                  // Check global permissions from the role
                  const hasGlobalView = roleHasGlobalPermission(roleObj, "dashboard.view");
                  const hasGlobalEdit = roleHasGlobalPermission(roleObj, "dashboard.edit");
                  const hasGlobalCreate = roleHasGlobalPermission(roleObj, "dashboard.create");
                  
                  // For external/imported roles without full permission data, allow all actions
                  // Only restrict checkboxes for roles we have full permission data for
                  const hasFullPerms = roleObj.hasFullPermissions !== false;
                  const isExternal = roleObj.origin === "external";
                  
                  // Enable checkboxes for external roles or roles with global permissions
                  const canEditView = isExternal || !hasFullPerms || hasGlobalView;
                  const canEditEdit = isExternal || !hasFullPerms || hasGlobalEdit;

                  return (
                    <tr key={roleName}>
                      <td className="name-cell">
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          {roleName}
                          {roleObj.is_system && (
                            <span style={{ fontSize: "10px", padding: "1px 4px", background: "rgba(99, 102, 241, 0.1)", color: "var(--accent-blue)", borderRadius: "4px" }}>System</span>
                          )}
                          {isExternal && (
                            <span style={{ fontSize: "10px", padding: "1px 4px", background: "rgba(251, 191, 36, 0.15)", color: "var(--accent-amber)", borderRadius: "4px" }}>External</span>
                          )}
                        </div>
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <div style={{ display: "flex", gap: "4px", justifyContent: "center", flexWrap: "wrap" }}>
                          {isExternal ? (
                            <span style={{ fontSize: "10px", padding: "2px 6px", borderRadius: "8px", background: "rgba(251, 191, 36, 0.15)", color: "var(--accent-amber)" }}>managed externally</span>
                          ) : (
                            <>
                              {hasGlobalView && (
                                <span style={{ fontSize: "10px", padding: "2px 6px", borderRadius: "8px", background: "rgba(34, 197, 94, 0.15)", color: "var(--accent-green)" }}>view</span>
                              )}
                              {hasGlobalEdit && (
                                <span style={{ fontSize: "10px", padding: "2px 6px", borderRadius: "8px", background: "rgba(59, 130, 246, 0.15)", color: "var(--accent-blue)" }}>edit</span>
                              )}
                              {hasGlobalCreate && (
                                <span style={{ fontSize: "10px", padding: "2px 6px", borderRadius: "8px", background: "rgba(139, 92, 246, 0.15)", color: "var(--accent-purple)" }}>create</span>
                              )}
                              {!hasGlobalView && !hasGlobalEdit && !hasGlobalCreate && (
                                <span style={{ fontSize: "10px", color: "var(--text-tertiary)" }}>none</span>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                      <td>
                        <PermCheckbox
                          checked={perm.canView}
                          onChange={(v) => updateDashboardPermission(roleName, "canView", v)}
                          saving={isSaving}
                          disabled={!canEditView}
                          title={!canEditView ? "Role needs 'dashboard.view' global permission" : ""}
                        />
                      </td>
                      <td>
                        <PermCheckbox
                          checked={perm.canEdit}
                          onChange={(v) => updateDashboardPermission(roleName, "canEdit", v)}
                          saving={isSaving}
                          disabled={!canEditEdit}
                          title={!canEditEdit ? "Role needs 'dashboard.edit' global permission" : ""}
                        />
                      </td>
                      <td>
                        <PermCheckbox
                          checked={perm.canManage}
                          onChange={(v) => updateDashboardPermission(roleName, "canManage", v)}
                          saving={isSaving}
                          disabled={!canEditEdit}
                          title={!canEditEdit ? "Role needs 'dashboard.edit' global permission" : ""}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
      )}

      {/* Widgets vs Roles Matrix - only show when RBAC is implemented */}
      {error !== "RBAC_NOT_IMPLEMENTED" && (
      <div className="card">
        <div className="card-header">
          <span className="card-title">Widget Permissions by Role</span>
          <span style={{ fontSize: "12px", color: "var(--text-tertiary)" }}>
            {widgets.length} widget{widgets.length !== 1 ? "s" : ""}
          </span>
        </div>
        <div className="card-body" style={{ padding: 0, overflow: "auto" }}>
          {widgets.length === 0 ? (
            <div style={{ padding: "24px", textAlign: "center", color: "var(--text-tertiary)" }}>
              No widgets in this dashboard yet.
            </div>
          ) : roles.length === 0 ? (
            <div style={{ padding: "24px", textAlign: "center", color: "var(--text-tertiary)" }}>
              No roles available. Import roles first to configure widget permissions.
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: "200px" }}>Widget</th>
                  {roles.map((role) => {
                    const roleName = typeof role === "string" ? role : role.name;
                    return (
                      <th key={roleName} style={{ textAlign: "center", minWidth: "80px" }}>
                        <div style={{ fontSize: "11px", fontWeight: "500" }}>{roleName}</div>
                        <div style={{ fontSize: "9px", color: "var(--text-tertiary)", marginTop: "2px" }}>
                          View
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {widgets.map((widget) => {
                  const widgetId = widget.id;
                  const widgetTitle = widget.title || `Widget ${widgetId}`;

                  return (
                    <tr key={widgetId}>
                      <td className="name-cell">{widgetTitle}</td>
                      {roles.map((role) => {
                        const roleName = typeof role === "string" ? role : role.name;
                        const perm = getWidgetPermission(widgetId, roleName);
                        const key = `${widgetId}-${roleName}`;
                        const isSaving = savingWidget === key;

                        return (
                          <td key={roleName}>
                            <PermCheckbox
                              checked={perm.canView}
                              onChange={(v) => updateWidgetPermission(widgetId, roleName, "canView", v)}
                              saving={isSaving}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
      )}

      {/* Legend */}
      <div
        style={{
          marginTop: "24px",
          padding: "16px",
          background: "var(--bg-secondary)",
          borderRadius: "var(--radius-lg)",
          fontSize: "12px",
          color: "var(--text-secondary)",
        }}
      >
        <strong style={{ color: "var(--text-primary)" }}>Permission Levels:</strong>
        <ul style={{ margin: "8px 0 0 16px", lineHeight: "1.6" }}>
          <li>
            <strong>View:</strong> Can see the dashboard/widget
          </li>
          <li>
            <strong>Edit:</strong> Can modify widget content and layout
          </li>
          <li>
            <strong>Manage:</strong> Can configure permissions and delete
          </li>
        </ul>
      </div>
    </Layout>
  );
}

