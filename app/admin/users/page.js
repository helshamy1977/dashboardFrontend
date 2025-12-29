"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Layout, { Icons } from "../../../components/Layout";
import { useAuth } from "../../../contexts/AuthContext";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export default function AdminUsersPage() {
  const { user: currentUser, loading: authLoading, isAdmin: checkIsAdmin, authFetch, tenant } = useAuth();
  const router = useRouter();
  
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Tab state
  const [activeTab, setActiveTab] = useState("users"); // "users" | "invitations"
  
  // Create/Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [formData, setFormData] = useState({
    email: "",
    name: "",
    password: "",
    role_ids: [],
    must_change_password: true,
    is_active: true,
    send_invite_email: false, // NEW: Option to send invitation email
  });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  
  // Invite modal
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteFormData, setInviteFormData] = useState({
    email: "",
    name: "",
    role_ids: [],
    message: "",
  });
  const [sendingInvite, setSendingInvite] = useState(false);
  const [inviteError, setInviteError] = useState(null);
  
  // Delete confirmation
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingUser, setDeletingUser] = useState(null);
  const [deleting, setDeleting] = useState(false);
  
  // Password reset
  const [resetOpen, setResetOpen] = useState(false);
  const [resetUser, setResetUser] = useState(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetting, setResetting] = useState(false);
  
  // Resend invitation
  const [resendingInviteId, setResendingInviteId] = useState(null);

  // Check if current user is admin (using AuthContext)
  const isAdmin = checkIsAdmin();

  useEffect(() => {
    if (!authLoading && authFetch) {
      loadUsers();
      loadRoles();
      loadInvitations();
    }
  }, [authLoading, authFetch]);

  async function loadUsers() {
    if (!authFetch) return;
    
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch(`${API_BASE}/api/admin/users`);
      
      if (res.status === 401) {
        setError("Unauthorized - Please login as admin");
        return;
      }
      
      if (res.status === 404) {
        setError("Users endpoint not found. Please check backend configuration.");
        return;
      }
      
      if (!res.ok) {
        const text = await res.text();
        setError(`Failed to load users: ${text || res.status}`);
        return;
      }
      
      const data = await res.json();
      setUsers(data.users || data || []);
    } catch (err) {
      setError(`Network error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }
  
  async function loadInvitations() {
    if (!authFetch) return;
    
    try {
      const res = await authFetch(`${API_BASE}/api/tenant/invitations`);
      
      if (res.ok) {
        const data = await res.json();
        setInvitations(data.invitations || data || []);
      } else {
        console.error("Failed to load invitations");
        setInvitations([]);
      }
    } catch (err) {
      console.error("Error loading invitations:", err.message);
      setInvitations([]);
    }
  }

  async function loadRoles() {
    if (!authFetch) return;
    
    try {
      const res = await authFetch(`${API_BASE}/api/admin/roles`);
      
      if (res.ok) {
        const data = await res.json();
        setRoles(data.roles || data || []);
      } else {
        console.error("Failed to load roles for user assignment");
        setRoles([]);
      }
    } catch (err) {
      console.error("Error loading roles:", err.message);
      setRoles([]);
    }
  }

  function openCreateModal() {
    setEditingUser(null);
    setFormData({
      email: "",
      name: "",
      password: "",
      role_ids: [],
      must_change_password: true,
      is_active: true,
      send_invite_email: false,
    });
    setSaveError(null);
    setModalOpen(true);
  }
  
  function openInviteModal() {
    setInviteFormData({
      email: "",
      name: "",
      role_ids: [],
      message: "",
    });
    setInviteError(null);
    setInviteModalOpen(true);
  }
  
  async function sendInvitation(e) {
    e.preventDefault();
    setSendingInvite(true);
    setInviteError(null);
    
    try {
      const res = await authFetch(`${API_BASE}/api/tenant/users/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(inviteFormData),
      });
      
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || `Error ${res.status}`);
      }
      
      setInviteModalOpen(false);
      loadInvitations();
      alert("Invitation sent successfully!");
    } catch (err) {
      setInviteError(err.message);
    } finally {
      setSendingInvite(false);
    }
  }
  
  async function resendInvitation(inviteId) {
    setResendingInviteId(inviteId);
    try {
      const res = await authFetch(`${API_BASE}/api/tenant/invitations/${inviteId}/resend`, {
        method: "POST",
      });
      
      if (!res.ok) throw new Error("Failed to resend invitation");
      
      alert("Invitation resent successfully!");
    } catch (err) {
      alert("Error resending invitation: " + err.message);
    } finally {
      setResendingInviteId(null);
    }
  }
  
  async function cancelInvitation(inviteId) {
    if (!confirm("Cancel this invitation?")) return;
    
    try {
      const res = await authFetch(`${API_BASE}/api/tenant/invitations/${inviteId}`, {
        method: "DELETE",
      });
      
      if (!res.ok) throw new Error("Failed to cancel invitation");
      
      loadInvitations();
    } catch (err) {
      alert("Error canceling invitation: " + err.message);
    }
  }

  function openEditModal(user) {
    setEditingUser(user);
    setFormData({
      email: user.email,
      name: user.name || "",
      password: "", // Don't show existing password
      role_ids: user.roles?.map(r => r.id) || [],
      must_change_password: user.must_change_password || false,
      is_active: user.is_active !== false,
    });
    setSaveError(null);
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditingUser(null);
    setSaveError(null);
  }

  async function saveUser(e) {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);

    // Check if user is authenticated
    if (!authFetch) {
      setSaveError("Not authenticated. Please log in and try again.");
      setSaving(false);
      return;
    }

    try {
      const payload = {
        email: formData.email,
        name: formData.name,
        role_ids: formData.role_ids,
        must_change_password: formData.must_change_password,
        is_active: formData.is_active,
      };
      
      // Only include password if creating new user or if password field is filled
      if (!editingUser || formData.password) {
        payload.password = formData.password;
      }

      let res;
      if (editingUser) {
        res = await authFetch(`${API_BASE}/api/admin/users/${editingUser.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } else {
        if (!formData.password) {
          throw new Error("Password is required for new users");
        }
        res = await authFetch(`${API_BASE}/api/admin/users`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }

      if (!res.ok) {
        let errorMessage = `Error ${res.status}`;
        try {
          const errorData = await res.json();
          errorMessage = errorData.message || errorData.error || errorMessage;
        } catch {
        const text = await res.text();
          if (text) {
            try {
              const errorData = JSON.parse(text);
              errorMessage = errorData.message || errorData.error || errorMessage;
            } catch {
              errorMessage = text.substring(0, 200) || errorMessage;
            }
          }
        }
        throw new Error(errorMessage);
      }

      closeModal();
      loadUsers();
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteUser() {
    if (!deletingUser) return;
    setDeleting(true);

    try {
      const res = await authFetch(`${API_BASE}/api/admin/users/${deletingUser.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        throw new Error("Failed to delete user");
      }

      setDeleteOpen(false);
      setDeletingUser(null);
      loadUsers();
    } catch (err) {
      alert("Error deleting user: " + err.message);
    } finally {
      setDeleting(false);
    }
  }

  async function resetPassword() {
    if (!resetUser || !newPassword) return;
    setResetting(true);

    try {
      const res = await authFetch(`${API_BASE}/api/admin/users/${resetUser.id}/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          password: newPassword,
          must_change_password: true,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to reset password");
      }

      setResetOpen(false);
      setResetUser(null);
      setNewPassword("");
      loadUsers();
      alert("Password reset successfully. User will be required to change it on next login.");
    } catch (err) {
      alert("Error resetting password: " + err.message);
    } finally {
      setResetting(false);
    }
  }

  async function toggleUserStatus(userData) {
    try {
      const res = await authFetch(`${API_BASE}/api/admin/users/${userData.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !userData.is_active }),
      });

      if (!res.ok) {
        throw new Error("Failed to update user status");
      }

      loadUsers();
    } catch (err) {
      alert("Error updating user: " + err.message);
    }
  }

  function formatDate(dateStr) {
    if (!dateStr) return "Never";
    return new Date(dateStr).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  if (authLoading) {
    return (
      <Layout activeSection="admin-users">
        <div className="empty-state">
          <p>Loading...</p>
        </div>
      </Layout>
    );
  }

  if (!isAdmin) {
    return (
      <Layout activeSection="admin-users">
        <div className="page-header">
          <h1 className="page-title">Access Denied</h1>
          <p className="page-subtitle">You need Admin privileges to access this page.</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout activeSection="admin-users">
      <div className="page-header">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "16px" }}>
          <div>
            <h1 className="page-title">User Management</h1>
            <p className="page-subtitle">Create and manage user accounts, send invitations, assign roles, and control access</p>
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            <button className="btn btn-secondary" onClick={openInviteModal}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                <polyline points="22,6 12,13 2,6" />
              </svg>
              Send Invitation
            </button>
            <button className="btn btn-primary" onClick={openCreateModal}>
              {Icons.plus}
              Add User
            </button>
          </div>
        </div>
      </div>
      
      {/* Tabs */}
      <div style={{ marginBottom: "24px", borderBottom: "1px solid var(--border-default)" }}>
        <div style={{ display: "flex", gap: "32px" }}>
          <button
            onClick={() => setActiveTab("users")}
            style={{
              padding: "12px 0",
              border: "none",
              background: "none",
              color: activeTab === "users" ? "var(--accent-blue)" : "var(--text-secondary)",
              borderBottom: activeTab === "users" ? "2px solid var(--accent-blue)" : "2px solid transparent",
              fontWeight: "600",
              cursor: "pointer",
              fontSize: "14px",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            Users
            <span style={{
              padding: "2px 8px",
              borderRadius: "12px",
              background: activeTab === "users" ? "rgba(59, 130, 246, 0.1)" : "var(--bg-tertiary)",
              color: activeTab === "users" ? "var(--accent-blue)" : "var(--text-tertiary)",
              fontSize: "12px",
              fontWeight: "600",
            }}>
              {users.length}
            </span>
          </button>
          <button
            onClick={() => setActiveTab("invitations")}
            style={{
              padding: "12px 0",
              border: "none",
              background: "none",
              color: activeTab === "invitations" ? "var(--accent-blue)" : "var(--text-secondary)",
              borderBottom: activeTab === "invitations" ? "2px solid var(--accent-blue)" : "2px solid transparent",
              fontWeight: "600",
              cursor: "pointer",
              fontSize: "14px",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            Pending Invitations
            {invitations.length > 0 && (
              <span style={{
                padding: "2px 8px",
                borderRadius: "12px",
                background: activeTab === "invitations" ? "rgba(59, 130, 246, 0.1)" : "var(--bg-tertiary)",
                color: activeTab === "invitations" ? "var(--accent-blue)" : "var(--text-tertiary)",
                fontSize: "12px",
                fontWeight: "600",
              }}>
                {invitations.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid-3" style={{ marginBottom: "24px" }}>
        <div className="card" style={{ padding: "20px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div style={{ width: "48px", height: "48px", borderRadius: "var(--radius-lg)", background: "rgba(59, 130, 246, 0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-blue)" strokeWidth="2" width="24" height="24">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </div>
            <div>
              <div style={{ fontSize: "24px", fontWeight: "700", color: "var(--text-primary)" }}>{users.length}</div>
              <div style={{ fontSize: "13px", color: "var(--text-secondary)" }}>Total Users</div>
            </div>
          </div>
        </div>
        <div className="card" style={{ padding: "20px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div style={{ width: "48px", height: "48px", borderRadius: "var(--radius-lg)", background: "rgba(34, 197, 94, 0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-green)" strokeWidth="2" width="24" height="24">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22,4 12,14.01 9,11.01" />
              </svg>
            </div>
            <div>
              <div style={{ fontSize: "24px", fontWeight: "700", color: "var(--text-primary)" }}>{users.filter(u => u.is_active !== false).length}</div>
              <div style={{ fontSize: "13px", color: "var(--text-secondary)" }}>Active Users</div>
            </div>
          </div>
        </div>
        <div className="card" style={{ padding: "20px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div style={{ width: "48px", height: "48px", borderRadius: "var(--radius-lg)", background: "rgba(251, 191, 36, 0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-amber)" strokeWidth="2" width="24" height="24">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </div>
            <div>
              <div style={{ fontSize: "24px", fontWeight: "700", color: "var(--text-primary)" }}>{users.filter(u => u.must_change_password).length}</div>
              <div style={{ fontSize: "13px", color: "var(--text-secondary)" }}>Pending Password Change</div>
            </div>
          </div>
        </div>
      </div>

      {loading && (
        <div className="empty-state">
          <p>Loading users...</p>
        </div>
      )}

      {error && (
        <div style={{ padding: "16px", background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.2)", borderRadius: "var(--radius-lg)", color: "var(--accent-red)", marginBottom: "20px" }}>
          <strong>Error:</strong> {error}
        </div>
      )}

      {!loading && !error && activeTab === "users" && (
        <div className="card">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: "200px" }}>User</th>
                <th style={{ width: "200px" }}>Email</th>
                <th style={{ width: "250px" }}>Roles & Permissions</th>
                <th style={{ width: "100px" }}>Status</th>
                <th style={{ width: "150px" }}>Last Login</th>
                <th style={{ width: "180px" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                      <div style={{ 
                        width: "36px", 
                        height: "36px", 
                        borderRadius: "50%", 
                        background: "var(--accent-blue)", 
                        display: "flex", 
                        alignItems: "center", 
                        justifyContent: "center",
                        color: "white",
                        fontWeight: "600",
                        fontSize: "14px",
                      }}>
                        {(user.name || user.email || "?")[0].toUpperCase()}
                      </div>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                          <span style={{ fontWeight: "500" }}>{user.name || "(No name)"}</span>
                          {user.is_tenant_owner && (
                            <span style={{ 
                              fontSize: "10px", 
                              padding: "2px 6px", 
                              background: "linear-gradient(135deg, #f59e0b, #d97706)", 
                              color: "white", 
                              borderRadius: "4px",
                              fontWeight: "600",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px"
                            }}>
                              <svg viewBox="0 0 24 24" fill="currentColor" width="10" height="10">
                                <path d="M12 2L2 7l10 5 5-5L12 2zm0 18L2 17l10-5 10 5-10 5z"/>
                              </svg>
                              Admin
                            </span>
                          )}
                        </div>
                        {user.is_tenant_owner && (
                          <div style={{ fontSize: "11px", color: "var(--text-tertiary)", marginTop: "2px" }}>
                            Full system access
                          </div>
                        )}
                        {user.must_change_password && (
                          <span style={{ fontSize: "11px", color: "var(--accent-amber)", display: "flex", alignItems: "center", gap: "4px", marginTop: "2px" }}>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="12" height="12">
                              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                              <line x1="12" y1="9" x2="12" y2="13" />
                              <line x1="12" y1="17" x2="12.01" y2="17" />
                            </svg>
                            Must change password
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td style={{ fontFamily: "var(--font-mono)", fontSize: "13px" }}>{user.email}</td>
                  <td>
                    <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                      {user.roles?.map((role) => (
                        <span 
                          key={role.id} 
                          className={`status-badge ${role.name === "Admin" ? "status-success" : role.name === "Analyst" ? "status-info" : "status-default"}`}
                        >
                          {role.name}
                        </span>
                      ))}
                      {(!user.roles || user.roles.length === 0) && (
                        <span className="status-badge status-warning">No roles</span>
                      )}
                    </div>
                  </td>
                  <td>
                    <span className={`status-badge ${user.is_active !== false ? "status-success" : "status-error"}`}>
                      {user.is_active !== false ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
                    {formatDate(user.last_login)}
                  </td>
                  <td>
                    <div className="action-group">
                      <button className="btn btn-ghost btn-sm" onClick={() => openEditModal(user)} title="Edit user">
                        {Icons.edit}
                      </button>
                      <button 
                        className="btn btn-ghost btn-sm" 
                        onClick={() => { setResetUser(user); setResetOpen(true); }}
                        title="Reset password"
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                        </svg>
                      </button>
                      <button 
                        className="btn btn-ghost btn-sm"
                        onClick={() => toggleUserStatus(user)}
                        title={user.is_active !== false ? "Deactivate" : "Activate"}
                      >
                        {user.is_active !== false ? (
                          <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-amber)" strokeWidth="2" width="16" height="16">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
                          </svg>
                        ) : (
                          <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-green)" strokeWidth="2" width="16" height="16">
                            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                            <polyline points="22,4 12,14.01 9,11.01" />
                          </svg>
                        )}
                      </button>
                      {user.email !== currentUser?.email && (
                        <button 
                          className="btn btn-ghost btn-sm"
                          onClick={() => { setDeletingUser(user); setDeleteOpen(true); }}
                          title="Delete user"
                        >
                          {Icons.trash}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      
      {/* Invitations Tab */}
      {!loading && !error && activeTab === "invitations" && (
        <div className="card">
          {invitations.length === 0 ? (
            <div className="empty-state" style={{ padding: "60px 20px" }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="48" height="48" style={{ margin: "0 auto 16px", opacity: 0.3 }}>
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                <polyline points="22,6 12,13 2,6" />
              </svg>
              <h3 style={{ fontSize: "16px", fontWeight: "600", marginBottom: "8px", color: "var(--text-primary)" }}>No Pending Invitations</h3>
              <p style={{ color: "var(--text-secondary)", marginBottom: "20px" }}>Send invitations to add new team members</p>
              <button className="btn btn-primary" onClick={openInviteModal}>
                Send Invitation
              </button>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Name</th>
                  <th>Roles</th>
                  <th>Invited</th>
                  <th>Expires</th>
                  <th style={{ width: "180px" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {invitations.map((invite) => (
                  <tr key={invite.id}>
                    <td style={{ fontFamily: "var(--font-mono)", fontSize: "13px" }}>{invite.email}</td>
                    <td>{invite.name || "(Not provided)"}</td>
                    <td>
                      <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                        {invite.roles?.map((role) => (
                          <span key={role.id} className="status-badge status-info">
                            {role.name}
                          </span>
                        ))}
                        {(!invite.roles || invite.roles.length === 0) && (
                          <span className="status-badge status-default">No roles assigned</span>
                        )}
                      </div>
                    </td>
                    <td style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
                      {formatDate(invite.created_at)}
                    </td>
                    <td style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
                      {invite.expires_at ? formatDate(invite.expires_at) : "Never"}
                    </td>
                    <td>
                      <div className="action-group">
                        <button 
                          className="btn btn-ghost btn-sm" 
                          onClick={() => resendInvitation(invite.id)}
                          disabled={resendingInviteId === invite.id}
                          title="Resend invitation email"
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                            <polyline points="23 4 23 10 17 10" />
                            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                          </svg>
                        </button>
                        <button 
                          className="btn btn-ghost btn-sm"
                          onClick={() => cancelInvitation(invite.id)}
                          title="Cancel invitation"
                        >
                          {Icons.trash}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Create/Edit User Modal */}
      {modalOpen && (
        <div 
          className="modal-overlay" 
          onClick={(e) => {
            // Only close if clicking directly on the overlay, not on any child elements
            if (e.target === e.currentTarget) {
              closeModal();
            }
          }}
        >
          <div className="modal-content" style={{ maxWidth: "500px" }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: "18px", fontWeight: "600", marginBottom: "20px" }}>
              {editingUser ? "Edit User" : "Create New User"}
            </h2>

            <form onSubmit={saveUser} onKeyDown={(e) => {
              // Prevent form submission on Enter key unless it's the submit button
              if (e.key === 'Enter' && e.target.tagName !== 'BUTTON' && e.target.type !== 'submit') {
                e.preventDefault();
              }
            }}>
              <div className="form-group">
                <label className="form-label">Email *</label>
                <input
                  type="email"
                  className="form-input"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  onKeyDown={(e) => {
                    // Prevent Enter from submitting form while typing
                    if (e.key === 'Enter') {
                      e.preventDefault();
                    }
                  }}
                  placeholder="user@example.com"
                  required
                  disabled={!!editingUser}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input
                  type="text"
                  className="form-input"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  onKeyDown={(e) => {
                    // Prevent Enter from submitting form while typing
                    if (e.key === 'Enter') {
                      e.preventDefault();
                    }
                  }}
                  placeholder="John Doe"
                />
              </div>

              <div className="form-group">
                <label className="form-label">
                  {editingUser ? "New Password (leave empty to keep current)" : "Password *"}
                </label>
                <input
                  type="password"
                  className="form-input"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  onKeyDown={(e) => {
                    // Prevent Enter from submitting form while typing
                    if (e.key === 'Enter') {
                      e.preventDefault();
                    }
                  }}
                  placeholder="••••••••"
                  required={!editingUser}
                  minLength={8}
                />
                {!editingUser && (
                  <small style={{ color: "var(--text-tertiary)", fontSize: "12px" }}>
                    Minimum 8 characters
                  </small>
                )}
              </div>

              <div className="form-group">
                <label className="form-label">Roles</label>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "12px", background: "var(--bg-tertiary)", borderRadius: "var(--radius-md)" }}>
                  {roles.map((role) => (
                    <label key={role.id} style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={formData.role_ids.includes(role.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setFormData({ ...formData, role_ids: [...formData.role_ids, role.id] });
                          } else {
                            setFormData({ ...formData, role_ids: formData.role_ids.filter(id => id !== role.id) });
                          }
                        }}
                        style={{ width: "16px", height: "16px" }}
                      />
                      <span style={{ fontWeight: "500" }}>{role.name}</span>
                      {role.description && (
                        <span style={{ color: "var(--text-tertiary)", fontSize: "12px" }}>- {role.description}</span>
                      )}
                    </label>
                  ))}
                </div>
              </div>

              <div className="form-row" style={{ marginTop: "16px" }}>
                <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={formData.must_change_password}
                    onChange={(e) => setFormData({ ...formData, must_change_password: e.target.checked })}
                    style={{ width: "16px", height: "16px" }}
                  />
                  <span>Require password change on first login</span>
                </label>
              </div>

              <div className="form-row">
                <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={formData.is_active}
                    onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                    style={{ width: "16px", height: "16px" }}
                  />
                  <span>Account is active</span>
                </label>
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
                  {saving ? "Saving..." : editingUser ? "Save Changes" : "Create User"}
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
            <h2 style={{ fontSize: "18px", marginBottom: "12px", color: "var(--accent-red)" }}>Delete User?</h2>
            <p style={{ marginBottom: "16px", color: "var(--text-secondary)" }}>
              Are you sure you want to delete <strong>{deletingUser?.name || deletingUser?.email}</strong>?
              This action cannot be undone.
            </p>
            <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
              <button className="btn btn-secondary" onClick={() => setDeleteOpen(false)} disabled={deleting}>
                Cancel
              </button>
              <button className="btn btn-danger" onClick={deleteUser} disabled={deleting}>
                {deleting ? "Deleting..." : "Delete User"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Password Reset Modal */}
      {resetOpen && (
        <div className="modal-overlay" onClick={() => setResetOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: "18px", marginBottom: "12px" }}>Reset Password</h2>
            <p style={{ marginBottom: "16px", color: "var(--text-secondary)" }}>
              Set a new temporary password for <strong>{resetUser?.name || resetUser?.email}</strong>.
              They will be required to change it on next login.
            </p>
            <div className="form-group">
              <label className="form-label">New Temporary Password</label>
              <input
                type="password"
                className="form-input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
                minLength={8}
              />
            </div>
            <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end", marginTop: "20px" }}>
              <button className="btn btn-secondary" onClick={() => { setResetOpen(false); setNewPassword(""); }} disabled={resetting}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={resetPassword} disabled={resetting || !newPassword || newPassword.length < 8}>
                {resetting ? "Resetting..." : "Reset Password"}
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Invite User Modal */}
      {inviteModalOpen && (
        <div className="modal-overlay" onClick={() => setInviteModalOpen(false)}>
          <div className="modal-content" style={{ maxWidth: "500px" }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: "18px", fontWeight: "600", marginBottom: "8px" }}>
              Send User Invitation
            </h2>
            <p style={{ fontSize: "13px", color: "var(--text-secondary)", marginBottom: "20px" }}>
              Invite a new user to join {tenant?.name || "your organization"}. They will receive an email with a secure link to set up their account.
            </p>

            <form onSubmit={sendInvitation}>
              <div className="form-group">
                <label className="form-label">Email Address *</label>
                <input
                  type="email"
                  className="form-input"
                  value={inviteFormData.email}
                  onChange={(e) => setInviteFormData({ ...inviteFormData, email: e.target.value })}
                  placeholder="colleague@company.com"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Full Name (Optional)</label>
                <input
                  type="text"
                  className="form-input"
                  value={inviteFormData.name}
                  onChange={(e) => setInviteFormData({ ...inviteFormData, name: e.target.value })}
                  placeholder="John Doe"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Assign Roles</label>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "12px", background: "var(--bg-tertiary)", borderRadius: "var(--radius-md)", maxHeight: "200px", overflowY: "auto" }}>
                  {roles.length === 0 && (
                    <div style={{ color: "var(--text-tertiary)", fontSize: "13px", padding: "8px" }}>
                      No roles available. Create roles first.
                    </div>
                  )}
                  {roles.map((role) => (
                    <label key={role.id} style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={inviteFormData.role_ids.includes(role.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setInviteFormData({ ...inviteFormData, role_ids: [...inviteFormData.role_ids, role.id] });
                          } else {
                            setInviteFormData({ ...inviteFormData, role_ids: inviteFormData.role_ids.filter(id => id !== role.id) });
                          }
                        }}
                        style={{ width: "16px", height: "16px" }}
                      />
                      <span style={{ fontWeight: "500" }}>{role.name}</span>
                      {role.description && (
                        <span style={{ color: "var(--text-tertiary)", fontSize: "12px" }}>- {role.description}</span>
                      )}
                    </label>
                  ))}
                </div>
                <small style={{ color: "var(--text-tertiary)", fontSize: "12px", marginTop: "4px", display: "block" }}>
                  You can assign roles now or after they accept the invitation
                </small>
              </div>

              <div className="form-group">
                <label className="form-label">Personal Message (Optional)</label>
                <textarea
                  className="form-input"
                  rows="3"
                  value={inviteFormData.message}
                  onChange={(e) => setInviteFormData({ ...inviteFormData, message: e.target.value })}
                  placeholder="Add a personal message to the invitation email..."
                  style={{ resize: "vertical" }}
                />
              </div>

              {inviteError && (
                <div style={{ marginTop: "16px", padding: "12px", background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.2)", borderRadius: "var(--radius-md)", color: "var(--accent-red)", fontSize: "13px" }}>
                  {inviteError}
                </div>
              )}

              <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end", marginTop: "24px" }}>
                <button type="button" className="btn btn-secondary" onClick={() => setInviteModalOpen(false)} disabled={sendingInvite}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={sendingInvite}>
                  {sendingInvite ? "Sending..." : "Send Invitation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}

