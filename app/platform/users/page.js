"use client";

import { useEffect, useState } from "react";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export default function PlatformUsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [resetPasswordModal, setResetPasswordModal] = useState(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetSuccess, setResetSuccess] = useState("");

  useEffect(() => {
    loadUsers();
  }, []);

  function getAuthHeaders() {
    const token = localStorage.getItem("platformAdminToken");
    return token ? { "Authorization": `Bearer ${token}` } : {};
  }

  async function loadUsers() {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/platform/users`, {
        credentials: "include",
        headers: getAuthHeaders(),
      });

      if (!res.ok) throw new Error("Failed to load users");

      const data = await res.json();
      setUsers(data.users || data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function toggleUserStatus(user) {
    setActionLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/platform/users/${user.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        credentials: "include",
        body: JSON.stringify({ is_active: !user.is_active }),
      });

      if (!res.ok) throw new Error("Failed to update user");
      await loadUsers();
    } catch (err) {
      alert("Error: " + err.message);
    } finally {
      setActionLoading(false);
    }
  }

  async function deleteUser(user) {
    if (!confirm(`Are you sure you want to delete user "${user.email}"?`)) {
      return;
    }

    setActionLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/platform/users/${user.id}`, {
        method: "DELETE",
        credentials: "include",
        headers: getAuthHeaders(),
      });

      if (!res.ok) throw new Error("Failed to delete user");
      await loadUsers();
    } catch (err) {
      alert("Error: " + err.message);
    } finally {
      setActionLoading(false);
    }
  }

  async function resetPassword(user) {
    if (!newPassword || newPassword.length < 8) {
      alert("Password must be at least 8 characters");
      return;
    }

    setActionLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/platform/users/${user.id}/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        credentials: "include",
        body: JSON.stringify({ new_password: newPassword }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to reset password");
      }

      setResetSuccess(`Password for ${user.email} has been reset successfully!`);
      setResetPasswordModal(null);
      setNewPassword("");
      
      // Clear success message after 3 seconds
      setTimeout(() => setResetSuccess(""), 3000);
    } catch (err) {
      alert("Error: " + err.message);
    } finally {
      setActionLoading(false);
    }
  }

  function generateRandomPassword() {
    const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%";
    let password = "";
    for (let i = 0; i < 12; i++) {
      password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setNewPassword(password);
  }

  const filteredUsers = users.filter(user => 
    user.email?.toLowerCase().includes(search.toLowerCase()) ||
    user.name?.toLowerCase().includes(search.toLowerCase()) ||
    user.tenant_name?.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <div style={{ padding: "32px" }}>
        <p style={{ color: "#94a3b8" }}>Loading users...</p>
      </div>
    );
  }

  return (
    <div style={{ padding: "32px" }}>
      <div style={{ marginBottom: "24px", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <h1 style={{ fontSize: "24px", fontWeight: "700", color: "white", marginBottom: "8px" }}>Users</h1>
          <p style={{ color: "#94a3b8" }}>Manage users across all tenants</p>
        </div>
        <input
          type="text"
          placeholder="Search users..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{
            padding: "10px 16px",
            background: "#1e293b",
            border: "1px solid #334155",
            borderRadius: "8px",
            color: "white",
            width: "250px",
          }}
        />
      </div>

      {error && (
        <div style={{ padding: "16px", background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.3)", borderRadius: "8px", color: "#f87171", marginBottom: "24px" }}>
          {error}
        </div>
      )}

      <div style={{ background: "#1e293b", borderRadius: "12px", border: "1px solid #334155", overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ borderBottom: "1px solid #334155" }}>
              <th style={{ padding: "12px 16px", textAlign: "left", fontSize: "12px", color: "#64748b", textTransform: "uppercase" }}>User</th>
              <th style={{ padding: "12px 16px", textAlign: "left", fontSize: "12px", color: "#64748b", textTransform: "uppercase" }}>Tenant</th>
              <th style={{ padding: "12px 16px", textAlign: "center", fontSize: "12px", color: "#64748b", textTransform: "uppercase" }}>Role</th>
              <th style={{ padding: "12px 16px", textAlign: "center", fontSize: "12px", color: "#64748b", textTransform: "uppercase" }}>Status</th>
              <th style={{ padding: "12px 16px", textAlign: "center", fontSize: "12px", color: "#64748b", textTransform: "uppercase" }}>Last Login</th>
              <th style={{ padding: "12px 16px", textAlign: "right", fontSize: "12px", color: "#64748b", textTransform: "uppercase" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.map((user) => (
              <tr key={user.id} style={{ borderBottom: "1px solid #334155" }}>
                <td style={{ padding: "16px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    <div style={{ width: "36px", height: "36px", background: "#334155", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontWeight: "600", fontSize: "14px" }}>
                      {user.name?.[0]?.toUpperCase() || user.email?.[0]?.toUpperCase()}
                    </div>
                    <div>
                      <div style={{ fontWeight: "500", color: "white", marginBottom: "2px" }}>{user.name || "-"}</div>
                      <div style={{ fontSize: "12px", color: "#64748b" }}>{user.email}</div>
                    </div>
                  </div>
                </td>
                <td style={{ padding: "16px" }}>
                  <div style={{ fontSize: "13px", color: "#94a3b8" }}>{user.tenant_name || "-"}</div>
                </td>
                <td style={{ padding: "16px", textAlign: "center" }}>
                  {user.is_tenant_owner ? (
                    <span style={{ padding: "4px 8px", borderRadius: "4px", fontSize: "11px", fontWeight: "500", background: "#f59e0b20", color: "#fbbf24" }}>
                      Owner
                    </span>
                  ) : (
                    <span style={{ padding: "4px 8px", borderRadius: "4px", fontSize: "11px", fontWeight: "500", background: "#64748b20", color: "#94a3b8" }}>
                      Member
                    </span>
                  )}
                </td>
                <td style={{ padding: "16px", textAlign: "center" }}>
                  <span style={{
                    padding: "4px 8px",
                    borderRadius: "4px",
                    fontSize: "11px",
                    fontWeight: "500",
                    background: user.is_active ? "#10b98120" : "#ef444420",
                    color: user.is_active ? "#34d399" : "#f87171",
                  }}>
                    {user.is_active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td style={{ padding: "16px", textAlign: "center", color: "#64748b", fontSize: "12px" }}>
                  {user.last_login ? new Date(user.last_login).toLocaleDateString() : "Never"}
                </td>
                <td style={{ padding: "16px", textAlign: "right" }}>
                  <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
                    <button
                      onClick={() => setResetPasswordModal(user)}
                      disabled={actionLoading}
                      style={{
                        padding: "6px 12px",
                        background: "#3b82f620",
                        border: "none",
                        borderRadius: "6px",
                        color: "#60a5fa",
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      Reset Password
                    </button>
                    <button
                      onClick={() => toggleUserStatus(user)}
                      disabled={actionLoading}
                      style={{
                        padding: "6px 12px",
                        background: user.is_active ? "#f59e0b20" : "#10b98120",
                        border: "none",
                        borderRadius: "6px",
                        color: user.is_active ? "#fbbf24" : "#34d399",
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      {user.is_active ? "Deactivate" : "Activate"}
                    </button>
                    <button
                      onClick={() => deleteUser(user)}
                      disabled={actionLoading}
                      style={{
                        padding: "6px 12px",
                        background: "#ef444420",
                        border: "none",
                        borderRadius: "6px",
                        color: "#f87171",
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {filteredUsers.length === 0 && (
          <div style={{ padding: "48px", textAlign: "center", color: "#64748b" }}>
            {search ? "No users match your search" : "No users registered yet"}
          </div>
        )}
      </div>

      {/* Success Message */}
      {resetSuccess && (
        <div style={{
          position: "fixed",
          bottom: "24px",
          right: "24px",
          padding: "16px 24px",
          background: "#10b981",
          color: "white",
          borderRadius: "8px",
          boxShadow: "0 4px 20px rgba(0, 0, 0, 0.3)",
          zIndex: 1000,
          display: "flex",
          alignItems: "center",
          gap: "8px",
        }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
            <path d="M22 11.08V12a10 10 0 11-5.93-9.14" />
            <path d="M22 4L12 14.01l-3-3" />
          </svg>
          {resetSuccess}
        </div>
      )}

      {/* Reset Password Modal */}
      {resetPasswordModal && (
        <div style={{
          position: "fixed",
          inset: 0,
          background: "rgba(0, 0, 0, 0.7)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 1000,
        }}>
          <div style={{
            background: "#1e293b",
            borderRadius: "16px",
            border: "1px solid #334155",
            padding: "24px",
            width: "100%",
            maxWidth: "420px",
            boxShadow: "0 20px 40px rgba(0, 0, 0, 0.4)",
          }}>
            <div style={{ marginBottom: "20px" }}>
              <h2 style={{ fontSize: "18px", fontWeight: "600", color: "white", marginBottom: "8px" }}>
                Reset Password
              </h2>
              <p style={{ color: "#94a3b8", fontSize: "14px" }}>
                Set a new password for <strong style={{ color: "white" }}>{resetPasswordModal.email}</strong>
              </p>
            </div>

            <div style={{ marginBottom: "16px" }}>
              <label style={{ display: "block", marginBottom: "8px", color: "#94a3b8", fontSize: "13px" }}>
                New Password
              </label>
              <div style={{ display: "flex", gap: "8px" }}>
                <input
                  type="text"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password"
                  style={{
                    flex: 1,
                    padding: "10px 14px",
                    background: "#0f172a",
                    border: "1px solid #334155",
                    borderRadius: "8px",
                    color: "white",
                    fontSize: "14px",
                  }}
                />
                <button
                  onClick={generateRandomPassword}
                  style={{
                    padding: "10px 14px",
                    background: "#334155",
                    border: "none",
                    borderRadius: "8px",
                    color: "#94a3b8",
                    fontSize: "13px",
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                >
                  Generate
                </button>
              </div>
              <p style={{ marginTop: "8px", color: "#64748b", fontSize: "12px" }}>
                Password must be at least 8 characters
              </p>
            </div>

            <div style={{ 
              background: "#f59e0b15", 
              border: "1px solid #f59e0b30", 
              borderRadius: "8px", 
              padding: "12px", 
              marginBottom: "20px" 
            }}>
              <p style={{ color: "#fbbf24", fontSize: "12px" }}>
                ⚠️ The user will need to use this new password to log in. Make sure to communicate it securely.
              </p>
            </div>

            <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
              <button
                onClick={() => { setResetPasswordModal(null); setNewPassword(""); }}
                style={{
                  padding: "10px 20px",
                  background: "#334155",
                  border: "none",
                  borderRadius: "8px",
                  color: "#94a3b8",
                  fontSize: "14px",
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                onClick={() => resetPassword(resetPasswordModal)}
                disabled={actionLoading || !newPassword || newPassword.length < 8}
                style={{
                  padding: "10px 20px",
                  background: actionLoading ? "#475569" : "linear-gradient(135deg, #dc2626, #f97316)",
                  border: "none",
                  borderRadius: "8px",
                  color: "white",
                  fontSize: "14px",
                  fontWeight: "500",
                  cursor: actionLoading ? "not-allowed" : "pointer",
                  opacity: (!newPassword || newPassword.length < 8) ? 0.6 : 1,
                }}
              >
                {actionLoading ? "Resetting..." : "Reset Password"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

