"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Layout, { Icons } from "../../../../../components/Layout";
import { useAuth } from "../../../../../contexts/AuthContext";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export default function DataSourcePermissionsPage({ params }) {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [dataSourceId, setDataSourceId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [accessDenied, setAccessDenied] = useState(false);

  // Data source info
  const [dataSourceName, setDataSourceName] = useState("");
  const [dataSourceEngine, setDataSourceEngine] = useState("");

  // Permissions data
  const [roles, setRoles] = useState([]);
  const [rolePermissions, setRolePermissions] = useState([]);
  const [tables, setTables] = useState([]);
  const [tablePermissions, setTablePermissions] = useState([]);

  // Saving state
  const [savingRole, setSavingRole] = useState(null);
  const [savingTable, setSavingTable] = useState(null);
  const [saveError, setSaveError] = useState(null);

  // Sync state
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState(null);
  const [syncSuccess, setSyncSuccess] = useState(false);

  // Active tab
  const [activeTab, setActiveTab] = useState("roles");

  // Column permissions
  const [columnPermissions, setColumnPermissions] = useState([]);
  const [selectedTable, setSelectedTable] = useState("");
  const [tableColumns, setTableColumns] = useState([]);
  const [savingColumn, setSavingColumn] = useState(null);

  // RLS modal - columns for selected table
  const [rlsTableColumns, setRlsTableColumns] = useState([]);
  const [selectedRlsColumn, setSelectedRlsColumn] = useState(null);

  // Row-Level Security
  const [rlsRules, setRlsRules] = useState([]);
  const [showAddRlsModal, setShowAddRlsModal] = useState(false);
  const [newRls, setNewRls] = useState({
    tableName: "",
    roleName: "",
    filterColumn: "",
    filterOperator: "=",
    filterValueType: "static",
    filterValue: "",
  });
  const [savingRls, setSavingRls] = useState(false);
  
  // Common user attributes (can be extended)
  const commonUserAttributes = [
    "region",
    "department",
    "country",
    "office",
    "team",
    "role",
    "level",
    "manager_id",
    "cost_center",
  ];

  // Extract data source ID from params
  useEffect(() => {
    if (params && typeof params.then === "function") {
      params.then((p) => setDataSourceId(p.dataSourceId));
    } else if (params && params.dataSourceId) {
      setDataSourceId(params.dataSourceId);
    }
  }, [params]);

  // Load permissions data
  useEffect(() => {
    if (!dataSourceId || authLoading) return;
    loadPermissions();
    loadTables();
    loadColumnPermissions();
    loadRlsRules();
  }, [dataSourceId, authLoading]);

  async function loadPermissions() {
    setLoading(true);
    setError(null);
    setAccessDenied(false);

    try {
      const res = await fetch(`${API_BASE}/api/data-sources/${dataSourceId}/permissions`, {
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
        setError("RBAC_NOT_IMPLEMENTED");
        // Try to load basic data source info
        try {
          const dsRes = await fetch(`${API_BASE}/api/projects/1/data-sources`);
          if (dsRes.ok) {
            const allDs = await dsRes.json();
            const ds = allDs.find((d) => String(d.id) === String(dataSourceId));
            if (ds) {
              setDataSourceName(ds.name);
              setDataSourceEngine(ds.engine);
            }
          }
        } catch {
          // Ignore
        }
        return;
      }

      if (!res.ok) {
        const text = await res.text();
        if (text.includes("<!doctype html>") || text.includes("<html")) {
          setError("RBAC_NOT_IMPLEMENTED");
          return;
        }
        throw new Error(`Error ${res.status}: ${text}`);
      }

      const data = await res.json();

      setDataSourceName(data.dataSourceName || data.name || `Data Source ${dataSourceId}`);
      setDataSourceEngine(data.engine || "");
      setRoles(data.roles || []);
      setRolePermissions(data.rolePermissions || data.permissions || []);
    } catch (err) {
      if (err.message?.includes("<!doctype") || err.message?.includes("<html")) {
        setError("RBAC_NOT_IMPLEMENTED");
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  }

  async function loadTables() {
    try {
      const res = await fetch(`${API_BASE}/api/data-sources/${dataSourceId}/tables`, {
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json();
        setTables(data || []);
      }
    } catch {
      // Ignore table loading errors
    }
  }

  async function loadColumnPermissions() {
    try {
      const res = await fetch(`${API_BASE}/api/data-sources/${dataSourceId}/columns/permissions`, {
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json();
        setColumnPermissions(data.tables || []);
      }
    } catch {
      // Ignore errors
    }
  }

  async function loadTableColumns(tableName) {
    if (!tableName) {
      setTableColumns([]);
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/api/data-sources/${dataSourceId}/tables/${encodeURIComponent(tableName)}/columns`, {
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json();
        setTableColumns(data || []);
      }
    } catch {
      setTableColumns([]);
    }
  }
  
  // Load columns for RLS modal when table is selected
  async function loadRlsTableColumns(tableName) {
    if (!tableName) {
      setRlsTableColumns([]);
      setSelectedRlsColumn(null);
      return;
    }
    try {
      const url = `${API_BASE}/api/data-sources/${dataSourceId}/tables/${encodeURIComponent(tableName)}/columns`;
      const res = await fetch(url, {
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json();
        setRlsTableColumns(data || []);
        // Reset selected column when table changes, but preserve tableName
        setSelectedRlsColumn(null);
        // Use functional update to preserve current state
        setNewRls(prev => ({ ...prev, filterColumn: "" }));
      } else {
        // Log error for debugging
        const errorText = await res.text();
        console.error(`Failed to load columns for table ${tableName}:`, res.status, errorText);
        console.error(`URL was: ${url}`);
        // Don't reset columns or selection - keep table selected even if columns fail
        // This allows user to see the error but keep their selection
        setRlsTableColumns([]);
        // Don't reset selectedRlsColumn or tableName - keep them so user can see what they selected
      }
    } catch (err) {
      console.error(`Error loading columns for table ${tableName}:`, err);
      setRlsTableColumns([]);
      setSelectedRlsColumn(null);
    }
  }
  
  // Get input type based on column data type
  function getInputTypeForColumn(column) {
    if (!column) return "text";
    const dataType = (column.data_type || column.type || "").toLowerCase();
    
    if (dataType.includes("int") || dataType.includes("numeric") || dataType.includes("decimal") || dataType.includes("float") || dataType.includes("double")) {
      return "number";
    }
    if (dataType.includes("date") || dataType.includes("time")) {
      return "date";
    }
    if (dataType.includes("bool")) {
      return "checkbox";
    }
    return "text";
  }

  async function loadRlsRules() {
    try {
      const res = await fetch(`${API_BASE}/api/data-sources/${dataSourceId}/rls`, {
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json();
        setRlsRules(data.rules || []);
      }
    } catch {
      // Ignore errors
    }
  }

  // Update column permission
  async function updateColumnPermission(tableName, columnName, roleName, field, value) {
    const key = `${tableName}-${columnName}-${roleName}`;
    setSavingColumn(key);
    setSaveError(null);

    try {
      const res = await fetch(`${API_BASE}/api/data-sources/${dataSourceId}/columns/permissions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          tableName,
          columnName,
          roleName,
          [field]: value,
        }),
      });

      if (!res.ok) {
        throw new Error(await res.text());
      }

      await loadColumnPermissions();
    } catch (err) {
      setSaveError(`Failed to update: ${err.message}`);
    } finally {
      setSavingColumn(null);
    }
  }

  // Create RLS rule
  async function createRlsRule() {
    setSavingRls(true);
    setSaveError(null);

    try {
      const res = await fetch(`${API_BASE}/api/data-sources/${dataSourceId}/rls`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(newRls),
      });

      if (!res.ok) {
        throw new Error(await res.text());
      }

      setShowAddRlsModal(false);
      setNewRls({
        tableName: "",
        roleName: "",
        filterColumn: "",
        filterOperator: "=",
        filterValueType: "static",
        filterValue: "",
      });
      setRlsTableColumns([]);
      setSelectedRlsColumn(null);
      await loadRlsRules();
    } catch (err) {
      setSaveError(`Failed to create RLS rule: ${err.message}`);
    } finally {
      setSavingRls(false);
    }
  }

  // Delete RLS rule
  async function deleteRlsRule(ruleId) {
    if (!confirm("Delete this row-level security rule?")) return;

    try {
      const res = await fetch(`${API_BASE}/api/data-sources/${dataSourceId}/rls/${ruleId}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (!res.ok) {
        throw new Error(await res.text());
      }

      await loadRlsRules();
    } catch (err) {
      setSaveError(`Failed to delete: ${err.message}`);
    }
  }

  // Get column permission for display
  function getColumnPerm(tableName, columnName, roleName) {
    const table = columnPermissions.find((t) => t.tableName === tableName);
    if (!table) return { canView: true, isMasked: false, maskType: null };
    const column = table.columns?.find((c) => c.columnName === columnName);
    if (!column) return { canView: true, isMasked: false, maskType: null };
    const perm = column.permissions?.find((p) => p.roleName === roleName);
    return perm || { canView: true, isMasked: false, maskType: null };
  }

  // Get permission for a role
  function getRolePermission(roleName) {
    const perm = rolePermissions.find((p) => p.roleName === roleName);
    return perm || { roleName, canQuery: false, canViewSchema: false, canManage: false };
  }

  // Get table permission for a role
  function getTablePermission(tableName, roleName) {
    const perm = tablePermissions.find((p) => p.tableName === tableName && p.roleName === roleName);
    return perm || { tableName, roleName, canRead: false };
  }

  // Update role permission
  async function updateRolePermission(roleName, field, value) {
    setSavingRole(roleName);
    setSaveError(null);

    const currentPerm = getRolePermission(roleName);
    const newPerm = { ...currentPerm, [field]: value };

    // Optimistic update
    setRolePermissions((prev) => {
      const existing = prev.findIndex((p) => p.roleName === roleName);
      if (existing >= 0) {
        const updated = [...prev];
        updated[existing] = newPerm;
        return updated;
      }
      return [...prev, newPerm];
    });

    try {
      const res = await fetch(`${API_BASE}/api/data-sources/${dataSourceId}/permissions/roles`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          roleName,
          canQuery: newPerm.canQuery,
          canViewSchema: newPerm.canViewSchema,
          canManage: newPerm.canManage,
        }),
      });

      if (!res.ok) {
        throw new Error(await res.text());
      }
    } catch (err) {
      setSaveError(`Failed to update: ${err.message}`);
      // Revert
      setRolePermissions((prev) => {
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

  // Update table permission
  async function updateTablePermission(tableName, roleName, value) {
    const key = `${tableName}-${roleName}`;
    setSavingTable(key);
    setSaveError(null);

    const currentPerm = getTablePermission(tableName, roleName);
    const newPerm = { ...currentPerm, canRead: value };

    // Optimistic update
    setTablePermissions((prev) => {
      const existing = prev.findIndex((p) => p.tableName === tableName && p.roleName === roleName);
      if (existing >= 0) {
        const updated = [...prev];
        updated[existing] = newPerm;
        return updated;
      }
      return [...prev, newPerm];
    });

    try {
      const res = await fetch(`${API_BASE}/api/data-sources/${dataSourceId}/tables/${encodeURIComponent(tableName)}/permissions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          roleName,
          canRead: value,
        }),
      });

      if (!res.ok) {
        throw new Error(await res.text());
      }
    } catch (err) {
      setSaveError(`Failed to update table permission: ${err.message}`);
      // Revert
      setTablePermissions((prev) => {
        const existing = prev.findIndex((p) => p.tableName === tableName && p.roleName === roleName);
        if (existing >= 0) {
          const updated = [...prev];
          updated[existing] = currentPerm;
          return updated;
        }
        return prev;
      });
    } finally {
      setSavingTable(null);
    }
  }

  // Sync roles
  async function syncRoles() {
    setSyncing(true);
    setSyncError(null);
    setSyncSuccess(false);

    try {
      const res = await fetch("${API_BASE}/api/roles/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({}),
      });

      if (!res.ok) {
        throw new Error(await res.text());
      }

      setSyncSuccess(true);
      await loadPermissions();
      setTimeout(() => setSyncSuccess(false), 3000);
    } catch (err) {
      setSyncError(err.message);
    } finally {
      setSyncing(false);
    }
  }

  // Permission checkbox component
  function PermCheckbox({ checked, onChange, disabled, saving }) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          disabled={disabled || saving}
          style={{ cursor: disabled ? "not-allowed" : "pointer" }}
        />
        {saving && (
          <span style={{ marginLeft: "4px", fontSize: "10px", color: "var(--text-tertiary)" }}>...</span>
        )}
      </div>
    );
  }

  if (loading || authLoading) {
    return (
      <Layout activeSection="data-sources">
        <div className="empty-state">
          <p>Loading permissions...</p>
        </div>
      </Layout>
    );
  }

  if (accessDenied) {
    return (
      <Layout activeSection="data-sources">
        <div className="empty-state">
          <div className="empty-icon" style={{ color: "var(--accent-red)" }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="48" height="48">
              <circle cx="12" cy="12" r="10" />
              <path d="M15 9l-6 6M9 9l6 6" />
            </svg>
          </div>
          <div className="empty-title">Access Denied</div>
          <div className="empty-description">You don't have permission to manage this data source</div>
          <button
            className="btn btn-primary"
            style={{ marginTop: "16px" }}
            onClick={() => router.push("/data-sources")}
          >
            Back to Data Sources
          </button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout activeSection="data-sources">
      <div className="page-header">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "4px" }}>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => router.push("/data-sources")}
                style={{ padding: "4px 8px" }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                  <path d="M19 12H5M12 19l-7-7 7-7" />
                </svg>
              </button>
              <h1 className="page-title">
                Permissions: {dataSourceName}
                {dataSourceEngine && (
                  <span style={{ fontSize: "14px", fontWeight: "400", color: "var(--text-tertiary)", marginLeft: "8px" }}>
                    ({dataSourceEngine})
                  </span>
                )}
              </h1>
            </div>
            <p className="page-subtitle">Configure role-based access for this data source</p>
          </div>
          <div className="action-group">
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

      {/* RBAC Not Implemented Warning */}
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
            <div
              style={{
                width: "48px",
                height: "48px",
                background: "rgba(245, 158, 11, 0.2)",
                borderRadius: "var(--radius-md)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-amber)" strokeWidth="2" width="24" height="24">
                <path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div>
              <h3 style={{ color: "var(--accent-amber)", fontSize: "16px", fontWeight: "600", marginBottom: "8px" }}>
                Data Source RBAC Endpoints Not Available
              </h3>
              <p style={{ color: "var(--text-secondary)", fontSize: "13px", lineHeight: "1.6", marginBottom: "12px" }}>
                The backend permission endpoints for data sources are being set up.
              </p>
              <ul style={{ color: "var(--text-tertiary)", fontSize: "12px", marginLeft: "16px", lineHeight: "1.8" }}>
                <li><code style={{ background: "var(--bg-tertiary)", padding: "2px 6px", borderRadius: "4px" }}>GET /api/data-sources/:id/permissions</code></li>
                <li><code style={{ background: "var(--bg-tertiary)", padding: "2px 6px", borderRadius: "4px" }}>POST /api/data-sources/:id/permissions/roles</code></li>
                <li><code style={{ background: "var(--bg-tertiary)", padding: "2px 6px", borderRadius: "4px" }}>POST /api/data-sources/:id/tables/:name/permissions</code></li>
              </ul>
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

      {/* Tabs */}
      {error !== "RBAC_NOT_IMPLEMENTED" && (
        <>
          <div className="mode-tabs" style={{ marginBottom: "20px" }}>
            <button
              className={`mode-tab ${activeTab === "roles" ? "active" : ""}`}
              onClick={() => setActiveTab("roles")}
            >
              Role Permissions
            </button>
            <button
              className={`mode-tab ${activeTab === "tables" ? "active" : ""}`}
              onClick={() => setActiveTab("tables")}
            >
              Table Permissions
            </button>
            <button
              className={`mode-tab ${activeTab === "columns" ? "active" : ""}`}
              onClick={() => setActiveTab("columns")}
            >
              Column Permissions
            </button>
            <button
              className={`mode-tab ${activeTab === "rls" ? "active" : ""}`}
              onClick={() => setActiveTab("rls")}
            >
              Row-Level Security
            </button>
          </div>

          {/* Role Permissions Matrix */}
          {activeTab === "roles" && (
            <div className="card" style={{ marginBottom: "24px" }}>
              <div className="card-header">
                <span className="card-title">Data Source Permissions by Role</span>
                <span style={{ fontSize: "12px", color: "var(--text-tertiary)" }}>
                  {roles.length} role{roles.length !== 1 ? "s" : ""}
                </span>
              </div>
              <div className="card-body" style={{ padding: 0, overflow: "auto" }}>
                {roles.length === 0 ? (
                  <div style={{ padding: "24px", textAlign: "center", color: "var(--text-tertiary)" }}>
                    No roles available. Click "Sync Roles" to import roles.
                  </div>
                ) : (
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th style={{ width: "200px" }}>Role</th>
                        <th style={{ textAlign: "center", width: "120px" }}>View Schema</th>
                        <th style={{ textAlign: "center", width: "100px" }}>Query</th>
                        <th style={{ textAlign: "center", width: "100px" }}>Manage</th>
                      </tr>
                    </thead>
                    <tbody>
                      {roles.map((role) => {
                        const roleName = typeof role === "string" ? role : role.name;
                        const perm = getRolePermission(roleName);
                        const isSaving = savingRole === roleName;

                        return (
                          <tr key={roleName}>
                            <td className="name-cell">{roleName}</td>
                            <td>
                              <PermCheckbox
                                checked={perm.canViewSchema}
                                onChange={(v) => updateRolePermission(roleName, "canViewSchema", v)}
                                saving={isSaving}
                              />
                            </td>
                            <td>
                              <PermCheckbox
                                checked={perm.canQuery}
                                onChange={(v) => updateRolePermission(roleName, "canQuery", v)}
                                saving={isSaving}
                              />
                            </td>
                            <td>
                              <PermCheckbox
                                checked={perm.canManage}
                                onChange={(v) => updateRolePermission(roleName, "canManage", v)}
                                saving={isSaving}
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

          {/* Table Permissions Matrix */}
          {activeTab === "tables" && (
            <div className="card" style={{ marginBottom: "24px" }}>
              <div className="card-header">
                <span className="card-title">Table Access by Role</span>
                <span style={{ fontSize: "12px", color: "var(--text-tertiary)" }}>
                  {tables.length} table{tables.length !== 1 ? "s" : ""}
                </span>
              </div>
              <div className="card-body" style={{ padding: 0, overflow: "auto" }}>
                {tables.length === 0 ? (
                  <div style={{ padding: "24px", textAlign: "center", color: "var(--text-tertiary)" }}>
                    No tables found in this data source.
                  </div>
                ) : roles.length === 0 ? (
                  <div style={{ padding: "24px", textAlign: "center", color: "var(--text-tertiary)" }}>
                    No roles available. Sync roles first.
                  </div>
                ) : (
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th style={{ width: "200px" }}>Table</th>
                        {roles.map((role) => {
                          const roleName = typeof role === "string" ? role : role.name;
                          return (
                            <th key={roleName} style={{ textAlign: "center", minWidth: "80px" }}>
                              <div style={{ fontSize: "11px", fontWeight: "500" }}>{roleName}</div>
                              <div style={{ fontSize: "9px", color: "var(--text-tertiary)", marginTop: "2px" }}>
                                Read
                              </div>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {tables.map((table) => {
                        const tableName = typeof table === "string" ? table : table.name;
                        return (
                          <tr key={tableName}>
                            <td className="name-cell" style={{ fontFamily: "var(--font-mono)", fontSize: "12px" }}>
                              {tableName}
                            </td>
                            {roles.map((role) => {
                              const roleName = typeof role === "string" ? role : role.name;
                              const perm = getTablePermission(tableName, roleName);
                              const key = `${tableName}-${roleName}`;
                              const isSaving = savingTable === key;

                              return (
                                <td key={roleName}>
                                  <PermCheckbox
                                    checked={perm.canRead}
                                    onChange={(v) => updateTablePermission(tableName, roleName, v)}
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

          {/* Column Permissions */}
          {activeTab === "columns" && (
            <div className="card" style={{ marginBottom: "24px" }}>
              <div className="card-header">
                <span className="card-title">Column-Level Permissions</span>
                <div className="form-group" style={{ marginBottom: 0, minWidth: "200px" }}>
                  <select
                    className="form-select"
                    value={selectedTable}
                    onChange={(e) => {
                      setSelectedTable(e.target.value);
                      loadTableColumns(e.target.value);
                    }}
                  >
                    <option value="">-- Select a table --</option>
                    {tables.map((table) => {
                      const tableName = typeof table === "string" ? table : table.name;
                      return <option key={tableName} value={tableName}>{tableName}</option>;
                    })}
                  </select>
                </div>
              </div>
              <div className="card-body" style={{ padding: 0, overflow: "auto" }}>
                {!selectedTable ? (
                  <div style={{ padding: "24px", textAlign: "center", color: "var(--text-tertiary)" }}>
                    Select a table to configure column permissions.
                  </div>
                ) : tableColumns.length === 0 ? (
                  <div style={{ padding: "24px", textAlign: "center", color: "var(--text-tertiary)" }}>
                    No columns found or loading...
                  </div>
                ) : roles.length === 0 ? (
                  <div style={{ padding: "24px", textAlign: "center", color: "var(--text-tertiary)" }}>
                    No roles available. Sync roles first.
                  </div>
                ) : (
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th style={{ width: "180px" }}>Column</th>
                        {roles.map((role) => {
                          const roleName = typeof role === "string" ? role : role.name;
                          return (
                            <th key={roleName} style={{ textAlign: "center", minWidth: "140px" }}>
                              <div style={{ fontSize: "11px", fontWeight: "500" }}>{roleName}</div>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {tableColumns.map((col) => {
                        const columnName = typeof col === "string" ? col : col.name;
                        return (
                          <tr key={columnName}>
                            <td className="name-cell" style={{ fontFamily: "var(--font-mono)", fontSize: "12px" }}>
                              {columnName}
                            </td>
                            {roles.map((role) => {
                              const roleName = typeof role === "string" ? role : role.name;
                              const perm = getColumnPerm(selectedTable, columnName, roleName);
                              const key = `${selectedTable}-${columnName}-${roleName}`;
                              const isSaving = savingColumn === key;

                              return (
                                <td key={roleName} style={{ padding: "8px" }}>
                                  <div style={{ display: "flex", flexDirection: "column", gap: "4px", alignItems: "center" }}>
                                    <label style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "11px", cursor: "pointer" }}>
                                      <input
                                        type="checkbox"
                                        checked={perm.canView !== false}
                                        onChange={(e) => updateColumnPermission(selectedTable, columnName, roleName, "canView", e.target.checked)}
                                        disabled={isSaving}
                                      />
                                      View
                                    </label>
                                    <label style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "11px", cursor: "pointer" }}>
                                      <input
                                        type="checkbox"
                                        checked={perm.isMasked}
                                        onChange={(e) => updateColumnPermission(selectedTable, columnName, roleName, "isMasked", e.target.checked)}
                                        disabled={isSaving || !perm.canView}
                                      />
                                      Mask
                                    </label>
                                    {perm.isMasked && (
                                      <select
                                        style={{ fontSize: "10px", padding: "2px 4px", width: "80px" }}
                                        value={perm.maskType || "full"}
                                        onChange={(e) => updateColumnPermission(selectedTable, columnName, roleName, "maskType", e.target.value)}
                                        disabled={isSaving}
                                      >
                                        <option value="full">Full (****)</option>
                                        <option value="partial">Partial (***7890)</option>
                                        <option value="hash">Hash (a1b2...)</option>
                                        <option value="null">NULL</option>
                                      </select>
                                    )}
                                  </div>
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

          {/* Row-Level Security */}
          {activeTab === "rls" && (
            <div className="card" style={{ marginBottom: "24px" }}>
              <div className="card-header">
                <span className="card-title">Row-Level Security Rules</span>
                <button className="btn btn-primary btn-sm" onClick={() => {
                  setShowAddRlsModal(true);
                  // Reset state when opening modal
                  setNewRls({
                    tableName: "",
                    roleName: "",
                    filterColumn: "",
                    filterOperator: "=",
                    filterValueType: "static",
                    filterValue: "",
                  });
                  setRlsTableColumns([]);
                  setSelectedRlsColumn(null);
                }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="12" height="12">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                  Add Rule
                </button>
              </div>
              <div className="card-body" style={{ padding: 0, overflow: "auto" }}>
                {rlsRules.length === 0 ? (
                  <div style={{ padding: "24px", textAlign: "center", color: "var(--text-tertiary)" }}>
                    No row-level security rules configured. Add a rule to restrict data access.
                  </div>
                ) : (
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Table</th>
                        <th>Role</th>
                        <th>Filter</th>
                        <th>Value Type</th>
                        <th>Status</th>
                        <th style={{ width: "60px" }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {rlsRules.map((rule) => (
                        <tr key={rule.id}>
                          <td style={{ fontFamily: "var(--font-mono)", fontSize: "12px" }}>{rule.tableName}</td>
                          <td><span className="widget-tag">{rule.roleName}</span></td>
                          <td style={{ fontFamily: "var(--font-mono)", fontSize: "12px" }}>
                            {rule.filterColumn} {rule.filterOperator} '{rule.filterValue}'
                          </td>
                          <td>
                            <span className={`status-badge ${rule.filterValueType === "user_attribute" ? "connected" : ""}`}>
                              {rule.filterValueType === "user_attribute" ? "User Attribute" : rule.filterValueType === "static" ? "Static" : rule.filterValueType}
                            </span>
                          </td>
                          <td>
                            <span className={`status-badge ${rule.isActive !== false ? "connected" : "disconnected"}`}>
                              <span className="status-dot"></span>
                              {rule.isActive !== false ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td>
                            <button className="widget-action-btn danger" onClick={() => deleteRlsRule(rule.id)} title="Delete rule">
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                                <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                              </svg>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Add RLS Rule Modal */}
      {showAddRlsModal && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }} onClick={() => {
          setShowAddRlsModal(false);
          setNewRls({
            tableName: "",
            roleName: "",
            filterColumn: "",
            filterOperator: "=",
            filterValueType: "static",
            filterValue: "",
          });
          setRlsTableColumns([]);
          setSelectedRlsColumn(null);
        }}>
          <div className="card" style={{ width: "500px" }} onClick={(e) => e.stopPropagation()}>
            <div className="card-header"><span className="card-title">Add Row-Level Security Rule</span></div>
            <div className="card-body">
              <div className="form-group">
                <label className="form-label">Table</label>
                <select 
                  className="form-select" 
                  value={newRls.tableName} 
                  onChange={async (e) => {
                    const tableName = e.target.value;
                    // Update state immediately using functional update to ensure we have latest state
                    setNewRls(prev => ({ ...prev, tableName, filterColumn: "" }));
                    // Load columns asynchronously - don't reset table selection on error
                    if (tableName) {
                      try {
                        await loadRlsTableColumns(tableName);
                      } catch (err) {
                        // Error is already logged in loadRlsTableColumns
                        // Don't reset table selection - keep it selected even if columns fail to load
                        console.warn(`Could not load columns for ${tableName}, but keeping table selected`);
                      }
                    } else {
                      setRlsTableColumns([]);
                      setSelectedRlsColumn(null);
                    }
                  }}
                >
                  <option value="">-- Select table --</option>
                  {tables.map((table) => {
                    const tableName = typeof table === "string" ? table : table.name;
                    return <option key={tableName} value={tableName}>{tableName}</option>;
                  })}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Role</label>
                <select className="form-select" value={newRls.roleName} onChange={(e) => setNewRls({ ...newRls, roleName: e.target.value })}>
                  <option value="">-- Select role --</option>
                  {roles.map((role) => {
                    const roleName = typeof role === "string" ? role : role.name;
                    return <option key={roleName} value={roleName}>{roleName}</option>;
                  })}
                </select>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Filter Column</label>
                  <select 
                    className="form-select" 
                    value={newRls.filterColumn} 
                    onChange={(e) => {
                      const columnName = e.target.value;
                      const column = rlsTableColumns.find(c => c.name === columnName);
                      setNewRls({ ...newRls, filterColumn: columnName });
                      setSelectedRlsColumn(column || null);
                    }}
                    disabled={!newRls.tableName}
                  >
                    <option value="">-- Select column --</option>
                    {rlsTableColumns.map((column) => {
                      const columnName = column.name || column.column_name;
                      const dataType = column.data_type || column.type || "";
                      return (
                        <option key={columnName} value={columnName}>
                          {columnName} ({dataType})
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Operator</label>
                  <select className="form-select" value={newRls.filterOperator} onChange={(e) => setNewRls({ ...newRls, filterOperator: e.target.value })}>
                    <option value="=">=</option>
                    <option value="!=">!=</option>
                    <option value="IN">IN</option>
                    <option value="LIKE">LIKE</option>
                    <option value=">">&gt;</option>
                    <option value="<">&lt;</option>
                    <option value=">=">&gt;=</option>
                    <option value="<=">&lt;=</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Value Type</label>
                <select className="form-select" value={newRls.filterValueType} onChange={(e) => setNewRls({ ...newRls, filterValueType: e.target.value })}>
                  <option value="static">Static Value</option>
                  <option value="user_attribute">User Attribute (dynamic)</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">
                  {newRls.filterValueType === "user_attribute" ? "User Attribute" : "Filter Value"}
                </label>
                {newRls.filterValueType === "user_attribute" ? (
                  <select
                    className="form-select"
                    value={newRls.filterValue}
                    onChange={(e) => setNewRls({ ...newRls, filterValue: e.target.value })}
                  >
                    <option value="">-- Select user attribute --</option>
                    {commonUserAttributes.map((attr) => (
                      <option key={attr} value={`{{user.${attr}}}`}>
                        {attr}
                      </option>
                    ))}
                  </select>
                ) : (
                <input
                    type={selectedRlsColumn ? getInputTypeForColumn(selectedRlsColumn) : "text"}
                  className="form-input"
                  value={newRls.filterValue}
                  onChange={(e) => setNewRls({ ...newRls, filterValue: e.target.value })}
                    placeholder={
                      selectedRlsColumn 
                        ? `Enter ${getInputTypeForColumn(selectedRlsColumn)} value` 
                        : "e.g., EMEA"
                    }
                    step={selectedRlsColumn && getInputTypeForColumn(selectedRlsColumn) === "number" ? "any" : undefined}
                />
                )}
                {newRls.filterValueType === "user_attribute" && (
                  <p style={{ fontSize: "11px", color: "var(--text-tertiary)", marginTop: "4px" }}>
                    The system will substitute the user's attribute value at query time.
                  </p>
                )}
                {newRls.filterValueType === "static" && selectedRlsColumn && (
                  <p style={{ fontSize: "11px", color: "var(--text-tertiary)", marginTop: "4px" }}>
                    Column type: {selectedRlsColumn.data_type || selectedRlsColumn.type || "text"}
                  </p>
                )}
              </div>
            </div>
            <div className="card-footer" style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button className="btn btn-secondary" onClick={() => {
                setShowAddRlsModal(false);
                setNewRls({
                  tableName: "",
                  roleName: "",
                  filterColumn: "",
                  filterOperator: "=",
                  filterValueType: "static",
                  filterValue: "",
                });
                setRlsTableColumns([]);
                setSelectedRlsColumn(null);
              }}>Cancel</button>
              <button className="btn btn-primary" onClick={createRlsRule} disabled={savingRls || !newRls.tableName || !newRls.roleName || !newRls.filterColumn}>
                {savingRls ? "Creating..." : "Create Rule"}
              </button>
            </div>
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
            <strong>View Schema:</strong> Can see tables and columns in the Query Builder
          </li>
          <li>
            <strong>Query:</strong> Can run queries against this data source
          </li>
          <li>
            <strong>Manage:</strong> Can modify data source settings and permissions
          </li>
          <li>
            <strong>Table Read:</strong> Granular control over which tables a role can query
          </li>
          <li>
            <strong>Column View/Mask:</strong> Control column visibility or apply data masking (full, partial, hash, null)
          </li>
          <li>
            <strong>Row-Level Security:</strong> Automatically filter rows based on user attributes (e.g., region, department)
          </li>
        </ul>
      </div>
    </Layout>
  );
}

