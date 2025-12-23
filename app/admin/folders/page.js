"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Layout from "../../../components/Layout";

const API_BASE = "http://127.0.0.1:8000";

export default function FoldersManagement() {
  const router = useRouter();
  const [folders, setFolders] = useState([]);
  const [dashboards, setDashboards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Create folder modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderParent, setNewFolderParent] = useState("");
  
  // Move dashboard modal
  const [showMoveModal, setShowMoveModal] = useState(false);
  const [moveDashboardId, setMoveDashboardId] = useState(null);
  const [moveDashboardName, setMoveDashboardName] = useState("");
  const [selectedFolderId, setSelectedFolderId] = useState("");
  
  // Expanded folders
  const [expandedFolders, setExpandedFolders] = useState({});

  useEffect(() => {
    loadFolders();
    loadDashboards();
  }, []);

  async function loadFolders() {
    setLoading(true);
    try {
      const resp = await fetch(`${API_BASE}/api/folders`, {
        credentials: "include",
      });
      if (resp.status === 401) {
        setError("UNAUTHORIZED");
        return;
      }
      if (resp.status === 404) {
        setError("NOT_IMPLEMENTED");
        return;
      }
      if (!resp.ok) throw new Error("Failed to load folders");
      const data = await resp.json();
      setFolders(data.folders || []);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadDashboards() {
    try {
      const resp = await fetch(`${API_BASE}/api/projects/1/dashboards`, {
        credentials: "include",
      });
      if (resp.ok) {
        const data = await resp.json();
        setDashboards(data.dashboards || data || []);
      }
    } catch (err) {
      console.error("Failed to load dashboards:", err);
    }
  }

  async function createFolder() {
    if (!newFolderName.trim()) return;
    try {
      const resp = await fetch(`${API_BASE}/api/folders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: newFolderName,
          parentId: newFolderParent || null,
        }),
      });
      if (!resp.ok) throw new Error("Failed to create folder");
      setShowCreateModal(false);
      setNewFolderName("");
      setNewFolderParent("");
      loadFolders();
    } catch (err) {
      alert("Error: " + err.message);
    }
  }

  async function deleteFolder(folderId) {
    if (!confirm("Delete this folder? Dashboards in this folder will be moved to root.")) return;
    try {
      const resp = await fetch(`${API_BASE}/api/folders/${folderId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!resp.ok) throw new Error("Failed to delete folder");
      loadFolders();
      loadDashboards();
    } catch (err) {
      alert("Error: " + err.message);
    }
  }

  async function moveDashboard() {
    try {
      const resp = await fetch(`${API_BASE}/api/dashboards/${moveDashboardId}/folder`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          folderId: selectedFolderId || null,
        }),
      });
      if (!resp.ok) throw new Error("Failed to move dashboard");
      setShowMoveModal(false);
      setMoveDashboardId(null);
      setMoveDashboardName("");
      setSelectedFolderId("");
      loadFolders();
      loadDashboards();
    } catch (err) {
      alert("Error: " + err.message);
    }
  }

  function toggleFolder(folderId) {
    setExpandedFolders((prev) => ({
      ...prev,
      [folderId]: !prev[folderId],
    }));
  }

  function getFlatFolders(folders, level = 0) {
    let result = [];
    for (const folder of folders) {
      result.push({ ...folder, level });
      if (folder.children && folder.children.length > 0) {
        result = result.concat(getFlatFolders(folder.children, level + 1));
      }
    }
    return result;
  }

  function getDashboardsInFolder(folderId) {
    return dashboards.filter((d) => d.folderId === folderId);
  }

  function getDashboardsInRoot() {
    return dashboards.filter((d) => !d.folderId);
  }

  // Render folder tree recursively
  function renderFolder(folder, level = 0) {
    const isExpanded = expandedFolders[folder.id] !== false;
    const folderDashboards = getDashboardsInFolder(folder.id);
    const hasChildren = (folder.children && folder.children.length > 0) || folderDashboards.length > 0;

    return (
      <div key={folder.id}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "10px 12px",
            paddingLeft: `${12 + level * 24}px`,
            background: "var(--bg-secondary)",
            borderBottom: "1px solid var(--border-subtle)",
            cursor: hasChildren ? "pointer" : "default",
          }}
          onClick={() => hasChildren && toggleFolder(folder.id)}
        >
          {hasChildren ? (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              width="14"
              height="14"
              style={{ transform: isExpanded ? "rotate(90deg)" : "rotate(0)", transition: "transform 0.2s" }}
            >
              <path d="M9 18l6-6-6-6" />
            </svg>
          ) : (
            <span style={{ width: "14px" }} />
          )}
          <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-amber)" strokeWidth="2" width="16" height="16">
            <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" />
          </svg>
          <span style={{ fontWeight: "500", flex: 1 }}>{folder.name}</span>
          <span style={{ fontSize: "11px", color: "var(--text-tertiary)" }}>
            {folderDashboards.length} dashboard{folderDashboards.length !== 1 ? "s" : ""}
          </span>
          <button
            className="widget-action-btn danger"
            onClick={(e) => {
              e.stopPropagation();
              deleteFolder(folder.id);
            }}
            title="Delete folder"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
              <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2" />
            </svg>
          </button>
        </div>
        {isExpanded && (
          <>
            {folderDashboards.map((dashboard) => (
              <div
                key={dashboard.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "8px 12px",
                  paddingLeft: `${36 + level * 24}px`,
                  background: "var(--bg-tertiary)",
                  borderBottom: "1px solid var(--border-subtle)",
                }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-blue)" strokeWidth="2" width="14" height="14">
                  <rect x="3" y="3" width="7" height="9" rx="1" />
                  <rect x="14" y="3" width="7" height="5" rx="1" />
                  <rect x="14" y="12" width="7" height="9" rx="1" />
                  <rect x="3" y="16" width="7" height="5" rx="1" />
                </svg>
                <span style={{ flex: 1, fontSize: "13px" }}>{dashboard.name}</span>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => router.push(`/dashboards/${dashboard.id}`)}
                >
                  Open
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setMoveDashboardId(dashboard.id);
                    setMoveDashboardName(dashboard.name);
                    setSelectedFolderId(dashboard.folderId || "");
                    setShowMoveModal(true);
                  }}
                >
                  Move
                </button>
              </div>
            ))}
            {folder.children && folder.children.map((child) => renderFolder(child, level + 1))}
          </>
        )}
      </div>
    );
  }

  return (
    <Layout>
      <div className="page-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "24px" }}>
        <div>
          <h1 className="page-title">Folders</h1>
          <p className="page-subtitle">Organize your dashboards into folders</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Create Folder
        </button>
      </div>

      {loading ? (
        <div className="empty-state"><p>Loading folders...</p></div>
      ) : error === "UNAUTHORIZED" ? (
        <div className="card" style={{ padding: "40px", textAlign: "center" }}>
          <div style={{ width: "64px", height: "64px", margin: "0 auto 16px", background: "rgba(245, 158, 11, 0.1)", borderRadius: "12px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-amber)" strokeWidth="2" width="32" height="32">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0110 0v4" />
            </svg>
          </div>
          <h3 style={{ fontSize: "18px", fontWeight: "600", marginBottom: "8px" }}>Authentication Required</h3>
          <p style={{ color: "var(--text-secondary)", marginBottom: "16px" }}>
            The Folders endpoint requires authentication. Please ensure you're logged in and your session is valid.
          </p>
          <p style={{ fontSize: "12px", color: "var(--text-tertiary)" }}>
            Backend endpoint: <code style={{ background: "var(--bg-tertiary)", padding: "2px 6px", borderRadius: "4px" }}>GET /api/folders</code>
          </p>
        </div>
      ) : error === "NOT_IMPLEMENTED" ? (
        <div className="card" style={{ padding: "40px", textAlign: "center" }}>
          <div style={{ width: "64px", height: "64px", margin: "0 auto 16px", background: "rgba(59, 130, 246, 0.1)", borderRadius: "12px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-blue)" strokeWidth="2" width="32" height="32">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 16v-4M12 8h.01" />
            </svg>
          </div>
          <h3 style={{ fontSize: "18px", fontWeight: "600", marginBottom: "8px" }}>Folders Endpoint Not Available</h3>
          <p style={{ color: "var(--text-secondary)", marginBottom: "16px" }}>
            The backend Folders endpoint is not yet implemented or not found.
          </p>
          <p style={{ fontSize: "12px", color: "var(--text-tertiary)" }}>
            Required endpoint: <code style={{ background: "var(--bg-tertiary)", padding: "2px 6px", borderRadius: "4px" }}>GET /api/folders</code>
          </p>
        </div>
      ) : error ? (
        <div className="empty-state"><p style={{ color: "var(--accent-red)" }}>{error}</p></div>
      ) : (
        <div className="card">
          {/* Root level dashboards */}
          {getDashboardsInRoot().length > 0 && (
            <div style={{ borderBottom: "2px solid var(--border-default)" }}>
              <div style={{ padding: "10px 12px", background: "var(--bg-elevated)", fontWeight: "600", fontSize: "12px", color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                Root (Unfiled)
              </div>
              {getDashboardsInRoot().map((dashboard) => (
                <div
                  key={dashboard.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "10px 12px",
                    background: "var(--bg-tertiary)",
                    borderBottom: "1px solid var(--border-subtle)",
                  }}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-blue)" strokeWidth="2" width="16" height="16">
                    <rect x="3" y="3" width="7" height="9" rx="1" />
                    <rect x="14" y="3" width="7" height="5" rx="1" />
                    <rect x="14" y="12" width="7" height="9" rx="1" />
                    <rect x="3" y="16" width="7" height="5" rx="1" />
                  </svg>
                  <span style={{ flex: 1, fontWeight: "500" }}>{dashboard.name}</span>
                  <button className="btn btn-ghost btn-sm" onClick={() => router.push(`/dashboards/${dashboard.id}`)}>Open</button>
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setMoveDashboardId(dashboard.id);
                      setMoveDashboardName(dashboard.name);
                      setSelectedFolderId("");
                      setShowMoveModal(true);
                    }}
                  >
                    Move to Folder
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Folder tree */}
          {folders.length === 0 && getDashboardsInRoot().length === 0 ? (
            <div style={{ padding: "40px", textAlign: "center", color: "var(--text-tertiary)" }}>
              No folders yet. Create one to organize your dashboards.
            </div>
          ) : (
            folders.map((folder) => renderFolder(folder))
          )}
        </div>
      )}

      {/* Create Folder Modal */}
      {showCreateModal && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }} onClick={() => setShowCreateModal(false)}>
          <div className="card" style={{ width: "400px" }} onClick={(e) => e.stopPropagation()}>
            <div className="card-header"><span className="card-title">Create Folder</span></div>
            <div className="card-body">
              <div className="form-group">
                <label className="form-label">Folder Name</label>
                <input type="text" className="form-input" value={newFolderName} onChange={(e) => setNewFolderName(e.target.value)} placeholder="e.g., Finance Reports" autoFocus />
              </div>
              <div className="form-group">
                <label className="form-label">Parent Folder (optional)</label>
                <select className="form-select" value={newFolderParent} onChange={(e) => setNewFolderParent(e.target.value)}>
                  <option value="">-- Root level --</option>
                  {getFlatFolders(folders).map((f) => (
                    <option key={f.id} value={f.id}>{"  ".repeat(f.level) + f.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="card-footer" style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button className="btn btn-secondary" onClick={() => setShowCreateModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={createFolder}>Create Folder</button>
            </div>
          </div>
        </div>
      )}

      {/* Move Dashboard Modal */}
      {showMoveModal && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }} onClick={() => setShowMoveModal(false)}>
          <div className="card" style={{ width: "400px" }} onClick={(e) => e.stopPropagation()}>
            <div className="card-header"><span className="card-title">Move Dashboard</span></div>
            <div className="card-body">
              <p style={{ marginBottom: "16px", color: "var(--text-secondary)" }}>
                Move <strong>"{moveDashboardName}"</strong> to:
              </p>
              <div className="form-group">
                <select className="form-select" value={selectedFolderId} onChange={(e) => setSelectedFolderId(e.target.value)}>
                  <option value="">Root (No folder)</option>
                  {getFlatFolders(folders).map((f) => (
                    <option key={f.id} value={f.id}>{"  ".repeat(f.level) + f.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="card-footer" style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button className="btn btn-secondary" onClick={() => setShowMoveModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={moveDashboard}>Move</button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}

