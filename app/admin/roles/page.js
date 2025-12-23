"use client";

import { useEffect, useState } from "react";
import Layout, { Icons } from "../../../components/Layout";
import { useAuth } from "../../../contexts/AuthContext";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

// Define all available permissions
const PERMISSION_CATEGORIES = {
  dashboards: {
    label: "Dashboards",
    permissions: [
      { key: "dashboard.view", label: "View dashboards", description: "Can view existing dashboards" },
      { key: "dashboard.create", label: "Create dashboards", description: "Can create new dashboards" },
      { key: "dashboard.edit", label: "Edit dashboards", description: "Can modify dashboard layout and widgets" },
      { key: "dashboard.delete", label: "Delete dashboards", description: "Can delete dashboards" },
      { key: "dashboard.share", label: "Share dashboards", description: "Can share dashboards with others" },
    ],
  },
  queries: {
    label: "Query Builder",
    permissions: [
      { key: "query.view", label: "View queries", description: "Can view saved queries" },
      { key: "query.create", label: "Create queries", description: "Can create and execute queries" },
      { key: "query.edit", label: "Edit queries", description: "Can modify saved queries" },
      { key: "query.delete", label: "Delete queries", description: "Can delete saved queries" },
      { key: "query.execute_raw", label: "Execute raw SQL", description: "Can write and execute raw SQL queries" },
    ],
  },
  dataSources: {
    label: "Data Sources",
    permissions: [
      { key: "datasource.view", label: "View data sources", description: "Can see data source list and schema" },
      { key: "datasource.create", label: "Create data sources", description: "Can add new data sources" },
      { key: "datasource.edit", label: "Edit data sources", description: "Can modify data source settings" },
      { key: "datasource.delete", label: "Delete data sources", description: "Can remove data sources" },
    ],
  },
  admin: {
    label: "Administration",
    permissions: [
      { key: "admin.users", label: "Manage users", description: "Can create, edit, and delete users" },
      { key: "admin.roles", label: "Manage roles", description: "Can create, edit, and delete roles" },
      { key: "admin.settings", label: "System settings", description: "Can modify system-wide settings" },
      { key: "admin.audit", label: "View audit logs", description: "Can view system audit logs" },
      { key: "admin.api_keys", label: "Manage API keys", description: "Can create and manage API keys" },
    ],
  },
};

export default function AdminRolesPage() {
  const { user, loading: authLoading, isAdmin: checkIsAdmin, authFetch } = useAuth();
  
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Create/Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    permissions: [],
    is_system: false,
  });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  
  // Delete confirmation
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingRole, setDeletingRole] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Check if current user is admin (using AuthContext)
  const isAdmin = checkIsAdmin();

  useEffect(() => {
    if (!authLoading && authFetch) {
      loadRoles();
    }
  }, [authLoading, authFetch]);

  async function loadRoles() {
    if (!authFetch) return; // Wait for auth to be ready
    
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch(`${API_BASE}/api/tenant/roles`);
      
      if (res.status === 401) {
        setError("Unauthorized - Please login as admin");
        return;
      }
      
      if (res.status === 404) {
        setError("Roles endpoint not found. Please check backend configuration.");
        return;
      }
      
      if (!res.ok) {
        const text = await res.text();
        setError(`Failed to load roles: ${text || res.status}`);
        return;
      }
      
      const data = await res.json();
      setRoles(data.roles || data || []);
    } catch (err) {
      setError(`Network error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  function openCreateModal() {
    setEditingRole(null);
    setFormData({
      name: "",
      description: "",
      permissions: [],
      is_system: false,
    });
    setSaveError(null);
    setModalOpen(true);
  }

  function openEditModal(role) {
    setEditingRole(role);
    setFormData({
      name: role.name,
      description: role.description || "",
      permissions: role.permissions || [],
      is_system: role.is_system || false,
    });
    setSaveError(null);
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditingRole(null);
    setSaveError(null);
  }

  function togglePermission(permKey) {
    if (formData.permissions.includes(permKey)) {
      setFormData({ ...formData, permissions: formData.permissions.filter(p => p !== permKey) });
    } else {
      setFormData({ ...formData, permissions: [...formData.permissions, permKey] });
    }
  }

  function toggleCategoryAll(category) {
    const catPerms = PERMISSION_CATEGORIES[category].permissions.map(p => p.key);
    const allSelected = catPerms.every(p => formData.permissions.includes(p));
    
    if (allSelected) {
      // Remove all permissions from this category
      setFormData({ 
        ...formData, 
        permissions: formData.permissions.filter(p => !catPerms.includes(p)) 
      });
    } else {
      // Add all permissions from this category
      const newPerms = [...formData.permissions];
      catPerms.forEach(p => {
        if (!newPerms.includes(p)) newPerms.push(p);
      });
      setFormData({ ...formData, permissions: newPerms });
    }
  }

  async function saveRole(e) {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);

    try {
      const payload = {
        name: formData.name,
        description: formData.description,
        permissions: formData.permissions,
      };

      let res;
      if (editingRole) {
        res = await authFetch(`${API_BASE}/api/tenant/roles/${editingRole.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } else {
        res = await authFetch(`${API_BASE}/api/tenant/roles`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }

      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || `Error ${res.status}`);
      }

      closeModal();
      loadRoles();
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteRole() {
    if (!deletingRole) return;
    setDeleting(true);

    try {
      const res = await authFetch(`${API_BASE}/api/tenant/roles/${deletingRole.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        throw new Error("Failed to delete role");
      }

      setDeleteOpen(false);
      setDeletingRole(null);
      loadRoles();
    } catch (err) {
      alert("Error deleting role: " + err.message);
    } finally {
      setDeleting(false);
    }
  }

  if (authLoading) {
    return (
      <Layout activeSection="admin-roles">
        <div className="empty-state">
          <p>Loading...</p>
        </div>
      </Layout>
    );
  }

  if (!isAdmin) {
    return (
      <Layout activeSection="admin-roles">
        <div className="page-header">
          <h1 className="page-title">Access Denied</h1>
          <p className="page-subtitle">You need Admin privileges to access this page.</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout activeSection="admin-roles">
      <div className="page-header">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "16px" }}>
          <div>
            <h1 className="page-title">Role Management</h1>
            <p className="page-subtitle">Define roles and configure granular permissions for your organization</p>
          </div>
          <button className="btn btn-primary" onClick={openCreateModal}>
            {Icons.plus}
            Create Role
          </button>
        </div>
      </div>

      {loading && (
        <div className="empty-state">
          <p>Loading roles...</p>
        </div>
      )}

      {error && (
        <div style={{ padding: "16px", background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.2)", borderRadius: "var(--radius-lg)", color: "var(--accent-red)", marginBottom: "20px" }}>
          <strong>Error:</strong> {error}
        </div>
      )}

      {!loading && !error && (
        <div className="grid-2" style={{ gap: "20px" }}>
          {roles.map((role) => (
            <div key={role.id} className="card" style={{ padding: "20px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "12px" }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                    <h3 style={{ fontSize: "16px", fontWeight: "600", margin: 0 }}>{role.name}</h3>
                    {role.is_system && (
                      <span className="status-badge status-info" style={{ fontSize: "10px" }}>System</span>
                    )}
                  </div>
                  <p style={{ fontSize: "13px", color: "var(--text-secondary)", margin: 0 }}>
                    {role.description || "No description"}
                  </p>
                </div>
                <div className="action-group">
                  <button className="btn btn-ghost btn-sm" onClick={() => openEditModal(role)} title="Edit role">
                    {Icons.edit}
                  </button>
                  {!role.is_system && (
                    <button 
                      className="btn btn-ghost btn-sm"
                      onClick={() => { setDeletingRole(role); setDeleteOpen(true); }}
                      title="Delete role"
                    >
                      {Icons.trash}
                    </button>
                  )}
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "16px", marginBottom: "16px", fontSize: "13px", color: "var(--text-tertiary)" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                  </svg>
                  {role.user_count || 0} users
                </span>
                <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                    <path d="M9 12l2 2 4-4" />
                    <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" />
                  </svg>
                  {role.permissions?.length || 0} permissions
                </span>
              </div>

              <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: "12px" }}>
                <div style={{ fontSize: "12px", color: "var(--text-tertiary)", marginBottom: "8px" }}>Permissions:</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                  {role.permissions?.slice(0, 6).map((perm) => (
                    <span 
                      key={perm} 
                      style={{ 
                        fontSize: "11px", 
                        padding: "2px 6px", 
                        background: "var(--bg-tertiary)", 
                        borderRadius: "var(--radius-sm)",
                        color: "var(--text-secondary)",
                      }}
                    >
                      {perm.split(".").pop()}
                    </span>
                  ))}
                  {role.permissions?.length > 6 && (
                    <span style={{ fontSize: "11px", color: "var(--text-tertiary)" }}>
                      +{role.permissions.length - 6} more
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit Role Modal */}
      {modalOpen && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content" style={{ maxHeight: "90vh", minHeight: "500px", overflow: "auto" }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: "18px", fontWeight: "600", marginBottom: "20px" }}>
              {editingRole ? `Edit Role: ${editingRole.name}` : "Create New Role"}
            </h2>

            {editingRole?.is_system && (
              <div style={{ marginBottom: "16px", padding: "12px", background: "rgba(251, 191, 36, 0.1)", border: "1px solid rgba(251, 191, 36, 0.2)", borderRadius: "var(--radius-md)", fontSize: "13px" }}>
                <strong>Note:</strong> This is a system role. You can modify permissions but cannot delete it.
              </div>
            )}

            <form onSubmit={saveRole}>
              {/* DEBUG: Check if form is rendering */}
              {console.log("Form rendering with formData:", formData)}
              
              <div className="form-row">
                <div className="form-group" style={{ flex: "1 1 200px", minWidth: 0 }}>
                  <label className="form-label">Role Name *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g., Data Engineer"
                    required
                    disabled={editingRole?.is_system}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea
                  className="form-textarea"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Describe what this role is for..."
                  rows={2}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Permissions</label>
                <p style={{ color: "var(--text-secondary)", fontSize: "13px", marginBottom: "12px" }}>
                  Select the permissions this role should have
                </p>
                <div style={{ border: "1px solid var(--border-default)", borderRadius: "var(--radius-md)", overflow: "hidden" }}>
                  {Object.entries(PERMISSION_CATEGORIES).map(([catKey, category], catIdx) => {
                    const catPerms = category.permissions.map(p => p.key);
                    const selectedCount = catPerms.filter(p => formData.permissions.includes(p)).length;
                    const allSelected = selectedCount === catPerms.length;
                    const someSelected = selectedCount > 0 && selectedCount < catPerms.length;
                    
                    return (
                      <div key={catKey} style={{ borderTop: catIdx > 0 ? "1px solid var(--border-subtle)" : "none" }}>
                        <div 
                          style={{ 
                            padding: "12px 16px", 
                            background: "var(--bg-tertiary)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <input
                              type="checkbox"
                              checked={allSelected}
                              ref={(el) => { if (el) el.indeterminate = someSelected; }}
                              onChange={() => toggleCategoryAll(catKey)}
                              style={{ width: "16px", height: "16px" }}
                            />
                            <span style={{ fontWeight: "600", fontSize: "14px" }}>{category.label}</span>
                          </div>
                          <span style={{ fontSize: "12px", color: "var(--text-tertiary)" }}>
                            {selectedCount}/{catPerms.length} selected
                          </span>
                        </div>
                        <div style={{ padding: "12px 16px", display: "grid", gap: "10px" }}>
                          {category.permissions.map((perm) => (
                            <label 
                              key={perm.key} 
                              style={{ 
                                display: "flex", 
                                alignItems: "flex-start", 
                                gap: "10px", 
                                cursor: "pointer",
                                padding: "4px 0",
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={formData.permissions.includes(perm.key)}
                                onChange={() => togglePermission(perm.key)}
                                style={{ width: "16px", height: "16px", marginTop: "2px" }}
                              />
                              <div>
                                <div style={{ fontWeight: "500", fontSize: "13px" }}>{perm.label}</div>
                                <div style={{ fontSize: "12px", color: "var(--text-tertiary)" }}>{perm.description}</div>
                              </div>
                            </label>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {saveError && (
                <div style={{ marginTop: "16px", padding: "12px", background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.2)", borderRadius: "var(--radius-md)", color: "var(--accent-red)", fontSize: "13px" }}>
                  {saveError}
                </div>
              )}

              <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end", marginTop: "24px" }}>
                <button type="button" className="btn btn-secondary" onClick={closeModal} disabled={saving}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? "Saving..." : editingRole ? "Save Changes" : "Create Role"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteOpen && (
        <div className="modal-overlay" onClick={() => setDeleteOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: "18px", marginBottom: "12px", color: "var(--accent-red)" }}>Delete Role?</h2>
            <p style={{ marginBottom: "16px", color: "var(--text-secondary)" }}>
              Are you sure you want to delete the role <strong>"{deletingRole?.name}"</strong>?
              {deletingRole?.user_count > 0 && (
                <><br /><br /><strong style={{ color: "var(--accent-amber)" }}>Warning:</strong> {deletingRole.user_count} users have this role assigned.</>
              )}
            </p>
            <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
              <button className="btn btn-secondary" onClick={() => setDeleteOpen(false)} disabled={deleting}>
                Cancel
              </button>
              <button className="btn btn-danger" onClick={deleteRole} disabled={deleting}>
                {deleting ? "Deleting..." : "Delete Role"}
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}

