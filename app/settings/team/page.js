"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Layout, { Icons } from "../../../components/Layout";
import { useAuth } from "../../../contexts/AuthContext";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export default function TeamSettingsPage() {
  const router = useRouter();
  const { authFetch, isAuthenticated, isTenantOwner, loading: authLoading, tenant } = useAuth();
  
  const [users, setUsers] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Invite modal
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("viewer");
  const [inviting, setInviting] = useState(false);

  useEffect(() => {
    if (!authLoading) {
      if (!isAuthenticated) router.push("/login");
      else loadData();
    }
  }, [authLoading, isAuthenticated]);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [usersRes, invitesRes] = await Promise.all([
        authFetch(`${API_BASE}/api/tenant/users`),
        authFetch(`${API_BASE}/api/tenant/invitations`)
      ]);
      
      if (usersRes.ok) {
        const data = await usersRes.json();
        setUsers(data.users || data || []);
      } else if (usersRes.status === 401) {
        setError("Session expired. Please log out and log back in.");
      } else {
        const text = await usersRes.text();
        console.error("Users API error:", usersRes.status, text);
      }
      
      if (invitesRes.ok) {
        const data = await invitesRes.json();
        setInvitations(data.invitations || data || []);
      }
    } catch (err) { 
      // Network errors are common if auth isn't set up - show friendly message
      setError("Unable to load team members. Please try logging out and back in."); 
    }
    finally { setLoading(false); }
  }

  async function inviteUser(e) {
    e.preventDefault();
    setInviting(true);
    try {
      const res = await authFetch(`${API_BASE}/api/tenant/users/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
      });
      if (!res.ok) throw new Error("Failed to invite");
      setShowInvite(false); setInviteEmail(""); loadData();
    } catch (err) { alert(err.message); }
    finally { setInviting(false); }
  }

  async function removeUser(user) {
    if (!confirm(`Remove ${user.email} from the team?`)) return;
    try {
      await authFetch(`${API_BASE}/api/tenant/users/${user.id}`, { method: "DELETE" });
      loadData();
    } catch { alert("Failed to remove user"); }
  }

  async function cancelInvite(invite) {
    try {
      await authFetch(`${API_BASE}/api/tenant/invitations/${invite.id}`, { method: "DELETE" });
      loadData();
    } catch { alert("Failed to cancel"); }
  }

  if (authLoading || loading) {
    return <Layout activeSection="settings"><div className="empty-state">Loading...</div></Layout>;
  }

  return (
    <Layout activeSection="settings">
      <div className="page-header">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <h1 className="page-title">Team Members</h1>
            <p className="page-subtitle">{tenant?.name || "Your organization"}</p>
          </div>
          {isTenantOwner() && (
            <button className="btn btn-primary" onClick={() => setShowInvite(true)}>
              {Icons.plus} Invite Member
            </button>
          )}
        </div>
      </div>

      {error && <div className="card" style={{ padding: 16, background: "rgba(239,68,68,0.1)", color: "var(--accent-red)", marginBottom: 20 }}>{error}</div>}

      {/* Pending Invitations */}
      {invitations.length > 0 && (
        <div className="card" style={{ marginBottom: 20, padding: 20 }}>
          <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>Pending Invitations</h3>
          {invitations.map((inv) => (
            <div key={inv.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 0", borderBottom: "1px solid var(--border-subtle)" }}>
              <div>
                <span style={{ color: "var(--text-primary)" }}>{inv.email}</span>
                <span style={{ marginLeft: 8, fontSize: 11, padding: "2px 6px", background: "var(--accent-yellow)", color: "#000", borderRadius: 4 }}>Pending</span>
              </div>
              {isTenantOwner() && <button className="btn btn-ghost btn-sm" onClick={() => cancelInvite(inv)}>Cancel</button>}
            </div>
          ))}
        </div>
      )}

      {/* Team Members */}
      <div className="card" style={{ padding: 20 }}>
        <table style={{ width: "100%" }}>
          <thead>
            <tr>
              <th style={{ textAlign: "left", padding: "12px 0", borderBottom: "1px solid var(--border-subtle)", color: "var(--text-tertiary)", fontSize: 12, fontWeight: 600 }}>Member</th>
              <th style={{ textAlign: "center", padding: "12px 0", borderBottom: "1px solid var(--border-subtle)", color: "var(--text-tertiary)", fontSize: 12, fontWeight: 600 }}>Role</th>
              <th style={{ textAlign: "right", padding: "12px 0", borderBottom: "1px solid var(--border-subtle)", color: "var(--text-tertiary)", fontSize: 12, fontWeight: 600 }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td style={{ padding: "16px 0" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div style={{ width: 40, height: 40, background: "var(--bg-tertiary)", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 600, fontSize: 14 }}>{u.name?.[0] || u.email?.[0]}</div>
                    <div>
                      <div style={{ fontWeight: 500, fontSize: 14 }}>{u.name || "-"}</div>
                      <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>{u.email}</div>
                    </div>
                  </div>
                </td>
                <td style={{ textAlign: "center" }}>
                  <span style={{ padding: "4px 8px", borderRadius: 4, fontSize: 11, background: u.is_tenant_owner ? "var(--accent-yellow)" : "var(--bg-tertiary)", color: u.is_tenant_owner ? "#000" : "var(--text-secondary)" }}>
                    {u.is_tenant_owner ? "Owner" : (() => {
                      const role = u.roles?.[0];
                      // Handle role as object {id, name} or string
                      if (typeof role === "object" && role !== null) {
                        return role.name || "Member";
                      }
                      return role || "Member";
                    })()}
                  </span>
                </td>
                <td style={{ textAlign: "right" }}>
                  {isTenantOwner() && !u.is_tenant_owner && (
                    <button className="btn btn-ghost btn-sm" onClick={() => removeUser(u)} style={{ color: "var(--accent-red)" }}>{Icons.trash}</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Invite Modal */}
      {showInvite && (
        <div className="modal-overlay" onClick={() => setShowInvite(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h2 style={{ marginBottom: 16 }}>Invite Team Member</h2>
            <form onSubmit={inviteUser}>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input type="email" className="form-input" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} required placeholder="colleague@company.com" />
              </div>
              <div className="form-group">
                <label className="form-label">Role</label>
                <select className="form-select" value={inviteRole} onChange={e => setInviteRole(e.target.value)}>
                  <option value="admin">Admin</option>
                  <option value="analyst">Analyst</option>
                  <option value="viewer">Viewer</option>
                </select>
              </div>
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 20 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowInvite(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={inviting}>{inviting ? "Sending..." : "Send Invite"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}

