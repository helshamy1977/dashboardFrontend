"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../../contexts/AuthContext";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export default function OnboardingPage() {
  const router = useRouter();
  const { authFetch, refreshProjects, tenant } = useAuth();
  
  const [step, setStep] = useState(1);
  const [projectName, setProjectName] = useState("");
  const [loading, setLoading] = useState(false);

  async function createFirstProject(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await authFetch(`${API_BASE}/api/projects`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: projectName, description: "My first project" }),
      });
      if (!res.ok) throw new Error("Failed");
      
      // Mark onboarding complete
      await authFetch(`${API_BASE}/api/auth/complete-onboarding`, { method: "POST" });
      
      await refreshProjects();
      const data = await res.json();
      router.push(`/projects/${data.project?.id || data.id}`);
    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg-primary)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ maxWidth: 500, width: "100%", textAlign: "center" }}>
        <div style={{ width: 80, height: 80, background: "linear-gradient(135deg, var(--accent-blue), var(--accent-purple))", borderRadius: 20, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 24px" }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" width="40" height="40">
            <path d="M22 11.08V12a10 10 0 11-5.93-9.14" />
            <path d="M22 4L12 14.01l-3-3" />
          </svg>
        </div>
        
        <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 8 }}>Welcome to {tenant?.name || "Dashboard Engine"}</h1>
        <p style={{ color: "var(--text-secondary)", marginBottom: 32 }}>
          Let's get you set up in just a minute.
        </p>

        {step === 1 && (
          <div className="card" style={{ padding: 32, textAlign: "left" }}>
            <h3 style={{ marginBottom: 16 }}>Create Your First Project</h3>
            <p style={{ color: "var(--text-secondary)", marginBottom: 20, fontSize: 14 }}>
              Projects help you organize your dashboards and data sources. You can create more projects later.
            </p>
            
            <form onSubmit={createFirstProject}>
              <div className="form-group">
                <label className="form-label">Project Name</label>
                <input
                  type="text"
                  className="form-input"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="e.g., Sales Analytics, Marketing Dashboard"
                  required
                  autoFocus
                />
              </div>
              
              <button type="submit" className="btn btn-primary" style={{ width: "100%" }} disabled={loading}>
                {loading ? "Creating..." : "Create Project & Continue"}
              </button>
            </form>
          </div>
        )}

        <p style={{ marginTop: 24, fontSize: 13, color: "var(--text-tertiary)" }}>
          Need help? Check out our <a href="#" style={{ color: "var(--accent-blue)" }}>documentation</a>.
        </p>
      </div>
    </div>
  );
}

