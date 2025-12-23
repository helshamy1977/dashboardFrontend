"use client";

import { useEffect, useState } from "react";
import Script from "next/script";

const API_BASE = "http://127.0.0.1:8000";

export default function DemoPortalPage() {
  const [dashboards, setDashboards] = useState([]);
  const [selectedDashboard, setSelectedDashboard] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboards();
  }, []);

  async function loadDashboards() {
    try {
      const resp = await fetch(`${API_BASE}/api/dashboards-list`);
      if (resp.ok) {
        const data = await resp.json();
        // API returns array directly, not { dashboards: [...] }
        const dashboardList = Array.isArray(data) ? data : (data.dashboards || []);
        // Filter to show only dashboards with widgets or important ones
        const filtered = dashboardList.filter(d => 
          d.widgets_count > 0 || 
          d.name.includes("REVENUE") || 
          d.name.includes("FAN") || 
          d.name.includes("SOCIAL")
        );
        setDashboards(filtered.length > 0 ? filtered : dashboardList);
      }
    } catch (err) {
      console.error("Failed to load dashboards:", err);
      // Fallback to known dashboard IDs if API fails
      setDashboards([
        { id: 3, name: "Revenue Analytics", widgets_count: 12 },
        { id: 4, name: "Fan Engagement Hub", widgets_count: 4 },
        { id: 5, name: "Social Media Performance", widgets_count: 0 },
      ]);
    } finally {
      setLoading(false);
    }
  }

  // Theme colors to pass to iframe
  const themeColors = {
    bg: encodeURIComponent("#0a0a0a"),
    bgSecondary: encodeURIComponent("#141414"),
    border: encodeURIComponent("rgba(255,255,255,0.08)"),
    accent: encodeURIComponent("#0071e3"),
    text: encodeURIComponent("#f5f5f7"),
  };

  const getIframeSrc = (dashboardId) => {
    // Use same origin for embed to avoid CORS issues
    return `/embed/dashboard/${dashboardId}?bg=${themeColors.bg}&bgSecondary=${themeColors.bgSecondary}&border=${themeColors.border}&accent=${themeColors.accent}&text=${themeColors.text}`;
  };

  return (
    <>
      <style jsx global>{`
        body {
          margin: 0;
          padding: 0;
          background: #000;
          overflow: hidden;
        }
      `}</style>
      
      <style jsx>{`
        .demo-container {
          display: flex;
          height: 100vh;
          background: #000;
          font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif;
          color: #f5f5f7;
        }

        .demo-sidebar {
          width: 280px;
          background: #0d0d0d;
          border-right: 1px solid rgba(255, 255, 255, 0.08);
          display: flex;
          flex-direction: column;
          flex-shrink: 0;
        }

        .demo-logo {
          padding: 24px 20px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .logo-icon {
          width: 40px;
          height: 40px;
          background: linear-gradient(135deg, #8b5cf6 0%, #0071e3 100%);
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 18px;
          font-weight: 700;
        }

        .logo-text h1 {
          font-size: 17px;
          font-weight: 600;
          margin: 0;
        }

        .logo-text span {
          font-size: 11px;
          color: #6e6e73;
        }

        .demo-nav-label {
          padding: 20px 20px 10px;
          font-size: 10px;
          font-weight: 600;
          color: #6e6e73;
          text-transform: uppercase;
          letter-spacing: 1px;
        }

        .demo-nav {
          flex: 1;
          overflow-y: auto;
          padding: 0 12px;
        }

        .demo-nav-item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 14px;
          border-radius: 10px;
          cursor: pointer;
          transition: all 0.2s;
          margin-bottom: 4px;
          border: none;
          background: transparent;
          width: 100%;
          text-align: left;
          color: #86868b;
          font-size: 14px;
        }

        .demo-nav-item:hover {
          background: rgba(255, 255, 255, 0.06);
          color: #f5f5f7;
        }

        .demo-nav-item.active {
          background: rgba(0, 113, 227, 0.15);
          color: #0071e3;
        }

        .nav-icon {
          width: 32px;
          height: 32px;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 14px;
        }

        .demo-main {
          flex: 1;
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }

        .demo-header {
          padding: 16px 24px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .demo-header h2 {
          font-size: 18px;
          font-weight: 600;
        }

        .demo-content {
          flex: 1;
          position: relative;
          overflow: hidden;
        }

        .demo-iframe {
          width: 100%;
          height: 100%;
          border: none;
          background: #0a0a0a;
        }

        .demo-welcome {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          height: 100%;
          text-align: center;
          padding: 40px;
        }

        .welcome-icon {
          width: 80px;
          height: 80px;
          background: linear-gradient(135deg, #8b5cf6 0%, #0071e3 100%);
          border-radius: 20px;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 24px;
          font-size: 32px;
        }

        .welcome-title {
          font-size: 28px;
          font-weight: 600;
          margin-bottom: 12px;
        }

        .welcome-subtitle {
          color: #86868b;
          font-size: 16px;
          max-width: 400px;
          line-height: 1.6;
        }

        .dashboard-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
          gap: 16px;
          margin-top: 32px;
          max-width: 800px;
        }

        .dashboard-card {
          background: #141414;
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 12px;
          padding: 20px;
          cursor: pointer;
          transition: all 0.2s;
        }

        .dashboard-card:hover {
          background: #1a1a1a;
          border-color: rgba(0, 113, 227, 0.3);
          transform: translateY(-2px);
        }

        .card-icon {
          font-size: 24px;
          margin-bottom: 12px;
        }

        .card-title {
          font-size: 15px;
          font-weight: 600;
          margin-bottom: 4px;
        }

        .card-desc {
          font-size: 12px;
          color: #6e6e73;
        }
      `}</style>

      <div className="demo-container">
        <aside className="demo-sidebar">
          <div className="demo-logo">
            <div className="logo-icon">AR</div>
            <div className="logo-text">
              <h1>Al-Raid CORTEX</h1>
              <span>Analytics Platform</span>
            </div>
          </div>

          <div className="demo-nav-label">Dashboards</div>
          
          <nav className="demo-nav">
            {loading ? (
              <div style={{ padding: "20px", color: "#6e6e73", fontSize: "13px" }}>
                Loading dashboards...
              </div>
            ) : dashboards.length === 0 ? (
              <div style={{ padding: "20px", color: "#6e6e73", fontSize: "13px" }}>
                No dashboards found
              </div>
            ) : (
              dashboards.map((dash) => (
                <button
                  key={dash.id}
                  className={`demo-nav-item ${selectedDashboard?.id === dash.id ? "active" : ""}`}
                  onClick={() => setSelectedDashboard(dash)}
                >
                  <div className="nav-icon" style={{ background: "rgba(59, 130, 246, 0.15)" }}>
                    📊
                  </div>
                  <div>
                    <div style={{ fontWeight: 500 }}>{dash.name}</div>
                    {dash.widgets_count !== undefined && (
                      <div style={{ fontSize: "11px", color: "#6e6e73" }}>
                        {dash.widgets_count} widgets
                      </div>
                    )}
                  </div>
                </button>
              ))
            )}
          </nav>
        </aside>

        <main className="demo-main">
          {selectedDashboard ? (
            <>
              <header className="demo-header">
                <h2>{selectedDashboard.name}</h2>
                <span style={{ color: "#6e6e73", fontSize: "13px" }}>
                  {selectedDashboard.description || "Live dashboard view"}
                </span>
              </header>
              <div className="demo-content">
                <iframe
                  className="demo-iframe"
                  src={getIframeSrc(selectedDashboard.id)}
                  title={selectedDashboard.name}
                />
              </div>
            </>
          ) : (
            <div className="demo-welcome">
              <div className="welcome-icon">📊</div>
              <h2 className="welcome-title">Welcome to Al-Raid CORTEX</h2>
              <p className="welcome-subtitle">
                Select a dashboard from the sidebar to view real-time analytics and insights powered by AI.
              </p>
              
              {!loading && dashboards.length > 0 && (
                <div className="dashboard-grid">
                  {dashboards.slice(0, 4).map((dash) => (
                    <div
                      key={dash.id}
                      className="dashboard-card"
                      onClick={() => setSelectedDashboard(dash)}
                    >
                      <div className="card-icon">📈</div>
                      <div className="card-title">{dash.name}</div>
                      <div className="card-desc">
                        {dash.widgets_count || 0} widgets
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* AI Widget Script */}
      <Script
        src="/ai-widget.js"
        strategy="afterInteractive"
        onLoad={() => {
          if (typeof window !== "undefined" && window.AIWidget) {
            window.AIWidget.setDataSource(13); // SPL-DuckDB
            window.AIWidget.setDashboardId(3); // Revenue Analytics dashboard for adding charts
          }
        }}
      />
    </>
  );
}

