"use client";

import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Responsive, WidthProvider } from "react-grid-layout";
import {
  buildChartOption,
  extractKpi,
  SUPPORTED_CHART_TYPES,
  CHART_TYPE_LABELS,
} from "../../../lib/charting";
import Layout, { Icons } from "../../../components/Layout";
import { useAuth } from "../../../contexts/AuthContext";

const ReactECharts = dynamic(() => import("echarts-for-react"), { ssr: false });
const ResponsiveGridLayout = WidthProvider(Responsive);

export default function DashboardPage({ params }) {
  const router = useRouter();
  const { user } = useAuth();
  
  // Extract dashboard ID from URL params
  const [dashboardId, setDashboardId] = useState(null);
  const [dashboardName, setDashboardName] = useState("Dashboard");
  const [dashboardDescription, setDashboardDescription] = useState("");
  
  // RBAC permissions state
  const [dashboardPermissions, setDashboardPermissions] = useState({
    canView: true,
    canEdit: true,
    canManage: true,
  });
  const [accessDenied, setAccessDenied] = useState(false);
  
  useEffect(() => {
    if (params && typeof params.then === 'function') {
      params.then((p) => setDashboardId(Number(p.id)));
    } else if (params && params.id) {
      setDashboardId(Number(params.id));
    }
  }, [params]);
  
  const [widgets, setWidgets] = useState([]);
  const [loadingWidgets, setLoadingWidgets] = useState(false);
  const [widgetsError, setWidgetsError] = useState(null);
  const [widgetResults, setWidgetResults] = useState({});
  const [layouts, setLayouts] = useState({ lg: [] });
  
  // Track the primary data source used in this dashboard (for AI context)
  const [primaryDataSourceId, setPrimaryDataSourceId] = useState(null);

  // ----- Widget editor state -----
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorWidgetId, setEditorWidgetId] = useState(null);
  const [editorTitle, setEditorTitle] = useState("");
  const [editorDescription, setEditorDescription] = useState("");
  const [editorChartType, setEditorChartType] = useState("bar");
  const [editorSaving, setEditorSaving] = useState(false);
  const [editorError, setEditorError] = useState(null);
  const [editorShowChart, setEditorShowChart] = useState(true);
  const [editorShowTable, setEditorShowTable] = useState(true);
  const [editorColor, setEditorColor] = useState("#3b82f6");
  const [editorColors, setEditorColors] = useState(["#3b82f6", "#22c55e", "#f97316", "#a855f7", "#eab308", "#64748b"]);
  const [editorFormat, setEditorFormat] = useState("number");
  const [editorFilterMappings, setEditorFilterMappings] = useState([]);
  
  const availableColors = [
    { value: "#3b82f6", label: "Blue" },
    { value: "#22c55e", label: "Green" },
    { value: "#f97316", label: "Orange" },
    { value: "#a855f7", label: "Purple" },
    { value: "#eab308", label: "Yellow" },
    { value: "#64748b", label: "Gray" },
    { value: "#ef4444", label: "Red" },
    { value: "#14b8a6", label: "Teal" },
    { value: "#ec4899", label: "Pink" },
    { value: "#06b6d4", label: "Cyan" },
  ];

  // ----- Global filter state -----
  const [globalFilters, setGlobalFilters] = useState([]);

  // ----- Delete confirmation state -----
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteWidgetId, setDeleteWidgetId] = useState(null);
  const [deleteWidgetTitle, setDeleteWidgetTitle] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  // ----- Canvas Controls -----
  const [canvasZoom, setCanvasZoom] = useState(1);
  const [canvasMode, setCanvasMode] = useState("free"); // "free" or "compact"
  const [showMinimap, setShowMinimap] = useState(false);

  // ----- Share dashboard state -----
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareLinks, setShareLinks] = useState([]);
  const [loadingShares, setLoadingShares] = useState(false);
  const [creatingShare, setCreatingShare] = useState(false);
  const [newShare, setNewShare] = useState({
    name: "",
    isPublic: false,
    password: "",
    expiresAt: "",
    allowedEmails: "",
    rowFilters: "",
  });
  const [copiedShareId, setCopiedShareId] = useState(null);

  // ----- Embed dashboard state -----
  const [showEmbedModal, setShowEmbedModal] = useState(false);
  const [embedConfig, setEmbedConfig] = useState({
    width: "100%",
    height: "600",
    theme: "dark",
    hideTitle: false,
    hideFilters: false,
    hideEdit: false,
    autoRefresh: 0,
  });
  const [copiedEmbed, setCopiedEmbed] = useState(false);

  // ----- Filter helpers -----
  function addFilter() {
    setGlobalFilters((prev) => [
      ...prev,
      { id: Date.now(), column: "", type: "text", operator: "contains", value: "", valueTo: "" },
    ]);
  }

  function updateFilter(id, patch) {
    setGlobalFilters((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  }

  function removeFilter(id) {
    setGlobalFilters((prev) => prev.filter((f) => f.id !== id));
  }

  async function loadWidgets() {
    setLoadingWidgets(true);
    setWidgetsError(null);
    try {
      const res = await fetch(`http://127.0.0.1:8000/api/dashboards/${dashboardId}/widgets`);
      
      if (res.status === 403) {
        setAccessDenied(true);
        return;
      }
      
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Backend error (${res.status}): ${text}`);
      }
      const data = await res.json();
      // Handle response format: { widgets: [...] } or [...]
      const widgetList = data.widgets || data;
      
      // Add default permissions if not present (full access until RBAC is implemented)
      const enhancedWidgets = widgetList.map((w) => ({
        ...w,
        effectivePermissions: w.effectivePermissions || {
          canView: true,
          canEdit: true,
        },
      }));
      
      setWidgets(enhancedWidgets);
      
      // Set the primary data source ID (use the first widget's data source)
      if (enhancedWidgets.length > 0 && enhancedWidgets[0].data_source_id) {
        setPrimaryDataSourceId(enhancedWidgets[0].data_source_id);
      }

      const lgLayout = enhancedWidgets.map((w, idx) => ({
        i: String(w.id),
        x: w.pos_x ?? (idx % 3) * 4,
        y: w.pos_y ?? Math.floor(idx / 3) * 3,
        w: w.width || 4,
        h: w.height || 3,
        minW: 3,
        minH: 2,
      }));

      setLayouts({ lg: lgLayout, md: lgLayout, sm: lgLayout, xs: lgLayout, xxs: lgLayout });
      enhancedWidgets.forEach((w) => fetchWidgetData(w));
    } catch (err) {
      setWidgetsError(err.message);
    } finally {
      setLoadingWidgets(false);
    }
  }

  function widgetUsesColumn(widget, colName) {
    const v = widget.visual_json || {};
    const cols = v.columns || [];
    const groups = v.group_by || [];
    const filters = v.filters || [];
    return cols.includes(colName) || groups.includes(colName) || filters.some((f) => f.column === colName);
  }

  function getAllAvailableColumns() {
    const columnSet = new Set();
    widgets.forEach((widget) => {
      const v = widget.visual_json || {};
      (v.columns || []).forEach((c) => columnSet.add(c));
      (v.group_by || []).forEach((c) => columnSet.add(c));
      (v.filters || []).forEach((f) => f.column && columnSet.add(f.column));
      (v.aggregations || []).forEach((a) => a.column && a.column !== "*" && columnSet.add(a.column));
    });
    return Array.from(columnSet).sort();
  }

  async function fetchWidgetData(widget) {
    const id = widget.id;
    const baseVisual = widget.visual_json;
    const dataSourceId = widget.data_source_id;

    if (!baseVisual || !dataSourceId) {
      setWidgetResults((prev) => ({
        ...prev,
        [id]: { loading: false, error: "Widget has no visual_json or data_source_id", result: null },
      }));
      return;
    }

    setWidgetResults((prev) => ({ ...prev, [id]: { loading: true, error: null, result: null } }));

    try {
      // Check if this widget uses raw SQL mode
      if (baseVisual.mode === "sql" && baseVisual.raw_sql) {
        // Execute raw SQL
        const resp = await fetch("http://127.0.0.1:8000/api/sql/execute", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data_source_id: dataSourceId, sql: baseVisual.raw_sql }),
        });
        if (!resp.ok) {
          const text = await resp.text();
          throw new Error(`SQL error (${resp.status}): ${text}`);
        }
        const data = await resp.json();
        
        // Handle different response formats
        let result = null;
        if (data.result && data.result.columns) {
          result = data.result;
        } else if (data.columns && data.rows) {
          result = { columns: data.columns, rows: data.rows };
        } else if (data.data && data.data.columns) {
          result = data.data;
        }
        
        setWidgetResults((prev) => ({ ...prev, [id]: { loading: false, error: null, result } }));
        return;
      }
      
      // Visual query mode
      const visual = JSON.parse(JSON.stringify(baseVisual));
      if (!visual.filters) visual.filters = [];

      const cfg = widget.config_json || {};
      const filterMappings = cfg.filterMappings || [];

      globalFilters.forEach((f) => {
        const rawCol = (f.column || "").trim();
        if (!rawCol) return;
        const mapping = filterMappings.find((m) => m.filterColumn === rawCol);
        const targetCol = mapping ? mapping.widgetColumn : rawCol;
        if (!targetCol || !widgetUsesColumn(widget, targetCol)) return;

        if (f.type === "text") {
          if (f.operator === "contains") visual.filters.push({ column: targetCol, operator: "ILIKE", value: `%${f.value}%` });
          else if (f.operator === "equals") visual.filters.push({ column: targetCol, operator: "=", value: f.value });
          else if (f.operator === "starts") visual.filters.push({ column: targetCol, operator: "ILIKE", value: `${f.value}%` });
        } else if (f.type === "date") {
          if (f.operator === "between") {
            if (f.value) visual.filters.push({ column: targetCol, operator: ">=", value: f.value });
            if (f.valueTo) visual.filters.push({ column: targetCol, operator: "<=", value: f.valueTo });
          } else {
            visual.filters.push({ column: targetCol, operator: f.operator, value: f.value });
          }
        } else if (f.type === "number") {
          const v1 = f.value === "" ? null : Number(f.value);
          const v2 = f.valueTo === "" ? null : Number(f.valueTo);
          if (f.operator === "between") {
            if (v1 !== null) visual.filters.push({ column: targetCol, operator: ">=", value: v1 });
            if (v2 !== null) visual.filters.push({ column: targetCol, operator: "<=", value: v2 });
          } else if (v1 !== null) {
            visual.filters.push({ column: targetCol, operator: f.operator, value: v1 });
          }
        }
      });

      const resp = await fetch("http://127.0.0.1:8000/api/visual-query/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data_source_id: dataSourceId, visual }),
      });
      if (!resp.ok) {
        const text = await resp.text();
        throw new Error(`Preview error (${resp.status}): ${text}`);
      }
      const data = await resp.json();
      setWidgetResults((prev) => ({ ...prev, [id]: { loading: false, error: null, result: data.result || null } }));
    } catch (err) {
      setWidgetResults((prev) => ({ ...prev, [id]: { loading: false, error: err.message, result: null } }));
    }
  }

  function refreshAllWidgets() {
    if (widgets && widgets.length > 0) {
      widgets.forEach((w) => fetchWidgetData(w));
    }
  }

  function clearAllFilters() {
    setGlobalFilters([]);
    setTimeout(() => {
      if (widgets && widgets.length > 0) {
        widgets.forEach((w) => fetchWidgetData(w));
      }
    }, 10);
  }

  async function saveFiltersToDashboard() {
    try {
      const resp = await fetch(`http://127.0.0.1:8000/api/dashboards/${dashboardId}/filters`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filters_json: globalFilters }),
      });
      if (!resp.ok) throw new Error(await resp.text());
      alert("Filters saved as default for this dashboard.");
    } catch (err) {
      alert("Error saving filters: " + err.message);
    }
  }

  // ----- Share dashboard functions -----
  async function loadShareLinks() {
    if (!dashboardId) return;
    setLoadingShares(true);
    try {
      const resp = await fetch(`http://127.0.0.1:8000/api/dashboards/${dashboardId}/shares`, {
        credentials: "include",
      });
      if (resp.ok) {
        const data = await resp.json();
        setShareLinks(data.shares || []);
      }
    } catch (err) {
      console.error("Failed to load share links:", err);
    } finally {
      setLoadingShares(false);
    }
  }

  async function createShareLink() {
    if (!newShare.name.trim()) {
      alert("Please enter a name for this share link");
      return;
    }
    setCreatingShare(true);
    try {
      const payload = {
        name: newShare.name,
        isPublic: newShare.isPublic,
        password: newShare.password || null,
        expiresAt: newShare.expiresAt || null,
        allowedEmails: newShare.allowedEmails ? newShare.allowedEmails.split(",").map((e) => e.trim()) : null,
        rowFilters: newShare.rowFilters ? JSON.parse(newShare.rowFilters) : null,
      };
      const resp = await fetch(`http://127.0.0.1:8000/api/dashboards/${dashboardId}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      if (!resp.ok) throw new Error(await resp.text());
      setNewShare({
        name: "",
        isPublic: false,
        password: "",
        expiresAt: "",
        allowedEmails: "",
        rowFilters: "",
      });
      await loadShareLinks();
    } catch (err) {
      alert("Error creating share link: " + err.message);
    } finally {
      setCreatingShare(false);
    }
  }

  async function deleteShareLink(token) {
    if (!confirm("Delete this share link?")) return;
    try {
      const resp = await fetch(`http://127.0.0.1:8000/api/shares/${token}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!resp.ok) throw new Error(await resp.text());
      await loadShareLinks();
    } catch (err) {
      alert("Error deleting share link: " + err.message);
    }
  }

  async function toggleShareLink(token, isActive) {
    try {
      const resp = await fetch(`http://127.0.0.1:8000/api/shares/${token}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ isActive }),
      });
      if (!resp.ok) throw new Error(await resp.text());
      await loadShareLinks();
    } catch (err) {
      alert("Error updating share link: " + err.message);
    }
  }

  function copyShareLink(url, id) {
    navigator.clipboard.writeText(url);
    setCopiedShareId(id);
    setTimeout(() => setCopiedShareId(null), 2000);
  }

  useEffect(() => {
    if (dashboardId) loadWidgets();
  }, [dashboardId]);

  useEffect(() => {
    if (!dashboardId) return;
    
    async function loadDashboard() {
      try {
        const res = await fetch(`http://127.0.0.1:8000/api/dashboards/${dashboardId}`);
        
        if (res.status === 403) {
          setAccessDenied(true);
          return;
        }
        
        if (!res.ok) {
          throw new Error("Failed to load dashboard");
        }
        
        const d = await res.json();
        setDashboardName(d.name || `Dashboard ${dashboardId}`);
        setDashboardDescription(d.description || "");
        
        // Store effective permissions (default to full access until RBAC is implemented)
        setDashboardPermissions({
          canView: d.effectivePermissions?.canView ?? true,
          canEdit: d.effectivePermissions?.canEdit ?? true,
          canManage: d.effectivePermissions?.canManage ?? true,
        });
        
        if (Array.isArray(d.filters_json) && d.filters_json.length > 0) {
          setGlobalFilters(d.filters_json);
        }
      } catch (err) {
        console.error("Error loading dashboard:", err);
      }
    }
    
    loadDashboard();
  }, [dashboardId]);

  async function handleLayoutChange(currentLayout, allLayouts) {
    setLayouts(allLayouts);
    const lgLayout = allLayouts.lg || currentLayout;
    for (const item of lgLayout) {
      const widgetId = parseInt(item.i, 10);
      const widget = widgets.find((w) => w.id === widgetId);
      if (!widget) continue;
      if (widget.pos_x === item.x && widget.pos_y === item.y && widget.width === item.w && widget.height === item.h) continue;
      try {
        await fetch(`http://127.0.0.1:8000/api/widgets/${widgetId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pos_x: item.x, pos_y: item.y, width: item.w, height: item.h }),
        });
      } catch (err) {
        console.error("Failed to update widget layout", widgetId, err);
      }
    }
  }

  function openEditor(widget) {
    setEditorWidgetId(widget.id);
    setEditorTitle(widget.title || "");
    setEditorDescription(widget.description || "");
    setEditorChartType(widget.chart_type || "bar");
    setEditorError(null);
    const cfg = widget.config_json || {};
    setEditorShowChart(cfg.showChart ?? true);
    setEditorShowTable(cfg.showTable ?? true);
    setEditorColor(cfg.color ?? "#3b82f6");
    setEditorColors(cfg.colors ?? ["#3b82f6", "#22c55e", "#f97316", "#a855f7", "#eab308", "#64748b"]);
    setEditorFormat(cfg.format ?? "number");
    setEditorFilterMappings(cfg.filterMappings ?? []);
    setEditorOpen(true);
  }

  function closeEditor() {
    setEditorOpen(false);
    setEditorWidgetId(null);
  }

  async function saveEditor() {
    if (!editorWidgetId) return;
    setEditorSaving(true);
    setEditorError(null);
    try {
      const resp = await fetch(`http://127.0.0.1:8000/api/widgets/${editorWidgetId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: editorTitle,
            description: editorDescription,
            chart_type: editorChartType,
            config_json: {
              showChart: editorShowChart,
              showTable: editorShowTable,
              color: editorColor,
              colors: editorColors,
              format: editorFormat,
              filterMappings: editorFilterMappings,
            },
          }),
      });
      if (!resp.ok) throw new Error(`Save error (${resp.status}): ${await resp.text()}`);
      const updated = await resp.json();
      setWidgets((prev) => prev.map((w) => (w.id === updated.id ? { ...w, ...updated } : w)));
      closeEditor();
    } catch (err) {
      setEditorError(err.message);
    } finally {
      setEditorSaving(false);
    }
  }

  function openDeleteConfirm(widget) {
    setDeleteWidgetId(widget.id);
    setDeleteWidgetTitle(widget.title || "Untitled widget");
    setDeleteError(null);
    setDeleteConfirmOpen(true);
  }

  function closeDeleteConfirm() {
    setDeleteConfirmOpen(false);
    setDeleteWidgetId(null);
  }

  async function confirmDelete() {
    if (!deleteWidgetId) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const resp = await fetch(`http://127.0.0.1:8000/api/widgets/${deleteWidgetId}`, { method: "DELETE" });
      if (!resp.ok) throw new Error(`Delete error (${resp.status}): ${await resp.text()}`);
      setWidgets((prev) => prev.filter((w) => w.id !== deleteWidgetId));
      setWidgetResults((prev) => { const u = { ...prev }; delete u[deleteWidgetId]; return u; });
      closeDeleteConfirm();
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleting(false);
    }
  }

  function renderWidgetCard(widget) {
    const state = widgetResults[widget.id] || { loading: false, error: null, result: null };
    const chartType = widget.chart_type || "bar";
    const chartOpt = buildChartOption(state.result, chartType);
    const kpiData = chartType === "kpi" ? extractKpi(state.result) : null;
    const cfg = widget.config_json || {};
    const palette = cfg.colors && cfg.colors.length > 0 ? cfg.colors : ["#3b82f6", "#22c55e", "#f97316", "#a855f7", "#eab308", "#64748b"];
    
    // Check widget permissions
    const widgetPerms = widget.effectivePermissions || {};
    const canEditWidget = widgetPerms.canEdit !== false && dashboardPermissions.canEdit !== false;

    return (
      <div key={widget.id} className="widget-card">
        <div className="widget-header">
          <div>
            <span className="widget-title">{widget.title}</span>
            {widget.description && (
              <p style={{ fontSize: "11px", color: "var(--text-tertiary)", margin: "2px 0 0 0" }}>{widget.description}</p>
            )}
          </div>
          <div className="widget-meta">
            <span className="widget-tag">{chartType}</span>
            <span className="widget-tag">DS {widget.data_source_id}</span>
            {canEditWidget && (
              <div className="widget-actions">
                <button className="widget-action-btn react-grid-no-drag" onClick={() => openEditor(widget)} title="Edit">
                  {Icons.edit}
             </button>
                <button className="widget-action-btn danger react-grid-no-drag" onClick={() => openDeleteConfirm(widget)} title="Delete">
                  {Icons.trash}
             </button>
              </div>
            )}
          </div>
        </div>

        <div className="widget-body">
          {state.loading && <p style={{ color: "var(--text-secondary)" }}>Loading...</p>}
          {state.error && <p style={{ color: "var(--accent-red)", fontSize: "12px" }}>{state.error}</p>}

        {state.result && (
          <>
            {chartType === "kpi" && kpiData && (
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontSize: "12px", color: "var(--text-secondary)", marginBottom: "8px" }}>{kpiData.label}</div>
                  <div style={{ fontSize: "36px", fontWeight: "700", color: palette[0] }}>
                    {cfg.format === "percent" ? (kpiData.value * 100).toFixed(1) + "%" : cfg.format === "currency" ? "$" + kpiData.value.toLocaleString() : kpiData.value.toLocaleString()}
                </div>
              </div>
            )}

            {cfg.showChart !== false && chartOpt && chartType !== "table" && chartType !== "kpi" && (
                <div style={{ width: "100%", height: "100%" }}>
                <ReactECharts
                    option={{
                      ...chartOpt,
                      // Apply color palette for all chart types
                      color: palette,
                      // Only override itemStyle for bar charts (for gradient/per-bar colors)
                      // Leave pie/donut charts to use the color palette naturally
                      series: chartOpt.series.map((s) => {
                        // For pie/donut/funnel/treemap - don't override itemStyle, let ECharts use the color array
                        if (["pie", "donut", "funnel", "treemap", "sunburst"].includes(chartType)) {
                          return s;
                        }
                        // For bar charts - apply per-bar colors
                        if (chartType === "bar") {
                          return {
                            ...s,
                            itemStyle: { color: (params) => palette[params.dataIndex % palette.length] },
                          };
                        }
                        // For line/area charts - use first color
                        return {
                          ...s,
                          itemStyle: { color: palette[0] },
                          lineStyle: { color: palette[0] },
                          areaStyle: s.areaStyle ? { ...s.areaStyle, color: palette[0] } : undefined,
                        };
                      }),
                    }}
                    style={{ height: "100%", width: "100%" }}
                />
              </div>
            )}
            </>
          )}
        </div>

        {cfg.showTable !== false && state.result?.columns && state.result?.rows && (
          <div className="widget-footer">
            <table className="widget-footer-table">
                  <thead>
                    <tr>
                  {state.result.columns.slice(0, 3).map((c) => <th key={c}>{c}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                {state.result.rows.slice(0, 3).map((row, i) => (
                      <tr key={i}>
                    {row.slice(0, 3).map((cell, j) => <td key={j}>{String(cell)}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
        )}
      </div>
    );
  }

  if (!dashboardId) {
  return (
      <Layout>
        <div className="empty-state">
          <p>Loading dashboard...</p>
        </div>
      </Layout>
    );
  }

  // Access denied state
  if (accessDenied) {
    return (
      <Layout activeSection="dashboards">
        <div className="empty-state">
          <div className="empty-icon" style={{ color: "var(--accent-red)" }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="48" height="48">
              <circle cx="12" cy="12" r="10" />
              <path d="M15 9l-6 6M9 9l6 6" />
            </svg>
          </div>
          <div className="empty-title">Access Denied</div>
          <div className="empty-description">You don't have permission to access this dashboard</div>
          <button className="btn btn-primary" style={{ marginTop: "16px" }} onClick={() => router.push("/dashboards")}>
            Back to Dashboards
            </button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout activeSection="dashboards" dashboardId={dashboardId} selectedDataSourceId={primaryDataSourceId}>
      <div className="page-header">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <h1 className="page-title">{dashboardName}</h1>
            <p className="page-subtitle">
              {dashboardDescription || "Drag and resize cards. Layout saves automatically."}
            </p>
          </div>
          <div className="action-group">
            {dashboardPermissions.canManage && (
              <>
                <button
                  className="btn btn-secondary" 
                  onClick={() => setShowEmbedModal(true)}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                    <polyline points="16 18 22 12 16 6" />
                    <polyline points="8 6 2 12 8 18" />
                  </svg>
                  Embed
                </button>
                <button
                  className="btn btn-secondary" 
                  onClick={() => {
                    loadShareLinks();
                    setShowShareModal(true);
                  }}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                    <path d="M4 12v8a2 2 0 002 2h12a2 2 0 002-2v-8M16 6l-4-4-4 4M12 2v13" />
                  </svg>
                  Share
                </button>
                <button
                  className="btn btn-secondary" 
                  onClick={() => router.push(`/admin/dashboards/${dashboardId}/permissions`)}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                  Permissions
                </button>
              </>
            )}
            {dashboardPermissions.canEdit && (
              <button className="btn btn-primary" onClick={() => window.location.href = "/"}>
                {Icons.plus}
                Add Widget
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="filter-bar">
        <div className="filter-bar-header">
          <span className="filter-label">Filters</span>
          <button className="filter-chip" onClick={addFilter}>
            {Icons.plus}
            Add filter
                  </button>
          <div style={{ marginLeft: "auto", display: "flex", gap: "8px" }}>
            <button className="btn btn-primary btn-sm" onClick={refreshAllWidgets}>Apply</button>
              {globalFilters.length > 0 && (
                <>
                <button className="btn btn-secondary btn-sm" onClick={clearAllFilters}>Clear</button>
                <button className="btn btn-sm" style={{ background: "rgba(16, 185, 129, 0.1)", color: "var(--accent-green)", border: "1px solid rgba(16, 185, 129, 0.2)" }} onClick={saveFiltersToDashboard}>Save as default</button>
                </>
              )}
            </div>
          </div>

        {globalFilters.map((f) => (
          <div key={f.id} className="filter-row">
            <select className="form-select" style={{ width: "160px" }} value={f.column} onChange={(e) => updateFilter(f.id, { column: e.target.value })}>
                <option value="">Select column...</option>
              {getAllAvailableColumns().map((col) => <option key={col} value={col}>{col}</option>)}
              </select>
            <select className="form-select" style={{ width: "100px" }} value={f.type} onChange={(e) => updateFilter(f.id, { type: e.target.value })}>
                <option value="text">Text</option>
                <option value="date">Date</option>
                <option value="number">Number</option>
              </select>
            <select className="form-select" style={{ width: "120px" }} value={f.operator} onChange={(e) => updateFilter(f.id, { operator: e.target.value })}>
              {f.type === "text" ? (
                  <>
                    <option value="contains">contains</option>
                    <option value="equals">equals</option>
                    <option value="starts">starts with</option>
                  </>
              ) : (
                  <>
                    <option value="=">=</option>
                    <option value=">">&gt;</option>
                    <option value="<">&lt;</option>
                    <option value="between">between</option>
                  </>
                )}
              </select>
              {f.operator !== "between" ? (
              <input type={f.type === "date" ? "date" : "text"} className="form-input" style={{ width: "140px" }} value={f.value} onChange={(e) => updateFilter(f.id, { value: e.target.value })} placeholder="Value" />
              ) : (
                <>
                <input type={f.type === "date" ? "date" : "text"} className="form-input" style={{ width: "100px" }} value={f.value} onChange={(e) => updateFilter(f.id, { value: e.target.value })} placeholder="From" />
                <span style={{ color: "var(--text-tertiary)" }}>to</span>
                <input type={f.type === "date" ? "date" : "text"} className="form-input" style={{ width: "100px" }} value={f.valueTo} onChange={(e) => updateFilter(f.id, { valueTo: e.target.value })} placeholder="To" />
                </>
              )}
            <button className="btn btn-danger btn-sm" onClick={() => removeFilter(f.id)}>✕</button>
            </div>
        ))}

          {globalFilters.length === 0 && (
          <p className="filter-placeholder">No filters active. Click "+ Add filter" to create one.</p>
          )}
        </div>

      {/* Dashboard Content */}
      {loadingWidgets && <div className="empty-state"><p>Loading widgets...</p></div>}
      {widgetsError && <div style={{ padding: "16px", background: "rgba(239, 68, 68, 0.1)", borderRadius: "var(--radius-lg)", color: "var(--accent-red)" }}>{widgetsError}</div>}

        {!loadingWidgets && !widgetsError && widgets.length === 0 && (
        <div className="empty-state">
          <div className="empty-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="48" height="48">
              <rect x="3" y="3" width="7" height="9" rx="1" />
              <rect x="14" y="3" width="7" height="5" rx="1" />
              <rect x="14" y="12" width="7" height="9" rx="1" />
              <rect x="3" y="16" width="7" height="5" rx="1" />
            </svg>
          </div>
          <div className="empty-title">No widgets yet</div>
          <div className="empty-description">Go to Query Builder to create your first widget</div>
        </div>
        )}

        {!loadingWidgets && !widgetsError && widgets.length > 0 && (
        <div style={{ position: "relative" }}>
          {/* Canvas Controls Toolbar */}
          <div style={{ 
            display: "flex", 
            alignItems: "center", 
            gap: "12px", 
            marginBottom: "12px",
            padding: "8px 12px",
            background: "var(--bg-tertiary)",
            borderRadius: "var(--radius-md)",
            border: "1px solid var(--border-subtle)"
          }}>
            {/* Zoom Controls */}
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <span style={{ fontSize: "12px", color: "var(--text-secondary)", marginRight: "4px" }}>Zoom</span>
              <button 
                onClick={() => setCanvasZoom(Math.max(0.25, canvasZoom - 0.1))}
                style={{ 
                  padding: "4px 8px", 
                  background: "var(--bg-secondary)", 
                  border: "1px solid var(--border-default)",
                  borderRadius: "4px",
                  cursor: "pointer",
                  color: "var(--text-primary)",
                  fontSize: "14px",
                  fontWeight: "600"
                }}
                title="Zoom Out"
              >−</button>
              <span style={{ 
                minWidth: "50px", 
                textAlign: "center", 
                fontSize: "12px", 
                fontWeight: "500",
                color: "var(--text-primary)"
              }}>{Math.round(canvasZoom * 100)}%</span>
              <button 
                onClick={() => setCanvasZoom(Math.min(2, canvasZoom + 0.1))}
                style={{ 
                  padding: "4px 8px", 
                  background: "var(--bg-secondary)", 
                  border: "1px solid var(--border-default)",
                  borderRadius: "4px",
                  cursor: "pointer",
                  color: "var(--text-primary)",
                  fontSize: "14px",
                  fontWeight: "600"
                }}
                title="Zoom In"
              >+</button>
              <button 
                onClick={() => setCanvasZoom(1)}
                style={{ 
                  padding: "4px 8px", 
                  background: canvasZoom === 1 ? "var(--accent-primary)" : "var(--bg-secondary)", 
                  border: "1px solid var(--border-default)",
                  borderRadius: "4px",
                  cursor: "pointer",
                  color: canvasZoom === 1 ? "#fff" : "var(--text-primary)",
                  fontSize: "11px"
                }}
                title="Reset Zoom"
              >100%</button>
              <button 
                onClick={() => setCanvasZoom(0.5)}
                style={{ 
                  padding: "4px 8px", 
                  background: canvasZoom === 0.5 ? "var(--accent-primary)" : "var(--bg-secondary)", 
                  border: "1px solid var(--border-default)",
                  borderRadius: "4px",
                  cursor: "pointer",
                  color: canvasZoom === 0.5 ? "#fff" : "var(--text-primary)",
                  fontSize: "11px"
                }}
                title="Fit Overview"
              >50%</button>
            </div>

            <div style={{ width: "1px", height: "24px", background: "var(--border-default)" }} />

            {/* Layout Mode Toggle */}
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>Mode</span>
              <button 
                onClick={() => setCanvasMode("free")}
                style={{ 
                  padding: "4px 10px", 
                  background: canvasMode === "free" ? "var(--accent-primary)" : "var(--bg-secondary)", 
                  border: "1px solid var(--border-default)",
                  borderRadius: "4px 0 0 4px",
                  cursor: "pointer",
                  color: canvasMode === "free" ? "#fff" : "var(--text-primary)",
                  fontSize: "11px"
                }}
                title="Free positioning - widgets won't push each other"
              >Free</button>
              <button 
                onClick={() => setCanvasMode("compact")}
                style={{ 
                  padding: "4px 10px", 
                  background: canvasMode === "compact" ? "var(--accent-primary)" : "var(--bg-secondary)", 
                  border: "1px solid var(--border-default)",
                  borderLeft: "none",
                  borderRadius: "0 4px 4px 0",
                  cursor: "pointer",
                  color: canvasMode === "compact" ? "#fff" : "var(--text-primary)",
                  fontSize: "11px"
                }}
                title="Auto-compact - widgets will stack and fill gaps"
              >Compact</button>
            </div>

            <div style={{ width: "1px", height: "24px", background: "var(--border-default)" }} />

            {/* Minimap Toggle */}
            <button 
              onClick={() => setShowMinimap(!showMinimap)}
              style={{ 
                padding: "4px 10px", 
                background: showMinimap ? "var(--accent-primary)" : "var(--bg-secondary)", 
                border: "1px solid var(--border-default)",
                borderRadius: "4px",
                cursor: "pointer",
                color: showMinimap ? "#fff" : "var(--text-primary)",
                fontSize: "11px",
                display: "flex",
                alignItems: "center",
                gap: "4px"
              }}
              title="Toggle minimap for navigation"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <rect x="7" y="7" width="3" height="3" />
                <rect x="14" y="7" width="3" height="3" />
                <rect x="7" y="14" width="3" height="3" />
              </svg>
              Minimap
            </button>

            <div style={{ flex: 1 }} />

            {/* Widget Count */}
            <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
              {widgets.length} widget{widgets.length !== 1 ? "s" : ""}
            </span>
          </div>

          {/* Canvas Container with Zoom */}
          <div style={{ 
            background: "var(--bg-secondary)", 
            borderRadius: "var(--radius-lg)", 
            border: "1px solid var(--border-subtle)", 
            padding: "16px",
            overflow: "auto",
            maxHeight: "calc(100vh - 280px)",
            position: "relative"
          }}>
            {/* Minimap */}
            {showMinimap && (
              <div style={{
                position: "absolute",
                top: "16px",
                right: "16px",
                width: "200px",
                height: "150px",
                background: "var(--bg-tertiary)",
                border: "1px solid var(--border-default)",
                borderRadius: "8px",
                zIndex: 100,
                padding: "8px",
                boxShadow: "0 4px 12px rgba(0,0,0,0.15)"
              }}>
                <div style={{ fontSize: "10px", color: "var(--text-secondary)", marginBottom: "6px", fontWeight: "600" }}>MINIMAP</div>
                <div style={{ 
                  display: "grid", 
                  gridTemplateColumns: "repeat(4, 1fr)", 
                  gap: "3px",
                  height: "calc(100% - 20px)"
                }}>
                  {widgets.slice(0, 12).map((w, i) => (
                    <div 
                      key={w.id} 
                      style={{ 
                        background: "var(--accent-primary)", 
                        borderRadius: "2px",
                        opacity: 0.6,
                        cursor: "pointer"
                      }}
                      title={w.title}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Zoomable Canvas */}
            <div style={{ 
              transform: `scale(${canvasZoom})`,
              transformOrigin: "top left",
              width: canvasZoom < 1 ? `${100 / canvasZoom}%` : "100%",
              transition: "transform 0.2s ease"
            }}>
            <ResponsiveGridLayout
              className="layout"
              layouts={layouts}
              breakpoints={{ lg: 1200, md: 996, sm: 768, xs: 480, xxs: 0 }}
              cols={{ lg: 12, md: 10, sm: 8, xs: 4, xxs: 2 }}
              rowHeight={70}
              margin={[16, 16]}
              isDraggable
              isResizable
              compactType={canvasMode === "compact" ? "vertical" : null}
              preventCollision={canvasMode === "free"}
              onLayoutChange={handleLayoutChange}
              draggableCancel=".react-grid-no-drag"
            >
              {widgets.map((w) => (
              <div key={String(w.id)}>{renderWidgetCard(w)}</div>
              ))}
            </ResponsiveGridLayout>
            </div>
          </div>
        </div>
        )}

      {/* Delete Modal */}
      {/* Share Dashboard Modal */}
      {showShareModal && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }} onClick={() => setShowShareModal(false)}>
          <div className="card" style={{ width: "600px", maxHeight: "80vh", overflow: "auto" }} onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <span className="card-title">Share Dashboard</span>
              <button className="widget-action-btn" onClick={() => setShowShareModal(false)}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16"><path d="M18 6L6 18M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="card-body">
              {/* Create new share link */}
              <div style={{ marginBottom: "24px", padding: "16px", background: "var(--bg-tertiary)", borderRadius: "8px" }}>
                <h3 style={{ fontSize: "14px", fontWeight: "600", marginBottom: "12px" }}>Create Share Link</h3>
                <div className="form-group">
                  <label className="form-label">Link Name</label>
                  <input type="text" className="form-input" value={newShare.name} onChange={(e) => setNewShare({ ...newShare, name: e.target.value })} placeholder="e.g., Q4 Report for Board" />
                </div>
                <div className="form-row" style={{ flexWrap: "wrap" }}>
                  <div className="form-group" style={{ flex: "1 1 150px", minWidth: 0 }}>
                    <label className="form-label">Expiration</label>
                    <input type="date" className="form-input" value={newShare.expiresAt} onChange={(e) => setNewShare({ ...newShare, expiresAt: e.target.value })} min={new Date().toISOString().split("T")[0]} />
                  </div>
                  <div className="form-group" style={{ flex: "1 1 200px", minWidth: 0 }}>
                    <label className="form-label">Password (optional)</label>
                    <input type="password" className="form-input" value={newShare.password} onChange={(e) => setNewShare({ ...newShare, password: e.target.value })} placeholder="Leave empty for no password" />
                  </div>
                </div>
                <div className="form-group">
                  <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                    <input type="checkbox" checked={newShare.isPublic} onChange={(e) => setNewShare({ ...newShare, isPublic: e.target.checked })} />
                    <span style={{ fontSize: "13px" }}>Public link (no authentication required)</span>
                  </label>
                </div>
                {!newShare.isPublic && (
                  <div className="form-group">
                    <label className="form-label">Allowed Emails (comma-separated)</label>
                    <input type="text" className="form-input" value={newShare.allowedEmails} onChange={(e) => setNewShare({ ...newShare, allowedEmails: e.target.value })} placeholder="user1@example.com, user2@example.com" />
                  </div>
                )}
                <div className="form-group">
                  <label className="form-label">Row Filters (JSON, optional)</label>
                  <input type="text" className="form-input" value={newShare.rowFilters} onChange={(e) => setNewShare({ ...newShare, rowFilters: e.target.value })} placeholder='e.g., {"region": "EMEA"}' />
                  <p style={{ fontSize: "11px", color: "var(--text-tertiary)", marginTop: "4px" }}>Restrict data shown to viewers based on these filters</p>
                </div>
                <button className="btn btn-primary" style={{ width: "100%" }} onClick={createShareLink} disabled={creatingShare}>
                  {creatingShare ? "Creating..." : "Create Share Link"}
                </button>
              </div>

              {/* Existing share links */}
              <h3 style={{ fontSize: "14px", fontWeight: "600", marginBottom: "12px" }}>Existing Share Links</h3>
              {loadingShares ? (
                <p style={{ color: "var(--text-tertiary)" }}>Loading...</p>
              ) : shareLinks.length === 0 ? (
                <p style={{ color: "var(--text-tertiary)", fontSize: "13px" }}>No share links yet. Create one above.</p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {shareLinks.map((share) => (
                    <div key={share.id} style={{ padding: "12px", background: "var(--bg-tertiary)", borderRadius: "8px", opacity: share.isActive !== false ? 1 : 0.6 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "8px" }}>
                        <div>
                          <div style={{ fontWeight: "500", marginBottom: "4px" }}>{share.name}</div>
                          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                            {share.isPublic && <span className="widget-tag" style={{ background: "rgba(16, 185, 129, 0.2)", color: "var(--accent-green)" }}>Public</span>}
                            {share.hasPassword && <span className="widget-tag">Password</span>}
                            {share.expiresAt && (
                              <span className="widget-tag" style={{ background: new Date(share.expiresAt) < new Date() ? "rgba(239, 68, 68, 0.2)" : undefined, color: new Date(share.expiresAt) < new Date() ? "var(--accent-red)" : undefined }}>
                                {new Date(share.expiresAt) < new Date() ? "Expired" : `Expires ${new Date(share.expiresAt).toLocaleDateString()}`}
                              </span>
                            )}
                            {share.viewCount > 0 && <span className="widget-tag">{share.viewCount} views</span>}
                          </div>
                        </div>
                        <div style={{ display: "flex", gap: "4px" }}>
                          <button className="widget-action-btn" onClick={() => copyShareLink(share.url, share.id)} title="Copy link">
                            {copiedShareId === share.id ? (
                              <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-green)" strokeWidth="2" width="14" height="14"><path d="M20 6L9 17l-5-5" /></svg>
                            ) : (
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"><rect x="9" y="9" width="13" height="13" rx="2" ry="2" /><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" /></svg>
                            )}
                          </button>
                          <button className="widget-action-btn" onClick={() => toggleShareLink(share.token, !share.isActive)} title={share.isActive !== false ? "Disable" : "Enable"}>
                            {share.isActive !== false ? (
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"><rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0110 0v4" /></svg>
                            ) : (
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"><rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 019.9-1" /></svg>
                            )}
                          </button>
                          <button className="widget-action-btn danger" onClick={() => deleteShareLink(share.token)} title="Delete">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"><path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2" /></svg>
                          </button>
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <code style={{ flex: 1, padding: "6px 10px", background: "var(--bg-secondary)", borderRadius: "4px", fontSize: "11px", fontFamily: "var(--font-mono)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {share.url}
                        </code>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Embed Dashboard Modal */}
      {showEmbedModal && (
        <div className="embed-modal-overlay" onClick={() => setShowEmbedModal(false)}>
          <div className="embed-modal" onClick={(e) => e.stopPropagation()}>
            <div className="embed-modal-header">
              <span className="embed-modal-title">Embed Dashboard</span>
              <button className="embed-modal-close" onClick={() => setShowEmbedModal(false)}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="embed-modal-body">
              {/* Configuration */}
              <div className="embed-config-section">
                <label className="embed-config-label">Dimensions</label>
                <div className="embed-config-row">
                  <div className="form-group">
                    <label className="form-label">Width</label>
                    <input
                      type="text"
                      className="form-input"
                      value={embedConfig.width}
                      onChange={(e) => setEmbedConfig({ ...embedConfig, width: e.target.value })}
                      placeholder="e.g., 100%, 800px"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Height</label>
                    <input
                      type="text"
                      className="form-input"
                      value={embedConfig.height}
                      onChange={(e) => setEmbedConfig({ ...embedConfig, height: e.target.value })}
                      placeholder="e.g., 600"
                    />
                  </div>
                </div>
              </div>

              <div className="embed-config-section">
                <label className="embed-config-label">Display Options</label>
                <div className="embed-config-row">
                  <div className="form-group">
                    <label className="form-label">Theme</label>
                    <select
                      className="form-select"
                      value={embedConfig.theme}
                      onChange={(e) => setEmbedConfig({ ...embedConfig, theme: e.target.value })}
                    >
                      <option value="dark">Dark</option>
                      <option value="light">Light</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Auto Refresh (seconds)</label>
                    <input
                      type="number"
                      className="form-input"
                      value={embedConfig.autoRefresh}
                      onChange={(e) => setEmbedConfig({ ...embedConfig, autoRefresh: parseInt(e.target.value) || 0 })}
                      placeholder="0 = disabled"
                      min="0"
                    />
                  </div>
                </div>
                <div className="embed-checkbox-group">
                  <label className="embed-checkbox-item">
                    <input
                      type="checkbox"
                      checked={embedConfig.hideTitle}
                      onChange={(e) => setEmbedConfig({ ...embedConfig, hideTitle: e.target.checked })}
                    />
                    <span>Hide dashboard title & header</span>
                  </label>
                  <label className="embed-checkbox-item">
                    <input
                      type="checkbox"
                      checked={embedConfig.hideFilters}
                      onChange={(e) => setEmbedConfig({ ...embedConfig, hideFilters: e.target.checked })}
                    />
                    <span>Hide filter bar</span>
                  </label>
                  <label className="embed-checkbox-item">
                    <input
                      type="checkbox"
                      checked={embedConfig.hideEdit}
                      onChange={(e) => setEmbedConfig({ ...embedConfig, hideEdit: e.target.checked })}
                    />
                    <span>Hide &quot;Edit in Dashboard Engine&quot; button</span>
                  </label>
                </div>
              </div>

              <div className="embed-config-section">
                <label className="embed-config-label">Embed Code</label>
                <div className="embed-code-container">
                  <pre className="embed-code">{`<iframe
  src="${typeof window !== "undefined" ? window.location.origin : ""}/embed/dashboard/${dashboardId}?theme=${embedConfig.theme}${embedConfig.hideTitle ? "&hideTitle=true" : ""}${embedConfig.hideFilters ? "&hideFilters=true" : ""}${embedConfig.hideEdit ? "&hideEdit=true" : ""}${embedConfig.autoRefresh > 0 ? `&autoRefresh=${embedConfig.autoRefresh}` : ""}"
  width="${embedConfig.width}"
  height="${embedConfig.height}"
  frameborder="0"
  allowfullscreen
></iframe>`}</pre>
                  <button
                    className="embed-code-copy btn btn-sm btn-secondary"
                    onClick={() => {
                      const code = `<iframe\n  src="${typeof window !== "undefined" ? window.location.origin : ""}/embed/dashboard/${dashboardId}?theme=${embedConfig.theme}${embedConfig.hideTitle ? "&hideTitle=true" : ""}${embedConfig.hideFilters ? "&hideFilters=true" : ""}${embedConfig.hideEdit ? "&hideEdit=true" : ""}${embedConfig.autoRefresh > 0 ? `&autoRefresh=${embedConfig.autoRefresh}` : ""}"\n  width="${embedConfig.width}"\n  height="${embedConfig.height}"\n  frameborder="0"\n  allowfullscreen\n></iframe>`;
                      navigator.clipboard.writeText(code);
                      setCopiedEmbed(true);
                      setTimeout(() => setCopiedEmbed(false), 2000);
                    }}
                  >
                    {copiedEmbed ? (
                      <>
                        <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-green)" strokeWidth="2" width="12" height="12">
                          <path d="M20 6L9 17l-5-5" />
                        </svg>
                        Copied!
                      </>
                    ) : (
                      <>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="12" height="12">
                          <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                          <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
                        </svg>
                        Copy
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="embed-config-section">
                <label className="embed-config-label">Authentication</label>
                <div style={{ padding: "12px", background: "var(--bg-tertiary)", borderRadius: "var(--radius-md)", fontSize: "13px", color: "var(--text-secondary)" }}>
                  <p style={{ marginBottom: "8px" }}>
                    <strong style={{ color: "var(--text-primary)" }}>Session-based:</strong> Users already logged into Dashboard Engine will see the embedded dashboard with their permissions.
                  </p>
                  <p>
                    <strong style={{ color: "var(--text-primary)" }}>Token-based:</strong> For external apps, generate an API token from <a href="/admin/api-keys" style={{ color: "var(--accent-blue)" }}>Admin → API Keys</a> and append <code style={{ background: "var(--bg-elevated)", padding: "2px 6px", borderRadius: "4px" }}>?token=YOUR_TOKEN</code> to the embed URL.
                  </p>
                </div>
              </div>
            </div>
            <div className="embed-modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowEmbedModal(false)}>Close</button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  const url = `${typeof window !== "undefined" ? window.location.origin : ""}/embed/dashboard/${dashboardId}?theme=${embedConfig.theme}${embedConfig.hideTitle ? "&hideTitle=true" : ""}${embedConfig.hideFilters ? "&hideFilters=true" : ""}${embedConfig.hideEdit ? "&hideEdit=true" : ""}${embedConfig.autoRefresh > 0 ? `&autoRefresh=${embedConfig.autoRefresh}` : ""}`;
                  window.open(url, "_blank");
                }}
              >
                Preview Embed
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmOpen && (
        <div className="modal-overlay" onClick={closeDeleteConfirm}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: "18px", marginBottom: "12px", color: "var(--accent-red)" }}>Delete widget?</h2>
            <p style={{ marginBottom: "16px", color: "var(--text-secondary)" }}>
              Are you sure you want to delete <strong>"{deleteWidgetTitle}"</strong>? This action cannot be undone.
            </p>
            {deleteError && <p style={{ color: "var(--accent-red)", marginBottom: "12px" }}>{deleteError}</p>}
            <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
              <button className="btn btn-secondary" onClick={closeDeleteConfirm} disabled={deleting}>Cancel</button>
              <button className="btn btn-danger" onClick={confirmDelete} disabled={deleting}>{deleting ? "Deleting..." : "Delete"}</button>
            </div>
          </div>
        </div>
      )}

      {/* Editor Drawer */}
         {editorOpen && (
        <div className="drawer">
          <div className="drawer-header">
            <h2 className="drawer-title">Edit Widget</h2>
            <button className="drawer-close" onClick={closeEditor}>✕</button>
            </div>

          <div className="drawer-body">
            <div className="form-group">
              <label className="form-label">Title</label>
              <input type="text" className="form-input" value={editorTitle} onChange={(e) => setEditorTitle(e.target.value)} />
            </div>

            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea className="form-input" rows={3} value={editorDescription} onChange={(e) => setEditorDescription(e.target.value)} />
            </div>

            <div className="form-group">
              <label className="form-label">Chart Type</label>
              <select className="form-select" value={editorChartType} onChange={(e) => setEditorChartType(e.target.value)}>
                {SUPPORTED_CHART_TYPES.map((t) => <option key={t} value={t}>{CHART_TYPE_LABELS[t] || t}</option>)}
              </select>
            </div>

            <button className="btn btn-secondary" style={{ width: "100%", marginBottom: "16px" }} onClick={() => window.location.href = `/?editWidget=${editorWidgetId}&dashboardId=${dashboardId}`}>
              Edit Data Query...
            </button>

            <div className="form-group">
              <label className="form-label">Display Settings</label>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px" }}>
                  <input type="checkbox" checked={editorShowChart} onChange={(e) => setEditorShowChart(e.target.checked)} />
      Show chart
    </label>
                <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px" }}>
                  <input type="checkbox" checked={editorShowTable} onChange={(e) => setEditorShowTable(e.target.checked)} />
      Show table
    </label>
  </div>
            </div>

            <div className="form-group">
              <label className="form-label">Color Palette</label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", padding: "12px", background: "var(--bg-tertiary)", borderRadius: "var(--radius-md)", marginBottom: "8px" }}>
    {editorColors.map((color, idx) => (
      <div
        key={idx}
                    onClick={() => setEditorColors(editorColors.filter((_, i) => i !== idx))}
                    style={{ width: "28px", height: "28px", borderRadius: "4px", backgroundColor: color, cursor: "pointer", border: "2px solid rgba(255,255,255,0.2)", position: "relative" }}
                    title="Click to remove"
                  >
                    <span style={{ position: "absolute", top: "-6px", right: "-6px", width: "14px", height: "14px", borderRadius: "50%", backgroundColor: "var(--accent-red)", color: "white", fontSize: "10px", display: "flex", alignItems: "center", justifyContent: "center" }}>×</span>
      </div>
    ))}
                {editorColors.length === 0 && <span style={{ fontSize: "12px", color: "var(--text-tertiary)" }}>No colors</span>}
  </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                {availableColors.map((c) => (
                  <div
                    key={c.value}
                    onClick={() => !editorColors.includes(c.value) && setEditorColors([...editorColors, c.value])}
                    style={{ width: "24px", height: "24px", borderRadius: "4px", backgroundColor: c.value, cursor: editorColors.includes(c.value) ? "default" : "pointer", opacity: editorColors.includes(c.value) ? 0.3 : 1, border: "1px solid rgba(255,255,255,0.1)" }}
                    title={editorColors.includes(c.value) ? `${c.label} (added)` : `Add ${c.label}`}
                  />
                ))}
  </div>
</div>

            <div className="form-group">
              <label className="form-label">Number Format</label>
              <select className="form-select" value={editorFormat} onChange={(e) => setEditorFormat(e.target.value)}>
    <option value="number">Number</option>
    <option value="percent">Percent</option>
    <option value="currency">Currency</option>
  </select>
              </div>

            {globalFilters.length > 0 && (
              <div className="form-group">
                <label className="form-label">Filter Mappings</label>
              {globalFilters.map((f) => {
                  const mapping = editorFilterMappings.find((m) => m.filterColumn === f.column) || {};
                return (
                    <div key={f.id} style={{ marginBottom: "8px" }}>
                      <div style={{ fontSize: "12px", color: "var(--text-tertiary)", marginBottom: "4px" }}>
                        Filter <code style={{ background: "var(--bg-elevated)", padding: "2px 6px", borderRadius: "4px" }}>{f.column}</code> → widget field:
                    </div>
                    <input
                      type="text"
                        className="form-input"
                        value={mapping.widgetColumn || f.column || ""}
                      onChange={(e) => {
                        const newVal = e.target.value;
                        setEditorFilterMappings((prev) => {
                            const idx = prev.findIndex((m) => m.filterColumn === f.column);
                            if (idx === -1) return [...prev, { filterColumn: f.column, widgetColumn: newVal }];
                          const next = [...prev];
                            next[idx] = { ...next[idx], widgetColumn: newVal };
                          return next;
                        });
                      }}
                      placeholder={`Widget column (default: ${f.column})`}
                    />
                  </div>
                );
              })}
            </div>
            )}

            {editorError && <p style={{ color: "var(--accent-red)", marginTop: "12px" }}>{editorError}</p>}
            </div>

          <div className="drawer-footer">
            <button className="btn btn-secondary" onClick={closeEditor} disabled={editorSaving}>Cancel</button>
            <button className="btn btn-success" onClick={saveEditor} disabled={editorSaving}>{editorSaving ? "Saving..." : "Save Changes"}</button>
          </div>
      </div>
      )}
    </Layout>
  );
}
