"use client";

import { useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Layout from "../../../../../components/Layout";
import { useAuth } from "../../../../../contexts/AuthContext";
import { showToast } from "../../../../../components/Toast";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export default function NewDashboardPage() {
  const router = useRouter();
  const params = useParams();
  const projectId = params.projectId;
  const { authFetch } = useAuth();
  
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Dashboard name is required");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await authFetch(`${API_BASE}/api/projects/${projectId}/dashboards`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || null,
        }),
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Error ${res.status}: ${text}`);
      }

      const newDashboard = await res.json();
      // Handle both response formats: {id: "..."} or {dashboard: {id: "..."}}
      const dashboardId = newDashboard.id || newDashboard.dashboard?.id || newDashboard.dashboard_id;
      if (dashboardId) {
        showToast("Dashboard created successfully!", "success");
        router.push(`/dashboards/${dashboardId}`);
      } else {
        // If no ID, go back to project page
        router.push(`/projects/${projectId}`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Layout activeSection="projects">
      <div style={{ maxWidth: 600, margin: "0 auto" }}>
        <div className="page-header">
          <h1 className="page-title">Create New Dashboard</h1>
          <p className="page-subtitle">Build visualizations for your project</p>
        </div>

        <div className="card" style={{ padding: 24 }}>
          {error && (
            <div style={{ 
              padding: 12, 
              background: "var(--bg-danger)", 
              color: "var(--text-danger)", 
              borderRadius: 8, 
              marginBottom: 16 
            }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: 16 }}>
              <label className="form-label">Dashboard Name *</label>
              <input
                type="text"
                className="form-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Sales Analytics, User Metrics"
                required
                autoFocus
              />
            </div>

            <div style={{ marginBottom: 24 }}>
              <label className="form-label">Description</label>
              <textarea
                className="form-input"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional description"
                rows={3}
              />
            </div>

            <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => router.back()}
                disabled={loading}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={loading || !name.trim()}
              >
                {loading ? "Creating..." : "Create Dashboard"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Layout>
  );
}

