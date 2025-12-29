"use client";

import { useState, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import AIPanel, { AIFloatingButton } from "./ai/AIPanel";
import { useAuth } from "../contexts/AuthContext";
import ToastContainer from "./Toast";
import {
  canViewQueries,
  canViewDataSources,
  canViewDashboards,
  canAccessAdmin,
  Permissions,
  hasPermission,
} from "../utils/permissions";

// Icon component wrapper for consistent sizing
function Icon({ children, size = 16 }) {
  return (
    <svg 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      width={size}
      height={size}
      style={{ flexShrink: 0 }}
    >
      {children}
    </svg>
  );
}

// SVG Icons as components - just the paths, wrapped by Icon component
const Icons = {
  dashboard: (
    <Icon>
      <rect x="3" y="3" width="7" height="9" rx="1" />
      <rect x="14" y="3" width="7" height="5" rx="1" />
      <rect x="14" y="12" width="7" height="9" rx="1" />
      <rect x="3" y="16" width="7" height="5" rx="1" />
    </Icon>
  ),
  queryBuilder: (
    <Icon>
      <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
      <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" />
    </Icon>
  ),
  savedQueries: (
    <Icon>
      <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" />
    </Icon>
  ),
  dataSources: (
    <Icon>
      <ellipse cx="12" cy="5" rx="9" ry="3" />
      <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
      <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
    </Icon>
  ),
  settings: (
    <Icon>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z" />
    </Icon>
  ),
  grid: (
    <Icon>
      <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" />
    </Icon>
  ),
  chevronLeft: (
    <Icon size={14}>
      <path d="M15 18l-6-6 6-6" />
    </Icon>
  ),
  chevronRight: (
    <Icon size={14}>
      <path d="M9 18l6-6-6-6" />
    </Icon>
  ),
  bell: (
    <Icon>
      <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0" />
    </Icon>
  ),
  help: (
    <Icon>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4M12 8h.01" />
    </Icon>
  ),
  plus: (
    <Icon size={14}>
      <path d="M12 5v14M5 12h14" />
    </Icon>
  ),
  play: (
    <Icon size={14}>
      <polygon points="5 3 19 12 5 21 5 3" />
    </Icon>
  ),
  edit: (
    <Icon size={14}>
      <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
    </Icon>
  ),
  trash: (
    <Icon size={14}>
      <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
    </Icon>
  ),
  table: (
    <Icon>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18M9 21V9" />
    </Icon>
  ),
  close: (
    <Icon size={14}>
      <path d="M18 6L6 18M6 6l12 12" />
    </Icon>
  ),
  sun: (
    <Icon>
      <circle cx="12" cy="12" r="5" />
      <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
    </Icon>
  ),
  moon: (
    <Icon>
      <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
    </Icon>
  ),
  folder: (
    <Icon>
      <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" />
    </Icon>
  ),
  users: (
    <Icon>
      <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
    </Icon>
  ),
  key: (
    <Icon>
      <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 11-7.778 7.778 5.5 5.5 0 017.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
    </Icon>
  ),
  history: (
    <Icon>
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </Icon>
  ),
  shield: (
    <Icon>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </Icon>
  ),
  sparkle: (
    <Icon>
      <path d="M12 3l1.912 5.813a2 2 0 001.275 1.275L21 12l-5.813 1.912a2 2 0 00-1.275 1.275L12 21l-1.912-5.813a2 2 0 00-1.275-1.275L3 12l5.813-1.912a2 2 0 001.275-1.275L12 3z" />
    </Icon>
  ),
};

// NavItem component
function NavItem({ icon, label, path, active, collapsed, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`nav-item ${active ? "active" : ""}`}
      title={collapsed ? label : undefined}
    >
      <span className="nav-icon">{icon}</span>
      {!collapsed && <span className="nav-label">{label}</span>}
    </button>
  );
}

// StatusBadge component
export function StatusBadge({ status }) {
  return (
    <span className={`status-badge ${status}`}>
      <span className="status-dot"></span>
      {status}
    </span>
  );
}

// Main Layout component
export default function Layout({ children, activeSection = "dashboards", selectedDataSourceId, selectedWidgetId, dashboardId, dataSources = [] }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [backendStatus, setBackendStatus] = useState("checking");
  const [theme, setTheme] = useState("dark");
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [loadedDataSources, setLoadedDataSources] = useState([]);
  const [showProjectSwitcher, setShowProjectSwitcher] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  
  // Get auth context
  const { user, tenant, projects, currentProject, switchProject, logout, isAuthenticated, isAdmin } = useAuth();

  // Load theme from localStorage
  useEffect(() => {
    const savedTheme = localStorage.getItem("theme") || "dark";
    setTheme(savedTheme);
    document.documentElement.setAttribute("data-theme", savedTheme);
  }, []);

  // Toggle theme
  function toggleTheme() {
    const newTheme = theme === "dark" ? "light" : "dark";
    setTheme(newTheme);
    localStorage.setItem("theme", newTheme);
    document.documentElement.setAttribute("data-theme", newTheme);
  }

  // Check backend connection
  useEffect(() => {
    async function checkBackend() {
      try {
        const res = await fetch("http://127.0.0.1:8000/api/test");
        if (res.ok) {
          setBackendStatus("connected");
        } else {
          setBackendStatus("disconnected");
        }
      } catch {
        setBackendStatus("disconnected");
      }
    }
    checkBackend();
  }, []);

  // Load data sources for AI panel
  useEffect(() => {
    async function loadDataSources() {
      try {
        // Try project-specific data sources first
        if (currentProject?.id) {
          const res = await fetch(`http://127.0.0.1:8000/api/projects/${currentProject.id}/data-sources`, {
            credentials: "include",
          });
          if (res.ok) {
            const data = await res.json();
            const sources = data.data_sources || data || [];
            if (sources.length > 0) {
              setLoadedDataSources(sources);
              return;
            }
          }
        }
        
        // Fallback to global data sources endpoint
        const globalRes = await fetch(`http://127.0.0.1:8000/api/data-sources`, {
          credentials: "include",
        });
        if (globalRes.ok) {
          const globalData = await globalRes.json();
          setLoadedDataSources(globalData.data_sources || globalData || []);
        }
      } catch {
        // Ignore errors - data sources are optional
      }
    }
    loadDataSources();
  }, [currentProject?.id]);

  // Determine active section from pathname
  const currentSection = pathname === "/" ? "query-builder" 
    : pathname === "/projects" ? "projects"
    : pathname.startsWith("/projects/") && pathname.includes("/dashboards") ? "dashboards"
    : pathname.startsWith("/projects/") && pathname.includes("/data-sources") ? "data-sources"
    : pathname.startsWith("/projects/") && pathname.includes("/query") ? "query-builder"
    : pathname.startsWith("/projects/") ? "projects"
    : pathname.startsWith("/dashboards/") ? "dashboards"
    : pathname === "/dashboards" ? "dashboards"
    : pathname === "/saved-queries" ? "saved-queries"
    : pathname === "/data-sources" ? "data-sources"
    : pathname.startsWith("/admin/data-sources") ? "data-sources"
    : pathname === "/settings" ? "settings"
    : pathname === "/settings/team" ? "team"
    : pathname === "/settings/roles" ? "roles"
    : pathname === "/admin/users" ? "admin-users"
    : pathname === "/admin/roles" ? "admin-roles"
    : pathname === "/admin/audit-log" ? "audit-log"
    : pathname === "/admin/api-keys" ? "api-keys"
    : pathname === "/admin/ai-settings" ? "ai-settings"
    : "query-builder";

  const projectId = currentProject?.id;
  
  // Build nav items based on permissions
  const navItems = [];
  
  // Projects - always visible if authenticated
  if (isAuthenticated) {
    navItems.push({
      section: "Projects",
      items: [
        { id: "projects", label: "Projects", icon: Icons.folder, path: "/projects" },
      ],
    });
  }
  
  // Analytics section - only show if user can view at least one
  const analyticsItems = [];
  if (canViewDashboards(user)) {
    analyticsItems.push({ id: "dashboards", label: "Dashboards", icon: Icons.dashboard, path: projectId ? `/projects/${projectId}/dashboards` : "/dashboards" });
  }
  if (canViewQueries(user)) {
    analyticsItems.push({ id: "query-builder", label: "Query Builder", icon: Icons.queryBuilder, path: projectId ? `/projects/${projectId}/query` : "/" });
    analyticsItems.push({ id: "saved-queries", label: "Saved Queries", icon: Icons.savedQueries, path: "/saved-queries" });
  }
  if (analyticsItems.length > 0) {
    navItems.push({
      section: "Analytics",
      items: analyticsItems,
    });
  }
  
  // Configuration section
  const configItems = [];
  if (canViewDataSources(user)) {
    configItems.push({ id: "data-sources", label: "Data Sources", icon: Icons.dataSources, path: projectId ? `/projects/${projectId}/data-sources` : "/data-sources" });
  }
  if (isAuthenticated) {
    configItems.push({ id: "settings", label: "Settings", icon: Icons.settings, path: "/settings" });
  }
  if (configItems.length > 0) {
    navItems.push({
      section: "Configuration",
      items: configItems,
    });
  }
  
  // Team section - only show if user has admin permissions
  if (canAccessAdmin(user) || isAdmin()) {
    navItems.push({
      section: "Team",
      items: [
        { id: "team", label: "Team Members", icon: Icons.users, path: "/settings/team" },
      ],
    });
  }
  
  // Admin-only section
  if (isAdmin() || canAccessAdmin(user)) {
    navItems.push({
      section: "Administration",
      items: [
        ...(hasPermission(user, Permissions.ADMIN_USERS) || isAdmin() ? [{ id: "admin-users", label: "Users", icon: Icons.users, path: "/admin/users" }] : []),
        ...(hasPermission(user, Permissions.ADMIN_ROLES) || isAdmin() ? [{ id: "admin-roles", label: "Role Management", icon: Icons.shield, path: "/admin/roles" }] : []),
      ],
    });
    
    // Security section - only show if user has admin access
    navItems.push({
      section: "Security",
      items: [
        { id: "api-keys", label: "API Keys", icon: Icons.key, path: "/admin/api-keys" },
        { id: "audit-log", label: "Audit Log", icon: Icons.history, path: "/admin/audit-log" },
      ],
    });
    
    // AI section
    navItems.push({
      section: "AI",
      items: [
        { id: "ai-settings", label: "AI Settings", icon: Icons.sparkle, path: "/admin/ai-settings" },
      ],
    });
  }
  
  console.log("[Layout] Final navItems:", navItems);

  return (
    <div className="dashboard-layout">
      {/* Sidebar */}
      <aside className={`sidebar ${sidebarCollapsed ? "collapsed" : ""}`}>
        <div className="sidebar-header">
          <Link href="/projects" style={{ display: "flex", alignItems: "center", gap: "10px", textDecoration: "none", color: "inherit" }}>
            <div className="logo">
              <Icon size={14}>
                <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" />
              </Icon>
            </div>
            {!sidebarCollapsed && <span className="logo-text">{tenant?.name || "Dashboard Engine"}</span>}
          </Link>
        </div>
        
        {/* Project Switcher */}
        {!sidebarCollapsed && currentProject && (
          <div style={{ padding: "8px 12px", borderBottom: "1px solid var(--border-subtle)" }}>
            <button 
              onClick={() => setShowProjectSwitcher(!showProjectSwitcher)}
              style={{
                width: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "8px 10px",
                background: "var(--bg-tertiary)",
                border: "1px solid var(--border-subtle)",
                borderRadius: "var(--radius-md)",
                cursor: "pointer",
                color: "var(--text-primary)",
                fontSize: "13px",
              }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                {Icons.folder}
                <span style={{ fontWeight: 500, maxWidth: 120, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {currentProject.name}
                </span>
              </span>
              <Icon size={12}><path d="M6 9l6 6 6-6" /></Icon>
            </button>
            
            {showProjectSwitcher && (
              <div style={{ position: "absolute", left: 12, right: 12, marginTop: 4, background: "var(--bg-secondary)", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-md)", boxShadow: "var(--shadow-lg)", zIndex: 100 }}>
                {projects.map((proj) => (
                  <button
                    key={proj.id}
                    onClick={() => { switchProject(proj.id); setShowProjectSwitcher(false); router.push(`/projects/${proj.id}`); }}
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      background: proj.id === currentProject.id ? "var(--bg-tertiary)" : "transparent",
                      border: "none",
                      textAlign: "left",
                      cursor: "pointer",
                      color: "var(--text-primary)",
                      fontSize: "13px",
                    }}
                  >
                    {proj.name}
                  </button>
                ))}
                <div style={{ borderTop: "1px solid var(--border-subtle)", padding: "8px" }}>
                  <button onClick={() => router.push("/projects")} style={{ width: "100%", padding: "8px", background: "transparent", border: "none", color: "var(--accent-blue)", fontSize: "12px", cursor: "pointer" }}>
                    View All Projects
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        <nav className="sidebar-nav">
          {navItems.map((section) => (
            <div key={section.section} className="nav-section">
              {!sidebarCollapsed && (
                <div className="nav-section-label">{section.section}</div>
              )}
              {section.items.map((item) => (
                <NavItem
                  key={item.id}
                  icon={item.icon}
                  label={item.label}
                  path={item.path}
                  active={currentSection === item.id}
                  collapsed={sidebarCollapsed}
                  onClick={() => router.push(item.path)}
                />
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          {/* User Profile */}
          {!sidebarCollapsed && user && (
            <div style={{ padding: "8px 0", marginBottom: "8px", borderTop: "1px solid var(--border-subtle)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 12px" }}>
                <div style={{ width: "32px", height: "32px", background: "var(--bg-tertiary)", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 600, fontSize: "12px" }}>
                  {user.name?.[0]?.toUpperCase() || user.email?.[0]?.toUpperCase() || "U"}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: "13px", fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user.name || user.email}</div>
                  <div style={{ fontSize: "11px", color: "var(--text-tertiary)" }}>{user.isTenantOwner ? "Owner" : "Member"}</div>
                </div>
              </div>
              <button 
                onClick={logout}
                style={{
                  width: "calc(100% - 24px)",
                  margin: "4px 12px 0",
                  padding: "6px 10px",
                  background: "transparent",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: "var(--radius-sm)",
                  color: "var(--text-secondary)",
                  fontSize: "12px",
                  cursor: "pointer",
                }}
              >
                Sign Out
              </button>
            </div>
          )}
          <button
            className="collapse-btn"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {sidebarCollapsed ? Icons.chevronRight : Icons.chevronLeft}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-content">
        {/* Top Bar */}
        <header className="topbar">
          <div className="topbar-left">
            <div className="breadcrumb">
              {currentProject && (
                <>
                  <Link href={`/projects/${currentProject.id}`} style={{ color: "var(--text-tertiary)", textDecoration: "none" }}>
                    {currentProject.name}
                  </Link>
                  <span className="breadcrumb-separator">/</span>
                </>
              )}
              <span className="breadcrumb-current">
                {currentSection === "projects" && "Projects"}
                {currentSection === "query-builder" && "Query Builder"}
                {currentSection === "dashboards" && "Dashboards"}
                {currentSection === "saved-queries" && "Saved Queries"}
                {currentSection === "data-sources" && "Data Sources"}
                {currentSection === "settings" && "Settings"}
                {currentSection === "team" && "Team Members"}
                {currentSection === "roles" && "Roles"}
                {currentSection === "api-keys" && "API Keys"}
                {currentSection === "audit-log" && "Audit Log"}
                {currentSection === "ai-settings" && "AI Settings"}
              </span>
            </div>
          </div>
          <div className="topbar-right">
            <div className={`connection-status ${backendStatus === "connected" ? "" : "disconnected"}`} style={backendStatus !== "connected" ? { background: "rgba(239, 68, 68, 0.1)", borderColor: "rgba(239, 68, 68, 0.2)", color: "var(--accent-red)" } : {}}>
              <span className="connection-dot" style={backendStatus !== "connected" ? { background: "var(--accent-red)" } : {}}></span>
              {backendStatus === "checking" && "Checking..."}
              {backendStatus === "connected" && "Connected"}
              {backendStatus === "disconnected" && "Disconnected"}
            </div>
            <button 
              className="icon-btn" 
              onClick={toggleTheme}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? Icons.sun : Icons.moon}
            </button>
            <button className="icon-btn" title="Notifications">{Icons.bell}</button>
            <button className="icon-btn" title="Help">{Icons.help}</button>
          </div>
        </header>

        {/* Content Area */}
        <div className="content-area animate-fade-in">
          {children}
        </div>
      </main>

      {/* AI Floating Button - show on dashboard and query pages */}
      {(pathname === "/" || pathname.startsWith("/dashboards") || pathname === "/saved-queries") && (
        <AIFloatingButton
          onClick={() => setAiPanelOpen(!aiPanelOpen)}
          isOpen={aiPanelOpen}
        />
      )}

      {/* AI Panel */}
      <AIPanel
        isOpen={aiPanelOpen}
        onClose={() => setAiPanelOpen(false)}
        dashboardId={dashboardId}
        selectedDataSourceId={selectedDataSourceId}
        selectedWidgetId={selectedWidgetId}
        dataSources={dataSources.length > 0 ? dataSources : loadedDataSources}
      />
      
      {/* Toast Notifications */}
      <ToastContainer />
    </div>
  );
}

// Export Icons for use in other components
export { Icons };

