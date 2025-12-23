"use client";

import { useEffect, useState } from "react";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export default function PlatformAdminsPage() {
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [newAdmin, setNewAdmin] = useState({ name: "", email: "", password: "" });
  const [creating, setCreating] = useState(false);

  useEffect(() => { loadAdmins(); }, []);

  function getAuthHeaders() {
    const token = localStorage.getItem("platformAdminToken");
    return token ? { "Authorization": `Bearer ${token}` } : {};
  }

  async function loadAdmins() {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/platform/admins`, { credentials: "include", headers: getAuthHeaders() });
      if (!res.ok) throw new Error("Failed to load");
      const data = await res.json();
      setAdmins(data.admins || data || []);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  async function createAdmin(e) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch(`${API_BASE}/api/platform/admins`, {
        method: "POST", headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        credentials: "include", body: JSON.stringify(newAdmin),
      });
      if (!res.ok) throw new Error("Failed to create");
      setShowModal(false); setNewAdmin({ name: "", email: "", password: "" }); loadAdmins();
    } catch (err) { alert(err.message); }
    finally { setCreating(false); }
  }

  if (loading) return <div style={{ padding: 32, color: "#94a3b8" }}>Loading...</div>;

  return (
    <div style={{ padding: 32 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700, color: "white" }}>Platform Admins</h1>
          <p style={{ color: "#94a3b8" }}>Manage super admin accounts</p>
        </div>
        <button onClick={() => setShowModal(true)} style={{ padding: "10px 16px", background: "linear-gradient(135deg, #dc2626, #f97316)", border: "none", borderRadius: 8, color: "white", fontWeight: 600, cursor: "pointer" }}>+ Add Admin</button>
      </div>

      {error && <div style={{ padding: 16, background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: 8, color: "#f87171", marginBottom: 24 }}>{error}</div>}

      <div style={{ display: "grid", gap: 16 }}>
        {admins.map((a) => (
          <div key={a.id} style={{ background: "#1e293b", borderRadius: 12, padding: 20, border: "1px solid #334155", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div style={{ width: 48, height: 48, background: "linear-gradient(135deg,#dc2626,#f97316)", borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontWeight: 600, fontSize: 18 }}>{a.name?.[0]?.toUpperCase()}</div>
              <div>
                <div style={{ fontWeight: 600, color: "white" }}>{a.name}</div>
                <div style={{ fontSize: 13, color: "#64748b" }}>{a.email}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }} onClick={() => setShowModal(false)}>
          <div style={{ background: "#1e293b", borderRadius: 12, padding: 24, width: 400, border: "1px solid #334155" }} onClick={e => e.stopPropagation()}>
            <h2 style={{ color: "white", marginBottom: 20 }}>Add Admin</h2>
            <form onSubmit={createAdmin}>
              <input type="text" placeholder="Name" value={newAdmin.name} onChange={e => setNewAdmin({...newAdmin, name: e.target.value})} required style={{ width: "100%", padding: 10, background: "#0f172a", border: "1px solid #334155", borderRadius: 8, color: "white", marginBottom: 12 }} />
              <input type="email" placeholder="Email" value={newAdmin.email} onChange={e => setNewAdmin({...newAdmin, email: e.target.value})} required style={{ width: "100%", padding: 10, background: "#0f172a", border: "1px solid #334155", borderRadius: 8, color: "white", marginBottom: 12 }} />
              <input type="password" placeholder="Password" value={newAdmin.password} onChange={e => setNewAdmin({...newAdmin, password: e.target.value})} required style={{ width: "100%", padding: 10, background: "#0f172a", border: "1px solid #334155", borderRadius: 8, color: "white", marginBottom: 16 }} />
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setShowModal(false)} style={{ padding: "8px 16px", background: "#334155", border: "none", borderRadius: 6, color: "#94a3b8", cursor: "pointer" }}>Cancel</button>
                <button type="submit" disabled={creating} style={{ padding: "8px 16px", background: "linear-gradient(135deg,#dc2626,#f97316)", border: "none", borderRadius: 6, color: "white", cursor: "pointer" }}>{creating ? "..." : "Create"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

