"use client";

import { useState, useEffect } from "react";
import Layout from "../../../components/Layout";

const API_BASE = "http://127.0.0.1:8000";

export default function GroupsManagement() {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Create group modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupDescription, setNewGroupDescription] = useState("");
  
  // Group detail drawer
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [groupMembers, setGroupMembers] = useState([]);
  const [groupRoles, setGroupRoles] = useState([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  
  // Add member modal
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [allUsers, setAllUsers] = useState([]);
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  
  // Add role modal
  const [showAddRoleModal, setShowAddRoleModal] = useState(false);
  const [availableRoles, setAvailableRoles] = useState([]);
  const [selectedRoleName, setSelectedRoleName] = useState("");

  useEffect(() => {
    loadGroups();
    loadAvailableRoles();
  }, []);

  async function loadGroups() {
    setLoading(true);
    try {
      const resp = await fetch(`${API_BASE}/api/groups`, {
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
      if (!resp.ok) throw new Error("Failed to load groups");
      const data = await resp.json();
      setGroups(data.groups || []);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadAvailableRoles() {
    try {
      const resp = await fetch(`${API_BASE}/api/roles`, {
        credentials: "include",
      });
      if (resp.ok) {
        const data = await resp.json();
        setAvailableRoles(data.roles || []);
      }
    } catch (err) {
      console.error("Failed to load roles:", err);
    }
  }

  async function loadGroupDetails(group) {
    setSelectedGroup(group);
    setLoadingDetail(true);
    try {
      const resp = await fetch(`${API_BASE}/api/groups/${group.id}`, {
        credentials: "include",
      });
      if (!resp.ok) throw new Error("Failed to load group details");
      const data = await resp.json();
      setGroupMembers(data.members || []);
      setGroupRoles(data.roles || []);
    } catch (err) {
      console.error("Failed to load group details:", err);
    } finally {
      setLoadingDetail(false);
    }
  }

  async function createGroup() {
    if (!newGroupName.trim()) return;
    try {
      const resp = await fetch(`${API_BASE}/api/groups`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: newGroupName,
          description: newGroupDescription,
        }),
      });
      if (!resp.ok) throw new Error("Failed to create group");
      setShowCreateModal(false);
      setNewGroupName("");
      setNewGroupDescription("");
      loadGroups();
    } catch (err) {
      alert("Error: " + err.message);
    }
  }

  async function deleteGroup(groupId) {
    if (!confirm("Are you sure you want to delete this group?")) return;
    try {
      const resp = await fetch(`${API_BASE}/api/groups/${groupId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!resp.ok) throw new Error("Failed to delete group");
      if (selectedGroup?.id === groupId) {
        setSelectedGroup(null);
      }
      loadGroups();
    } catch (err) {
      alert("Error: " + err.message);
    }
  }

  async function loadAllUsers() {
    try {
      const resp = await fetch(`${API_BASE}/api/users`, {
        credentials: "include",
      });
      if (resp.ok) {
        const data = await resp.json();
        setAllUsers(data.users || []);
      }
    } catch (err) {
      console.error("Failed to load users:", err);
    }
  }

  async function addMembers() {
    if (selectedUserIds.length === 0) return;
    try {
      const resp = await fetch(
        `${API_BASE}/api/groups/${selectedGroup.id}/members`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ userIds: selectedUserIds }),
        }
      );
      if (!resp.ok) throw new Error("Failed to add members");
      setShowAddMemberModal(false);
      setSelectedUserIds([]);
      loadGroupDetails(selectedGroup);
      loadGroups();
    } catch (err) {
      alert("Error: " + err.message);
    }
  }

  async function removeMember(userId) {
    try {
      const resp = await fetch(
        `${API_BASE}/api/groups/${selectedGroup.id}/members/${userId}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );
      if (!resp.ok) throw new Error("Failed to remove member");
      loadGroupDetails(selectedGroup);
      loadGroups();
    } catch (err) {
      alert("Error: " + err.message);
    }
  }

  async function addRole() {
    if (!selectedRoleName) return;
    try {
      const resp = await fetch(
        `${API_BASE}/api/groups/${selectedGroup.id}/roles`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ roleName: selectedRoleName }),
        }
      );
      if (!resp.ok) throw new Error("Failed to add role");
      setShowAddRoleModal(false);
      setSelectedRoleName("");
      loadGroupDetails(selectedGroup);
    } catch (err) {
      alert("Error: " + err.message);
    }
  }

  async function removeRole(roleName) {
    try {
      const resp = await fetch(
        `${API_BASE}/api/groups/${selectedGroup.id}/roles/${encodeURIComponent(roleName)}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );
      if (!resp.ok) throw new Error("Failed to remove role");
      loadGroupDetails(selectedGroup);
    } catch (err) {
      alert("Error: " + err.message);
    }
  }

  return (
    <Layout>
      <div className="page-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "24px" }}>
        <div>
          <h1 className="page-title">Groups</h1>
          <p className="page-subtitle">Manage user groups for permission assignment</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Create Group
        </button>
      </div>

      {loading ? (
        <div className="empty-state"><p>Loading groups...</p></div>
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
            The Groups API requires authentication. Please ensure you're logged in and your session is valid.
          </p>
          <p style={{ fontSize: "12px", color: "var(--text-tertiary)" }}>
            Backend endpoint: <code style={{ background: "var(--bg-tertiary)", padding: "2px 6px", borderRadius: "4px" }}>GET /api/groups</code>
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
          <h3 style={{ fontSize: "18px", fontWeight: "600", marginBottom: "8px" }}>Groups Endpoint Not Available</h3>
          <p style={{ color: "var(--text-secondary)", marginBottom: "16px" }}>
            The backend Groups API endpoint is not yet implemented or not found.
          </p>
          <p style={{ fontSize: "12px", color: "var(--text-tertiary)" }}>
            Required endpoint: <code style={{ background: "var(--bg-tertiary)", padding: "2px 6px", borderRadius: "4px" }}>GET /api/groups</code>
          </p>
        </div>
      ) : error ? (
        <div className="empty-state"><p style={{ color: "var(--accent-red)" }}>{error}</p></div>
      ) : (
        <div style={{ display: "flex", gap: "24px" }}>
          <div style={{ flex: "1" }}>
            <div className="card">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Members</th>
                    <th>Roles</th>
                    <th>Created</th>
                    <th style={{ width: "80px" }}></th>
                  </tr>
                </thead>
                <tbody>
                  {groups.length === 0 ? (
                    <tr>
                      <td colSpan="5" style={{ textAlign: "center", padding: "40px", color: "var(--text-tertiary)" }}>
                        No groups yet. Create one to get started.
                      </td>
                    </tr>
                  ) : (
                    groups.map((group) => (
                      <tr key={group.id} style={{ cursor: "pointer", background: selectedGroup?.id === group.id ? "var(--bg-elevated)" : undefined }} onClick={() => loadGroupDetails(group)}>
                        <td className="name-cell">
                          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            <div style={{ width: "32px", height: "32px", borderRadius: "6px", background: "var(--accent-purple)", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontSize: "14px", fontWeight: "600" }}>
                              {group.name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <div style={{ fontWeight: "500" }}>{group.name}</div>
                              {group.description && <div style={{ fontSize: "11px", color: "var(--text-tertiary)" }}>{group.description}</div>}
                            </div>
                          </div>
                        </td>
                        <td>{group.memberCount || 0}</td>
                        <td>
                          {(group.roles || []).slice(0, 2).map((r, i) => (
                            <span key={i} className="widget-tag" style={{ marginRight: "4px" }}>{r}</span>
                          ))}
                          {(group.roles || []).length > 2 && <span className="widget-tag">+{group.roles.length - 2}</span>}
                        </td>
                        <td style={{ color: "var(--text-tertiary)", fontSize: "12px" }}>
                          {group.createdAt ? new Date(group.createdAt).toLocaleDateString() : "-"}
                        </td>
                        <td>
                          <button className="widget-action-btn danger" onClick={(e) => { e.stopPropagation(); deleteGroup(group.id); }} title="Delete group">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                              <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                            </svg>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {selectedGroup && (
            <div style={{ width: "360px", flexShrink: 0 }}>
              <div className="card">
                <div className="card-header">
                  <span className="card-title">{selectedGroup.name}</span>
                  <button className="widget-action-btn" onClick={() => setSelectedGroup(null)}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16"><path d="M18 6L6 18M6 6l12 12" /></svg>
                  </button>
                </div>
                <div className="card-body">
                  {loadingDetail ? (
                    <p style={{ color: "var(--text-tertiary)" }}>Loading...</p>
                  ) : (
                    <>
                      <div style={{ marginBottom: "20px" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                          <span style={{ fontSize: "12px", fontWeight: "600", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.5px" }}>Members ({groupMembers.length})</span>
                          <button className="btn btn-secondary btn-sm" onClick={() => { loadAllUsers(); setShowAddMemberModal(true); }}>+ Add</button>
                        </div>
                        {groupMembers.length === 0 ? (
                          <p style={{ color: "var(--text-tertiary)", fontSize: "13px" }}>No members yet</p>
                        ) : (
                          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                            {groupMembers.map((member) => (
                              <div key={member.userId} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 10px", background: "var(--bg-tertiary)", borderRadius: "6px" }}>
                                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                  <div style={{ width: "24px", height: "24px", borderRadius: "50%", background: "var(--accent-blue)", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontSize: "10px", fontWeight: "600" }}>
                                    {(member.name || member.email || "?").charAt(0).toUpperCase()}
                                  </div>
                                  <div>
                                    <div style={{ fontSize: "13px" }}>{member.name || member.email}</div>
                                    {member.name && <div style={{ fontSize: "11px", color: "var(--text-tertiary)" }}>{member.email}</div>}
                                  </div>
                                </div>
                                <button className="widget-action-btn danger" onClick={() => removeMember(member.userId)} title="Remove member">
                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="12" height="12"><path d="M18 6L6 18M6 6l12 12" /></svg>
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                          <span style={{ fontSize: "12px", fontWeight: "600", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.5px" }}>Assigned Roles ({groupRoles.length})</span>
                          <button className="btn btn-secondary btn-sm" onClick={() => setShowAddRoleModal(true)}>+ Add</button>
                        </div>
                        {groupRoles.length === 0 ? (
                          <p style={{ color: "var(--text-tertiary)", fontSize: "13px" }}>No roles assigned</p>
                        ) : (
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                            {groupRoles.map((role, i) => (
                              <span key={i} style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "4px 10px", background: "var(--bg-tertiary)", border: "1px solid var(--border-default)", borderRadius: "4px", fontSize: "12px" }}>
                                {role}
                                <button style={{ background: "none", border: "none", color: "var(--text-tertiary)", cursor: "pointer", padding: "0", display: "flex" }} onClick={() => removeRole(role)}>
                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="12" height="12"><path d="M18 6L6 18M6 6l12 12" /></svg>
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {showCreateModal && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }} onClick={() => setShowCreateModal(false)}>
          <div className="card" style={{ width: "400px" }} onClick={(e) => e.stopPropagation()}>
            <div className="card-header"><span className="card-title">Create Group</span></div>
            <div className="card-body">
              <div className="form-group">
                <label className="form-label">Group Name</label>
                <input type="text" className="form-input" value={newGroupName} onChange={(e) => setNewGroupName(e.target.value)} placeholder="e.g., Finance Team" autoFocus />
              </div>
              <div className="form-group">
                <label className="form-label">Description (optional)</label>
                <textarea className="form-input" value={newGroupDescription} onChange={(e) => setNewGroupDescription(e.target.value)} placeholder="Describe this group's purpose" rows={3} style={{ resize: "vertical" }} />
              </div>
            </div>
            <div className="card-footer" style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button className="btn btn-secondary" onClick={() => setShowCreateModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={createGroup}>Create Group</button>
            </div>
          </div>
        </div>
      )}

      {showAddMemberModal && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }} onClick={() => setShowAddMemberModal(false)}>
          <div className="card" style={{ width: "400px" }} onClick={(e) => e.stopPropagation()}>
            <div className="card-header"><span className="card-title">Add Members</span></div>
            <div className="card-body" style={{ maxHeight: "300px", overflowY: "auto" }}>
              {allUsers.length === 0 ? (
                <p style={{ color: "var(--text-tertiary)" }}>Loading users...</p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {allUsers.filter((u) => !groupMembers.find((m) => m.userId === u.id)).map((user) => (
                    <label key={user.id} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 10px", background: selectedUserIds.includes(user.id) ? "var(--bg-elevated)" : "var(--bg-tertiary)", borderRadius: "6px", cursor: "pointer" }}>
                      <input type="checkbox" checked={selectedUserIds.includes(user.id)} onChange={(e) => { if (e.target.checked) { setSelectedUserIds([...selectedUserIds, user.id]); } else { setSelectedUserIds(selectedUserIds.filter((id) => id !== user.id)); } }} />
                      <div>
                        <div style={{ fontSize: "13px" }}>{user.name || user.email}</div>
                        {user.name && <div style={{ fontSize: "11px", color: "var(--text-tertiary)" }}>{user.email}</div>}
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </div>
            <div className="card-footer" style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button className="btn btn-secondary" onClick={() => { setShowAddMemberModal(false); setSelectedUserIds([]); }}>Cancel</button>
              <button className="btn btn-primary" onClick={addMembers} disabled={selectedUserIds.length === 0}>Add {selectedUserIds.length > 0 && `(${selectedUserIds.length})`}</button>
            </div>
          </div>
        </div>
      )}

      {showAddRoleModal && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }} onClick={() => setShowAddRoleModal(false)}>
          <div className="card" style={{ width: "400px" }} onClick={(e) => e.stopPropagation()}>
            <div className="card-header"><span className="card-title">Add Role to Group</span></div>
            <div className="card-body">
              <div className="form-group">
                <label className="form-label">Select Role</label>
                <select className="form-select" value={selectedRoleName} onChange={(e) => setSelectedRoleName(e.target.value)}>
                  <option value="">-- Select a role --</option>
                  {availableRoles.filter((r) => !groupRoles.includes(r.name || r)).map((role, i) => (
                    <option key={i} value={role.name || role}>{role.name || role}</option>
                  ))}
                </select>
              </div>
              <p style={{ fontSize: "12px", color: "var(--text-tertiary)", marginTop: "8px" }}>All members of this group will inherit permissions from this role.</p>
            </div>
            <div className="card-footer" style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button className="btn btn-secondary" onClick={() => { setShowAddRoleModal(false); setSelectedRoleName(""); }}>Cancel</button>
              <button className="btn btn-primary" onClick={addRole} disabled={!selectedRoleName}>Add Role</button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}

