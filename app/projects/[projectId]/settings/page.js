"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import Layout, { Icons } from "../../../../components/Layout";
import { useAuth } from "../../../../contexts/AuthContext";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export default function ProjectSettingsPage() {
  const router = useRouter();
  const params = useParams();
  const projectId = params.projectId;
  
  const { authFetch, refreshProjects, isAuthenticated, loading: authLoading } = useAuth();
  
  const [project, setProject] = useState(null);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({ name: "", description: "" });
  
  // Add member modal
  const [showAddMember, setShowAddMember] = useState(false);
  const [memberEmail, setMemberEmail] = useState("");
  const [memberRole, setMemberRole] = useState("viewer");

  useEffect(() => {
    if (!authLoading) {
      if (!isAuthenticated) router.push("/login");
      else loadProject();
    }
  }, [authLoading, isAuthenticated, projectId]);

  async function loadProject() {
    setLoading(true);
    try {
      const [projRes, membersRes] = await Promise.all([
        authFetch(`${API_BASE}/api/projects/${projectId}`),
        authFetch(`${API_BASE}/api/projects/${projectId}/members`),
      ]);
      
      if (projRes.ok) {
        const data = await projRes.json();
        const proj = data.project || data;
        setProject(proj);
        setFormData({ name: proj.name || "", description: proj.description || "" });
      }
      if (membersRes.ok) {
        const data = await membersRes.json();
        setMembers(data.members || data || []);
      }
    } catch { }
    finally { setLoading(false); }
  }

  async function saveProject(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authFetch(`${API_BASE}/api/projects/${projectId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      if (!res.ok) throw new Error("Failed to save");
      await refreshProjects();
      loadProject();
    } catch (err) { alert(err.message); }
    finally { setSaving(false); }
  }

  async function deleteProject() {
    if (!confirm("Are you sure? This will delete all data sources, dashboards, and queries.")) return;
    try {
      await authFetch(`${API_BASE}/api/projects/${projectId}`, { method: "DELETE" });
      await refreshProjects();
      router.push("/projects");
    } catch { alert("Failed to delete"); }
  }

  async function addMember(e) {
    e.preventDefault();
    try {
      const res = await authFetch(`${API_BASE}/api/projects/${projectId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: memberEmail, role: memberRole }),
      });
      if (!res.ok) throw new Error("Failed");
      setShowAddMember(false); setMemberEmail(""); loadProject();
    } catch (err) { alert(err.message); }
  }

  async function removeMember(member) {
    if (!confirm(`Remove ${member.email}?`)) return;
    try {
      await authFetch(`${API_BASE}/api/projects/${projectId}/members/${member.user_id}`, { method: "DELETE" });
      loadProject();
    } catch { alert("Failed"); }
  }

  if (authLoading || loading) {
    return <Layout activeSection="projects"><div className="empty-state">Loading...</div></Layout>;
  }

  return (
    <Layout activeSection="projects">
      <div className="page-header">
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <Link href="/projects" style={{ color: "var(--text-tertiary)", fontSize: 13 }}>Projects</Link>
          <span style={{ color: "var(--text-tertiary)" }}>/</span>
          <Link href={`/projects/${projectId}`} style={{ color: "var(--text-tertiary)", fontSize: 13 }}>{project?.name}</Link>
          <span style={{ color: "var(--text-tertiary)" }}>/</span>
        </div>
        <h1 className="page-title">Project Settings</h1>
      </div>

      {/* General Settings */}
      <div className="card" style={{ marginBottom: 24 }}>
        <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 16 }}>General</h3>
        <form onSubmit={saveProject}>
          <div className="form-group">
            <label className="form-label">Project Name</label>
            <input type="text" className="form-input" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} required />
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-textarea" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} rows={3} />
          </div>
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Saving..." : "Save Changes"}</button>
        </form>
      </div>

      {/* Project Members */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h3 style={{ fontSize: 14, fontWeight: 600 }}>Project Members</h3>
          <button className="btn btn-secondary btn-sm" onClick={() => setShowAddMember(true)}>{Icons.plus} Add</button>
        </div>
        
        {members.length === 0 ? (
          <p style={{ color: "var(--text-tertiary)" }}>No members added yet</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {members.map((m) => (
              <div key={m.user_id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderBottom: "1px solid var(--border-subtle)" }}>
                <div>
                  <span style={{ fontWeight: 500 }}>{m.name || m.email}</span>
                  <span style={{ marginLeft: 8, fontSize: 11, padding: "2px 6px", background: "var(--bg-tertiary)", borderRadius: 4 }}>{m.role}</span>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => removeMember(m)} style={{ color: "var(--accent-red)" }}>{Icons.trash}</button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Danger Zone */}
      <div className="card" style={{ borderColor: "var(--accent-red)" }}>
        <h3 style={{ fontSize: 14, fontWeight: 600, color: "var(--accent-red)", marginBottom: 8 }}>Danger Zone</h3>
        <p style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 16 }}>Deleting this project will permanently remove all data sources, dashboards, and queries.</p>
        <button className="btn btn-danger" onClick={deleteProject}>{Icons.trash} Delete Project</button>
      </div>

      {/* Add Member Modal */}
      {showAddMember && (
        <div className="modal-overlay" onClick={() => setShowAddMember(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h2 style={{ marginBottom: 16 }}>Add Project Member</h2>
            <form onSubmit={addMember}>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input type="email" className="form-input" value={memberEmail} onChange={e => setMemberEmail(e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label">Role</label>
                <select className="form-select" value={memberRole} onChange={e => setMemberRole(e.target.value)}>
                  <option value="admin">Admin</option>
                  <option value="editor">Editor</option>
                  <option value="viewer">Viewer</option>
                </select>
              </div>
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 20 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowAddMember(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Add Member</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}

