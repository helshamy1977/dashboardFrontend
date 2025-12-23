"use client";

import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";

import dynamic from "next/dynamic";
import { useEffect, useState, Suspense, use } from "react";
import { useSearchParams } from "next/navigation";
import { Responsive, WidthProvider } from "react-grid-layout";
import {
  buildChartOption,
  extractKpi,
  CHART_TYPE_LABELS,
} from "../../../../lib/charting";

const ReactECharts = dynamic(() => import("echarts-for-react"), { ssr: false });
const ResponsiveGridLayout = WidthProvider(Responsive);

const API_BASE = "http://127.0.0.1:8000";

// Icons for embed
const EmbedIcons = {
  externalLink: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
      <path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3" />
    </svg>
  ),
  filter: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
      <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
    </svg>
  ),
  refresh: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
      <path d="M23 4v6h-6M1 20v-6h6" />
      <path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15" />
    </svg>
  ),
};

function EmbedDashboardContent({ dashboardId }) {
  const searchParams = useSearchParams();
  
  // Extract parameters - all derived from searchParams which is safe
  const token = searchParams.get("token");
  const hideFilters = searchParams.get("hideFilters") === "true";
  const hideTitle = searchParams.get("hideTitle") === "true";
  const hideEdit = searchParams.get("hideEdit") === "true";
  const autoRefresh = parseInt(searchParams.get("autoRefresh") || "0", 10);
  
  // Theme customization from parent app
  const themeBg = searchParams.get("bg");           // Background color (e.g., "#000000")
  const themeBgSecondary = searchParams.get("bgSecondary"); // Card background
  const themeBorder = searchParams.get("border");   // Border color
  const themeAccent = searchParams.get("accent");   // Accent color
  const themeText = searchParams.get("text");       // Text color

  // State
  const [dashboard, setDashboard] = useState(null);
  const [widgets, setWidgets] = useState([]);
  const [widgetResults, setWidgetResults] = useState({});
  const [layouts, setLayouts] = useState({ lg: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [authValid, setAuthValid] = useState(false);
  const [permissions, setPermissions] = useState({ canView: false, canEdit: false });
  const [mounted, setMounted] = useState(false);

  // Global filters (simplified for embed)
  const [globalFilters, setGlobalFilters] = useState([]);
  const [showFilters, setShowFilters] = useState(false);

  // Track client mount for safe window access
  useEffect(() => {
    setMounted(true);
  }, []);

  // Apply custom theme from URL parameters
  useEffect(() => {
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      
      if (themeBg) {
        root.style.setProperty('--bg-primary', themeBg);
        root.style.setProperty('--embed-bg', themeBg);
      }
      if (themeBgSecondary) {
        root.style.setProperty('--bg-secondary', themeBgSecondary);
        root.style.setProperty('--bg-tertiary', themeBgSecondary);
      }
      if (themeBorder) {
        root.style.setProperty('--border-subtle', themeBorder);
        root.style.setProperty('--border-default', themeBorder);
      }
      if (themeAccent) {
        root.style.setProperty('--accent-blue', themeAccent);
      }
      if (themeText) {
        root.style.setProperty('--text-primary', themeText);
      }
    }
    
    // Cleanup on unmount
    return () => {
      if (typeof document !== 'undefined') {
        const root = document.documentElement;
        root.style.removeProperty('--embed-bg');
      }
    };
  }, [themeBg, themeBgSecondary, themeBorder, themeAccent, themeText]);

  // Handle responsive scaling for narrow containers (like iframes)
  const [containerScale, setContainerScale] = useState(1);
  
  useEffect(() => {
    function handleResize() {
      if (typeof window !== 'undefined') {
        const width = window.innerWidth;
        // If container is narrower than 1200px, scale down to fit
        if (width < 1200) {
          setContainerScale(Math.max(0.65, width / 1200));
        } else {
          setContainerScale(1);
        }
      }
    }
    
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Validate token and load dashboard
  useEffect(() => {
    if (!dashboardId) return;
    validateAndLoad();
  }, [dashboardId, token]);

  // Auto-refresh
  useEffect(() => {
    if (autoRefresh > 0 && authValid && widgets.length > 0) {
      const interval = setInterval(() => {
        widgets.forEach((w) => fetchWidgetData(w));
      }, autoRefresh * 1000);
      return () => clearInterval(interval);
    }
  }, [autoRefresh, authValid, widgets]);

  async function validateAndLoad() {
    setLoading(true);
    setError(null);

    try {
      // Validate token if provided
      if (token) {
        const validateRes = await fetch(`${API_BASE}/api/embed/validate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });

        if (!validateRes.ok) {
          // Try to continue without token validation (backend might not have endpoint yet)
          console.warn("Token validation endpoint not available, trying session auth");
        } else {
          const validateData = await validateRes.json();
          if (!validateData.valid) {
            throw new Error("Invalid or expired embed token");
          }
          setPermissions(validateData.permissions || { canView: true, canEdit: false });
        }
      }

      // Load dashboard
      const headers = { "Content-Type": "application/json" };
      if (token) {
        headers["X-Embed-Token"] = token;
      }

      const dashRes = await fetch(`${API_BASE}/api/dashboards/${dashboardId}`, {
        headers,
        credentials: "include",
      });

      if (!dashRes.ok) {
        if (dashRes.status === 401 || dashRes.status === 403) {
          throw new Error("Access denied. Please check your embed token or login.");
        }
        throw new Error("Failed to load dashboard");
      }

      const dashData = await dashRes.json();
      setDashboard(dashData);
      setPermissions(dashData.effectivePermissions || { canView: true, canEdit: false });

      // Load filters if saved
      if (Array.isArray(dashData.filters_json)) {
        setGlobalFilters(dashData.filters_json);
      }

      // Load widgets
      const widgetsRes = await fetch(`${API_BASE}/api/dashboards/${dashboardId}/widgets`, {
        headers,
        credentials: "include",
      });

      if (widgetsRes.ok) {
        const widgetsData = await widgetsRes.json();
        setWidgets(widgetsData);

        // Build layouts - match engine exactly
        const lg = widgetsData.map((w, idx) => ({
          i: String(w.id),
          x: w.pos_x ?? (idx % 3) * 4,
          y: w.pos_y ?? Math.floor(idx / 3) * 3,
          w: w.width || 4,
          h: w.height || 3,
          static: true, // Disable dragging in embed
        }));
        setLayouts({ lg });

        // Fetch data for each widget
        widgetsData.forEach((w) => fetchWidgetData(w));
      }

      setAuthValid(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function fetchWidgetData(widget) {
    const id = widget.id;
    const baseVisual = widget.visual_json;
    const dataSourceId = widget.data_source_id;

    if (!baseVisual || !dataSourceId) {
      setWidgetResults((prev) => ({
        ...prev,
        [id]: { loading: false, error: "Widget configuration error", result: null },
      }));
      return;
    }

    setWidgetResults((prev) => ({ ...prev, [id]: { loading: true, error: null, result: null } }));

    try {
      // Handle SQL mode widgets
      if (baseVisual.mode === "sql" && baseVisual.raw_sql) {
        const resp = await fetch(`${API_BASE}/api/sql/execute`, {
          method: "POST",
          headers: { 
            "Content-Type": "application/json",
            ...(token ? { "X-Embed-Token": token } : {}),
          },
          credentials: "include",
          body: JSON.stringify({ data_source_id: dataSourceId, sql: baseVisual.raw_sql }),
        });

        if (!resp.ok) throw new Error("Query failed");
        const data = await resp.json();
        
        let result = data.result || (data.columns ? { columns: data.columns, rows: data.rows } : null);
        setWidgetResults((prev) => ({ ...prev, [id]: { loading: false, error: null, result } }));
        return;
      }

      // Visual query mode
      const visual = JSON.parse(JSON.stringify(baseVisual));
      if (!visual.filters) visual.filters = [];

      // Apply global filters (simplified)
      globalFilters.forEach((f) => {
        if (f.column && f.value) {
          visual.filters.push({
            column: f.column,
            operator: f.operator || "=",
            value: f.value,
          });
        }
      });

      const resp = await fetch(`${API_BASE}/api/visual-query/preview`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          ...(token ? { "X-Embed-Token": token } : {}),
        },
        credentials: "include",
        body: JSON.stringify({ data_source_id: dataSourceId, visual }),
      });

      if (!resp.ok) throw new Error("Query failed");
      const data = await resp.json();
      setWidgetResults((prev) => ({ ...prev, [id]: { loading: false, error: null, result: data.result || null } }));
    } catch (err) {
      setWidgetResults((prev) => ({ ...prev, [id]: { loading: false, error: err.message, result: null } }));
    }
  }

  function refreshAllWidgets() {
    widgets.forEach((w) => fetchWidgetData(w));
  }

  function openInEngine() {
    // Open full dashboard in new tab (only on client)
    if (mounted && typeof window !== "undefined") {
      const engineUrl = `/dashboards/${dashboardId}`;
      window.open(engineUrl, "_blank");
    }
  }

  function renderWidget(widget) {
    const state = widgetResults[widget.id] || { loading: false, error: null, result: null };
    const chartType = widget.chart_type || "bar";
    const chartOpt = buildChartOption(state.result, chartType);
    const kpiData = chartType === "kpi" ? extractKpi(state.result) : null;
    const cfg = widget.config_json || {};
    const palette = cfg.colors?.length > 0 ? cfg.colors : ["#3b82f6", "#22c55e", "#f97316", "#a855f7", "#eab308", "#64748b"];

    return (
      <div key={widget.id} className="embed-widget">
        <div className="embed-widget-header">
          <span className="embed-widget-title">{widget.title}</span>
          <span className="embed-widget-type">{CHART_TYPE_LABELS[chartType] || chartType}</span>
        </div>

        <div className="embed-widget-body">
          {state.loading && <div className="embed-loading">Loading...</div>}
          {state.error && <div className="embed-error">{state.error}</div>}

          {state.result && (
            <>
              {chartType === "kpi" && kpiData && (
                <div className="embed-kpi">
                  <div className="embed-kpi-label">{kpiData.label}</div>
                  <div className="embed-kpi-value" style={{ color: palette[0] }}>
                    {cfg.format === "percent"
                      ? (kpiData.value * 100).toFixed(1) + "%"
                      : cfg.format === "currency"
                      ? "$" + kpiData.value.toLocaleString()
                      : kpiData.value.toLocaleString()}
                  </div>
                </div>
              )}

              {cfg.showChart !== false && chartOpt && chartType !== "table" && chartType !== "kpi" && (
                <ReactECharts
                  option={{
                    ...chartOpt,
                    color: palette,
                    series: chartOpt.series?.map((s) => {
                      if (["pie", "donut", "funnel", "treemap", "sunburst"].includes(chartType)) {
                        return s;
                      }
                      if (chartType === "bar") {
                        return { ...s, itemStyle: { color: (params) => palette[params.dataIndex % palette.length] } };
                      }
                      return { ...s, itemStyle: { color: palette[0] } };
                    }),
                  }}
                  style={{ height: "100%", width: "100%" }}
                />
              )}

              {chartType === "table" && state.result.columns && state.result.rows && (
                <div className="embed-table-container">
                  <table className="embed-table">
                    <thead>
                      <tr>
                        {state.result.columns.map((c) => (
                          <th key={c}>{c}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {state.result.rows.slice(0, 20).map((row, i) => (
                        <tr key={i}>
                          {row.map((cell, j) => (
                            <td key={j}>{String(cell)}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  // Loading state
  if (loading) {
    return (
      <div className="embed-center">
        <div className="embed-spinner" />
        <p>Loading dashboard...</p>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="embed-center embed-error-page">
        <div className="embed-error-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="48" height="48">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 8v4M12 16h.01" />
          </svg>
        </div>
        <h2>Unable to Load Dashboard</h2>
        <p>{error}</p>
        <button className="embed-btn" onClick={validateAndLoad}>
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="embed-dashboard">
      {/* Header */}
      {!hideTitle && (
        <div className="embed-header">
          <div className="embed-header-left">
            <h1 className="embed-dashboard-title">{dashboard?.name || "Dashboard"}</h1>
            {dashboard?.description && (
              <p className="embed-dashboard-desc">{dashboard.description}</p>
            )}
          </div>
          <div className="embed-header-right">
            {!hideFilters && globalFilters.length > 0 && (
              <button
                className="embed-btn embed-btn-secondary"
                onClick={() => setShowFilters(!showFilters)}
              >
                {EmbedIcons.filter}
                Filters ({globalFilters.length})
              </button>
            )}
            <button className="embed-btn embed-btn-secondary" onClick={refreshAllWidgets}>
              {EmbedIcons.refresh}
              Refresh
            </button>
            {!hideEdit && permissions.canEdit && (
              <button className="embed-btn embed-btn-primary" onClick={openInEngine}>
                {EmbedIcons.externalLink}
                Edit in Dashboard Engine
              </button>
            )}
          </div>
        </div>
      )}

      {/* Filters (if shown) */}
      {!hideFilters && showFilters && globalFilters.length > 0 && (
        <div className="embed-filters">
          {globalFilters.map((f) => (
            <div key={f.id} className="embed-filter-chip">
              <span className="embed-filter-col">{f.column}</span>
              <span className="embed-filter-op">{f.operator}</span>
              <span className="embed-filter-val">{f.value}</span>
            </div>
          ))}
        </div>
      )}

      {/* Widgets Grid */}
      <div 
        className="embed-grid-container"
        style={{
          transform: containerScale < 1 ? `scale(${containerScale})` : undefined,
          transformOrigin: 'top left',
          width: containerScale < 1 ? `${100 / containerScale}%` : '100%',
        }}
      >
        {widgets.length === 0 ? (
          <div className="embed-empty">
            <p>No widgets in this dashboard</p>
          </div>
        ) : (
          <ResponsiveGridLayout
            className="embed-grid"
            layouts={layouts}
            breakpoints={{ lg: 0 }}
            cols={{ lg: 12 }}
            rowHeight={70}
            margin={[16, 16]}
            isDraggable={false}
            isResizable={false}
          >
            {widgets.map((widget) => (
              <div key={widget.id}>{renderWidget(widget)}</div>
            ))}
          </ResponsiveGridLayout>
        )}
      </div>

      {/* Powered by footer */}
      <div className="embed-footer">
        <span>Powered by Dashboard Engine</span>
      </div>
    </div>
  );
}

function EmbedDashboardWrapper({ params }) {
  // Unwrap params - handle both Promise (Next.js 15+) and direct object
  const resolvedParams = typeof params?.then === "function" ? use(params) : params;
  const dashboardId = resolvedParams?.id ? Number(resolvedParams.id) : null;

  if (!dashboardId) {
    return (
      <div className="embed-center">
        <div className="embed-error">Invalid dashboard ID</div>
      </div>
    );
  }

  return <EmbedDashboardContent dashboardId={dashboardId} />;
}

export default function EmbedDashboardPage({ params }) {
  return (
    <Suspense fallback={<div className="embed-center"><div className="embed-spinner" /></div>}>
      <EmbedDashboardWrapper params={params} />
    </Suspense>
  );
}

