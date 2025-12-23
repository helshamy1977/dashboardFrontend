"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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

export default function TenantRolesPage() {
  const router = useRouter();
  const { authFetch, isAuthenticated, isTenantOwner, loading: authLoading } = useAuth();
  
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    permissions: [],
  });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);

  useEffect(() => {
    if (!authLoading) {
      if (!isAuthenticated) router.push("/login");
      else loadRoles();
    }
  }, [authLoading, isAuthenticated]);

  async function loadRoles() {
    setLoading(true);
    try {
      const res = await authFetch(`${API_BASE}/api/tenant/roles`);
      if (res.ok) {
        const data = await res.json();
        setRoles(data.roles || data || []);
      }
    } catch { }
    finally { setLoading(false); }
  }

  function togglePermission(permKey) {
    setFormData(prev => ({
      ...prev,
      permissions: prev.permissions.includes(permKey)
        ? prev.permissions.filter(p => p !== permKey)
        : [...prev.permissions, permKey]
    }));
  }

  function toggleCategoryAll(catKey) {
    const category = PERMISSION_CATEGORIES[catKey];
    const catPerms = category.permissions.map(p => p.key);
    const allSelected = catPerms.every(p => formData.permissions.includes(p));
    
    if (allSelected) {
      // Remove all permissions from this category
      setFormData(prev => ({
        ...prev,
        permissions: prev.permissions.filter(p => !catPerms.includes(p))
      }));
    } else {
      // Add all permissions from this category
      setFormData(prev => ({
        ...prev,
        permissions: [...new Set([...prev.permissions, ...catPerms])]
      }));
    }
  }

  async function saveRole(e) {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    
    try {
      const url = editingRole 
        ? `${API_BASE}/api/tenant/roles/${editingRole.id}`
        : `${API_BASE}/api/tenant/roles`;
      
      const payload = {
        name: formData.name,
        description: formData.description,
        permissions: formData.permissions,
      };
      
      const res = await authFetch(url, {
        method: editingRole ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to save role");
      }
      
      setShowModal(false);
      setEditingRole(null);
      setFormData({ name: "", description: "", permissions: [] });
      loadRoles();
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteRole(role) {
    if (!confirm(`Delete role "${role.name}"?`)) return;
    try {
      await authFetch(`${API_BASE}/api/tenant/roles/${role.id}`, { method: "DELETE" });
      loadRoles();
    } catch { alert("Failed to delete"); }
  }

  function openCreate() {
    setEditingRole(null);
    setFormData({ name: "", description: "", permissions: [] });
    setSaveError(null);
    setShowModal(true);
  }

  function openEdit(role) {
    setEditingRole(role);
    setFormData({
      name: role.name,
      description: role.description || "",
      permissions: role.permissions || [],
    });
    setSaveError(null);
    setShowModal(true);
  }

  if (authLoading || loading) {
    return <Layout activeSection="settings"><div className="empty-state">Loading...</div></Layout>;
  }

  return (
    <Layout activeSection="settings">
      <div className="page-header">
        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 16 }}>
          <div>
            <h1 className="page-title">Roles</h1>
            <p className="page-subtitle">Manage roles and permissions for your organization</p>
          </div>
          {isTenantOwner() && (
            <button className="btn btn-primary" onClick={openCreate}>{Icons.plus} Create Role</button>
          )}
        </div>
      </div>

      <div className="card">
        {roles.length === 0 ? (
          <div style={{ padding: 40, textAlign: "center", color: "var(--text-tertiary)" }}>
            No roles yet. Create your first role to get started.
          </div>
        ) : (
          <table style={{ width: "100%" }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: "12px 0", borderBottom: "1px solid var(--border-subtle)" }}>Role Name</th>
                <th style={{ textAlign: "center", padding: "12px 0", borderBottom: "1px solid var(--border-subtle)" }}>Permissions</th>
                <th style={{ textAlign: "center", padding: "12px 0", borderBottom: "1px solid var(--border-subtle)" }}>Users</th>
                <th style={{ textAlign: "right", padding: "12px 0", borderBottom: "1px solid var(--border-subtle)" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {roles.map((role) => (
                <tr key={role.id}>
                  <td style={{ padding: "12px 0" }}>
                    <div>
                      <span style={{ fontWeight: 500 }}>{role.name}</span>
                      {role.is_system && <span style={{ marginLeft: 8, fontSize: 10, padding: "2px 6px", background: "var(--bg-tertiary)", borderRadius: 4 }}>System</span>}
                    </div>
                    {role.description && (
                      <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>{role.description}</div>
                    )}
                  </td>
                  <td style={{ textAlign: "center", color: "var(--text-secondary)" }}>
                    {role.permissions?.length || 0}
                  </td>
                  <td style={{ textAlign: "center", color: "var(--text-secondary)" }}>
                    {role.user_count || 0}
                  </td>
                  <td style={{ textAlign: "right" }}>
                    {!role.is_system && isTenantOwner() && (
                      <div style={{ display: "flex", gap: 4, justifyContent: "flex-end" }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => openEdit(role)}>{Icons.edit}</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => deleteRole(role)} style={{ color: "var(--accent-red)" }}>{Icons.trash}</button>
                      </div>
                    )}
                    {role.is_system && isTenantOwner() && (
                      <button className="btn btn-ghost btn-sm" onClick={() => openEdit(role)}>{Icons.edit}</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" style={{ maxHeight: "90vh", overflow: "auto" }} onClick={e => e.stopPropagation()}>
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 20 }}>
              {editingRole ? `Edit Role: ${editingRole.name}` : "Create New Role"}
            </h2>
            
            {editingRole?.is_system && (
              <div style={{ marginBottom: 16, padding: 12, background: "rgba(251, 191, 36, 0.1)", border: "1px solid rgba(251, 191, 36, 0.2)", borderRadius: "var(--radius-md)", fontSize: 13 }}>
                <strong>Note:</strong> This is a system role. You can modify permissions but cannot change the name or delete it.
              </div>
            )}

            <form onSubmit={saveRole}>
              <div className="form-group">
                <label className="form-label">Role Name *</label>
                <input
                  type="text"
                  className="form-input"
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                  required
                  placeholder="e.g., Department Head"
                  disabled={editingRole?.is_system}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea
                  className="form-textarea"
                  value={formData.description}
                  onChange={e => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Describe what this role is for..."
                  rows={2}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Permissions</label>
                <p style={{ color: "var(--text-secondary)", fontSize: 13, marginBottom: 12 }}>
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
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <input
                              type="checkbox"
                              checked={allSelected}
                              ref={(el) => { if (el) el.indeterminate = someSelected; }}
                              onChange={() => toggleCategoryAll(catKey)}
                              style={{ width: 16, height: 16 }}
                            />
                            <span style={{ fontWeight: 600, fontSize: 14 }}>{category.label}</span>
                          </div>
                          <span style={{ fontSize: 12, color: "var(--text-tertiary)" }}>
                            {selectedCount}/{catPerms.length} selected
                          </span>
                        </div>
                        <div style={{ padding: "12px 16px", display: "grid", gap: 10 }}>
                          {category.permissions.map((perm) => (
                            <label 
                              key={perm.key} 
                              style={{ 
                                display: "flex", 
                                alignItems: "flex-start", 
                                gap: 10, 
                                cursor: "pointer",
                                padding: "4px 0",
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={formData.permissions.includes(perm.key)}
                                onChange={() => togglePermission(perm.key)}
                                style={{ width: 16, height: 16, marginTop: 2 }}
                              />
                              <div>
                                <div style={{ fontWeight: 500, fontSize: 13 }}>{perm.label}</div>
                                <div style={{ fontSize: 12, color: "var(--text-tertiary)" }}>{perm.description}</div>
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
                <div style={{ marginTop: 16, padding: 12, background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.2)", borderRadius: "var(--radius-md)", color: "var(--accent-red)", fontSize: 13 }}>
                  {saveError}
                </div>
              )}

              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 20 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)} disabled={saving}>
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
    </Layout>
  );
}
