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
import { showToast } from "../../../components/Toast";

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
      params.then((p) => setDashboardId(p.id)); // UUID is a string, not a number
    } else if (params && params.id) {
      setDashboardId(params.id); // UUID is a string, not a number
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
  // Chart color settings
  const [editorChartBackground, setEditorChartBackground] = useState("transparent");
  const [editorTextColor, setEditorTextColor] = useState("#e5e7eb");
  const [editorAxisLineColor, setEditorAxisLineColor] = useState("#4b5563");
  const [editorGridLineColor, setEditorGridLineColor] = useState("#1f2937");
  const [editorLegendTextColor, setEditorLegendTextColor] = useState("#e5e7eb");
  const [editorFilterMappings, setEditorFilterMappings] = useState([]);
  // Table-specific color settings (defaults match original gray/white theme)
  const [editorTableHeaderBg, setEditorTableHeaderBg] = useState("#f3f4f6"); // Light gray header
  const [editorTableHeaderText, setEditorTableHeaderText] = useState("#1f2937"); // Dark text
  const [editorTableRowBg, setEditorTableRowBg] = useState("transparent");
  const [editorTableRowText, setEditorTableRowText] = useState("#374151"); // Dark gray text
  const [editorTableBorder, setEditorTableBorder] = useState("#e5e7eb"); // Light gray border
  const [editorTableStriped, setEditorTableStriped] = useState(true); // Striped by default
  
  // Widget metadata visibility settings
  const [editorShowTitle, setEditorShowTitle] = useState(true);
  const [editorShowDescription, setEditorShowDescription] = useState(true);
  const [editorShowChartType, setEditorShowChartType] = useState(true);
  const [editorShowDataSource, setEditorShowDataSource] = useState(true);
  
  // Store original values for cancel functionality
  const [originalEditorValues, setOriginalEditorValues] = useState(null);
  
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

  async function loadWidgets() {
    setLoadingWidgets(true);
    setWidgetsError(null);
    try {
      const res = await fetch(`http://127.0.0.1:8000/api/dashboards/${dashboardId}/widgets`, {
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("access_token") || ""}`,
        },
        credentials: "include",
      });
      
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
      // Also ensure visual_json and data_source_id are properly extracted
      const enhancedWidgets = widgetList.map((w) => {
        // If visual_json is null but query_config.visual_json exists, use it
        if (!w.visual_json && w.query_config && w.query_config.visual_json) {
          w.visual_json = w.query_config.visual_json;
        }
        // If data_source_id is null, try to get it from query_config or visual_json
        if (!w.data_source_id) {
          if (w.query_config && w.query_config.data_source_id) {
            w.data_source_id = w.query_config.data_source_id;
          } else if (w.visual_json && w.visual_json.data_source_id) {
            w.data_source_id = w.visual_json.data_source_id;
          }
        }
        
        return {
          ...w,
          // Ensure config_json is preserved (it comes from chart_config in WidgetV2)
          config_json: w.config_json || w.chart_config || {},
          effectivePermissions: w.effectivePermissions || {
            canView: true,
            canEdit: true,
          },
        };
      });
      
      // Note: If widgets are still missing data_source_id, the backend should have provided it
      // through the fallback mechanism in WidgetV2.to_dict(). If not, we'll need to load
      // data sources separately or the widgets will show an error (which is expected behavior).
      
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


  async function fetchWidgetData(widget) {
    const id = widget.id;
    const baseVisual = widget.visual_json;
    let dataSourceId = widget.data_source_id;

    // If data_source_id is missing, try to get it from query_config or visual_json
    if (!dataSourceId) {
      if (widget.query_config && widget.query_config.data_source_id) {
        dataSourceId = widget.query_config.data_source_id;
      } else if (baseVisual && baseVisual.data_source_id) {
        dataSourceId = baseVisual.data_source_id;
      }
    }

    if (!baseVisual || !dataSourceId) {
      setWidgetResults((prev) => ({
        ...prev,
        [id]: { loading: false, error: `Widget has no visual_json or data_source_id. visual_json: ${!!baseVisual}, data_source_id: ${!!dataSourceId}`, result: null },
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
          headers: { 
            "Content-Type": "application/json",
            "Authorization": `Bearer ${localStorage.getItem("access_token") || ""}`,
          },
          credentials: "include",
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
        } else {
          // If no recognized format, log for debugging
          console.warn("Unexpected SQL response format:", data);
          throw new Error("Unexpected response format from SQL endpoint");
        }
        
        if (!result || !result.columns || !result.rows) {
          throw new Error("Invalid result format: missing columns or rows");
        }
        
        setWidgetResults((prev) => ({ ...prev, [id]: { loading: false, error: null, result } }));
        return;
      }
      
      // Visual query mode
      const visual = JSON.parse(JSON.stringify(baseVisual));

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

  // ----- Share dashboard functions -----
  async function loadShareLinks() {
    if (!dashboardId) return;
    setLoadingShares(true);
    try {
      const resp = await fetch(`http://127.0.0.1:8000/api/dashboards/${dashboardId}/shares`, {
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("access_token") || ""}`,
        },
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
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${localStorage.getItem("access_token") || ""}`,
        },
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
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("access_token") || ""}`,
        },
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
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${localStorage.getItem("access_token") || ""}`,
        },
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
        const res = await fetch(`http://127.0.0.1:8000/api/dashboards/${dashboardId}`, {
          headers: {
            "Authorization": `Bearer ${localStorage.getItem("access_token") || ""}`,
          },
          credentials: "include",
        });
        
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
    
    // Save positions for all widgets that changed
    const updatePromises = lgLayout.map(async (item) => {
      const widgetIdStr = String(item.i); // Keep as string to support UUIDs
      const widget = widgets.find((w) => String(w.id) === widgetIdStr);
      if (!widget) return;
      
      // Check if position/size actually changed
      // Check both legacy fields (pos_x, pos_y, width, height) and new position object
      const currentPosX = widget.pos_x !== undefined ? widget.pos_x : (widget.position?.x ?? 0);
      const currentPosY = widget.pos_y !== undefined ? widget.pos_y : (widget.position?.y ?? 0);
      const currentWidth = widget.width !== undefined ? widget.width : (widget.position?.w ?? 4);
      const currentHeight = widget.height !== undefined ? widget.height : (widget.position?.h ?? 3);
      
      // Compare with new position
      if (currentPosX === item.x && currentPosY === item.y && 
          currentWidth === item.w && currentHeight === item.h) {
        return; // No change, skip update
      }
      
      try {
        const resp = await fetch(`http://127.0.0.1:8000/api/widgets/${widgetIdStr}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${localStorage.getItem("access_token") || ""}`,
          },
          credentials: "include",
          body: JSON.stringify({ 
            pos_x: item.x, 
            pos_y: item.y, 
            width: item.w, 
            height: item.h 
          }),
        });
        
        if (!resp.ok) {
          const errorText = await resp.text();
          console.error(`Failed to update widget layout for ${widgetIdStr}:`, errorText);
          return;
        }
        
        // Update local state to reflect saved position
        // Update both legacy fields and position object for consistency
        setWidgets((prev) => prev.map((w) => {
          if (String(w.id) === widgetIdStr) {
            return {
              ...w,
              pos_x: item.x,
              pos_y: item.y,
              width: item.w,
              height: item.h,
              position: {
                ...(w.position || {}),
                x: item.x,
                y: item.y,
                w: item.w,
                h: item.h,
              },
            };
          }
          return w;
        }));
      } catch (err) {
        console.error(`Failed to update widget layout for ${widgetIdStr}:`, err);
      }
    });
    
    // Wait for all updates to complete (but don't block UI)
    Promise.all(updatePromises).catch((err) => {
      console.error("Error updating widget layouts:", err);
    });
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
    // Initialize table colors (defaults match original gray/white theme)
    const tableHeaderBg = cfg.tableHeaderBg ?? "#f3f4f6";
    const tableHeaderText = cfg.tableHeaderText ?? "#1f2937";
    const tableRowBg = cfg.tableRowBg ?? "transparent";
    const tableRowText = cfg.tableRowText ?? "#374151";
    const tableBorder = cfg.tableBorder ?? "#e5e7eb";
    const tableStriped = cfg.tableStriped ?? true;
    
    setEditorTableHeaderBg(tableHeaderBg);
    setEditorTableHeaderText(tableHeaderText);
    setEditorTableRowBg(tableRowBg);
    setEditorTableRowText(tableRowText);
    setEditorTableBorder(tableBorder);
    setEditorTableStriped(tableStriped);
    
    // Initialize visibility settings
    setEditorShowTitle(cfg.showTitle ?? true);
    setEditorShowDescription(cfg.showDescription ?? true);
    setEditorShowChartType(cfg.showChartType ?? true);
    setEditorShowDataSource(cfg.showDataSource ?? true);
    
    // Initialize chart color settings
    setEditorChartBackground(cfg.chartBackground ?? "transparent");
    setEditorTextColor(cfg.textColor ?? cfg.fontColor ?? "#e5e7eb");
    setEditorAxisLineColor(cfg.axisLineColor ?? "#4b5563");
    setEditorGridLineColor(cfg.gridLineColor ?? "#1f2937");
    setEditorLegendTextColor(cfg.legendTextColor ?? "#e5e7eb");
    
    // Store ALL original values for cancel functionality
    setOriginalEditorValues({
      title: widget.title || "",
      description: widget.description || "",
      chartType: widget.chart_type || "bar",
      showChart: cfg.showChart ?? true,
      showTable: cfg.showTable ?? true,
      color: cfg.color ?? "#3b82f6",
      colors: cfg.colors ?? ["#3b82f6", "#22c55e", "#f97316", "#a855f7", "#eab308", "#64748b"],
      format: cfg.format ?? "number",
      filterMappings: cfg.filterMappings ?? [],
      tableHeaderBg,
      tableHeaderText,
      tableRowBg,
      tableRowText,
      tableBorder,
      tableStriped,
      showTitle: cfg.showTitle ?? true,
      showDescription: cfg.showDescription ?? true,
      showChartType: cfg.showChartType ?? true,
      showDataSource: cfg.showDataSource ?? true,
      chartBackground: cfg.chartBackground ?? "transparent",
      textColor: cfg.textColor ?? cfg.fontColor ?? "#e5e7eb",
      axisLineColor: cfg.axisLineColor ?? "#4b5563",
      gridLineColor: cfg.gridLineColor ?? "#1f2937",
      legendTextColor: cfg.legendTextColor ?? "#e5e7eb",
    });
    
    setEditorOpen(true);
  }

  function closeEditor() {
    // Revert ALL values to original on cancel
    if (originalEditorValues) {
      setEditorTitle(originalEditorValues.title);
      setEditorDescription(originalEditorValues.description);
      setEditorChartType(originalEditorValues.chartType);
      setEditorShowChart(originalEditorValues.showChart);
      setEditorShowTable(originalEditorValues.showTable);
      setEditorColor(originalEditorValues.color);
      setEditorColors(originalEditorValues.colors);
      setEditorFormat(originalEditorValues.format);
      setEditorFilterMappings(originalEditorValues.filterMappings);
      setEditorTableHeaderBg(originalEditorValues.tableHeaderBg);
      setEditorTableHeaderText(originalEditorValues.tableHeaderText);
      setEditorTableRowBg(originalEditorValues.tableRowBg);
      setEditorTableRowText(originalEditorValues.tableRowText);
      setEditorTableBorder(originalEditorValues.tableBorder);
      setEditorTableStriped(originalEditorValues.tableStriped);
      setEditorShowTitle(originalEditorValues.showTitle);
      setEditorShowDescription(originalEditorValues.showDescription);
      setEditorShowChartType(originalEditorValues.showChartType);
      setEditorShowDataSource(originalEditorValues.showDataSource);
      setEditorChartBackground(originalEditorValues.chartBackground);
      setEditorTextColor(originalEditorValues.textColor);
      setEditorAxisLineColor(originalEditorValues.axisLineColor);
      setEditorGridLineColor(originalEditorValues.gridLineColor);
      setEditorLegendTextColor(originalEditorValues.legendTextColor);
      setOriginalEditorValues(null);
    }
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
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${localStorage.getItem("access_token") || ""}`,
          },
          credentials: "include",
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
              // Visibility settings
              showTitle: editorShowTitle,
              showDescription: editorShowDescription,
              showChartType: editorShowChartType,
              showDataSource: editorShowDataSource,
              // Chart color settings
              chartBackground: editorChartBackground,
              textColor: editorTextColor,
              fontColor: editorTextColor, // Alias for compatibility
              axisLineColor: editorAxisLineColor,
              gridLineColor: editorGridLineColor,
              legendTextColor: editorLegendTextColor,
              // Table-specific colors
              tableHeaderBg: editorTableHeaderBg,
              tableHeaderText: editorTableHeaderText,
              tableRowBg: editorTableRowBg,
              tableRowText: editorTableRowText,
              tableBorder: editorTableBorder,
              tableStriped: editorTableStriped,
            },
          }),
      });
      if (!resp.ok) throw new Error(`Save error (${resp.status}): ${await resp.text()}`);
      const updated = await resp.json();
      // Update widget in state - use the config_json from backend response
      setWidgets((prev) => prev.map((w) => {
        if (String(w.id) === String(editorWidgetId)) {
          // Merge the updated widget, ensuring config_json is properly set
          const mergedConfig = {
            ...(w.config_json || {}),
            ...(updated.config_json || {}),
            // Ensure table colors are included from what we just saved
            tableHeaderBg: editorTableHeaderBg,
            tableHeaderText: editorTableHeaderText,
            tableRowBg: editorTableRowBg,
            tableRowText: editorTableRowText,
            tableBorder: editorTableBorder,
            tableStriped: editorTableStriped,
          };
          return {
            ...w,
            ...updated,
            config_json: mergedConfig
          };
        }
        return w;
      }));
      // Clear original values after successful save
      setOriginalEditorValues(null);
      closeEditor();
      // Show success toast
      showToast("Widget updated successfully", "success");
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
      const widgetIdStr = String(deleteWidgetId);
      
      // Check if backend is reachable first
      let resp;
      try {
        resp = await fetch(`http://127.0.0.1:8000/api/widgets/${widgetIdStr}`, {
          method: "DELETE",
          headers: {
            "Authorization": `Bearer ${localStorage.getItem("access_token") || ""}`,
            "Content-Type": "application/json",
          },
          credentials: "include",
        });
      } catch (fetchError) {
        // Network error - backend might be down
        if (fetchError.name === "TypeError" || fetchError.message.includes("Failed to fetch")) {
          throw new Error("Unable to connect to server. Please check if the backend is running.");
        }
        throw fetchError;
      }
      
      if (!resp.ok) {
        const errorText = await resp.text();
        let errorMessage = `Delete failed (${resp.status})`;
        try {
          const errorJson = JSON.parse(errorText);
          errorMessage = errorJson.error || errorJson.message || errorMessage;
        } catch {
          errorMessage = errorText || errorMessage;
        }
        throw new Error(errorMessage);
      }
      
      // Parse response (might be empty or JSON)
      let result;
      const contentType = resp.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        result = await resp.json();
      }
      
      // Store widget title before closing modal (it gets cleared in closeDeleteConfirm)
      const deletedWidgetTitle = deleteWidgetTitle;
      
      // Remove widget from state
      setWidgets((prev) => prev.filter((w) => String(w.id) !== widgetIdStr));
      setWidgetResults((prev) => { 
        const u = { ...prev }; 
        delete u[deleteWidgetId]; 
        return u; 
      });
      
      // Update layout to remove deleted widget
      setLayouts((prev) => {
        const updated = { ...prev };
        Object.keys(updated).forEach((breakpoint) => {
          updated[breakpoint] = (updated[breakpoint] || []).filter(
            (item) => String(item.i) !== widgetIdStr
          );
        });
        return updated;
      });
      
      closeDeleteConfirm();
      // Show success toast
      showToast(`Widget "${deletedWidgetTitle}" deleted successfully`, "success");
    } catch (err) {
      console.error("Delete widget error:", err);
      // Provide more helpful error messages
      if (err.message.includes("Unable to connect") || err.message.includes("Failed to fetch") || err.message.includes("NetworkError")) {
        setDeleteError("Unable to connect to server. Please check if the backend is running.");
      } else if (err.message.includes("CORS")) {
        setDeleteError("CORS error. Please check server configuration.");
      } else {
        setDeleteError(err.message || "Failed to delete widget. Please try again.");
      }
    } finally {
      setDeleting(false);
    }
  }

  function renderWidgetCard(widget) {
    const state = widgetResults[widget.id] || { loading: false, error: null, result: null };
    const isEditing = editorOpen && String(editorWidgetId) === String(widget.id);
    // Use editor chart type when editing, otherwise use widget's chart type
    const chartType = isEditing ? editorChartType : (widget.chart_type || "bar");
    const cfg = widget.config_json || {};
    // Use editor values for live preview when editing this widget
    const chartConfig = isEditing ? {
      ...cfg,
      color: editorColor,
      colors: editorColors,
      chartBackground: editorChartBackground,
      textColor: editorTextColor,
      fontColor: editorTextColor, // Alias for compatibility
      axisLineColor: editorAxisLineColor,
      gridLineColor: editorGridLineColor,
      legendTextColor: editorLegendTextColor,
    } : cfg;
    const chartOpt = buildChartOption(state.result, chartType, chartConfig);
    const kpiData = chartType === "kpi" ? extractKpi(state.result) : null;
    
    // Use editor values for live preview when editing this widget
    const previewCfg = isEditing ? {
      ...cfg,
      tableHeaderBg: editorTableHeaderBg,
      tableHeaderText: editorTableHeaderText,
      tableRowBg: editorTableRowBg,
      tableRowText: editorTableRowText,
      tableBorder: editorTableBorder,
      tableStriped: editorTableStriped,
    } : cfg;
    
    // Use editor colors for live preview when editing, otherwise use config colors
    const palette = isEditing 
      ? (editorColors && editorColors.length > 0 ? editorColors : ["#3b82f6", "#22c55e", "#f97316", "#a855f7", "#eab308", "#64748b"])
      : (cfg.colors && cfg.colors.length > 0 ? cfg.colors : ["#3b82f6", "#22c55e", "#f97316", "#a855f7", "#eab308", "#64748b"]);
    
    // Check widget permissions
    const widgetPerms = widget.effectivePermissions || {};
    const canEditWidget = widgetPerms.canEdit !== false && dashboardPermissions.canEdit !== false;

    // Get visibility settings (use editor state if editing, otherwise from config)
    const showTitle = isEditing ? editorShowTitle : (cfg.showTitle ?? true);
    const showDescription = isEditing ? editorShowDescription : (cfg.showDescription ?? true);
    const showChartType = isEditing ? editorShowChartType : (cfg.showChartType ?? true);
    const showDataSource = isEditing ? editorShowDataSource : (cfg.showDataSource ?? true);
    const showChart = isEditing ? editorShowChart : (cfg.showChart !== false);
    const showTable = isEditing ? editorShowTable : (cfg.showTable !== false);
    
    // Use editor values for title, description, and chart type when editing
    const displayTitle = isEditing ? editorTitle : widget.title;
    const displayDescription = isEditing ? editorDescription : widget.description;
    const displayChartType = isEditing ? editorChartType : chartType;
    
    // Format data source ID to show only first 8 characters
    const formatDataSourceId = (id) => {
      if (!id) return "";
      const str = String(id);
      return str.length > 8 ? str.substring(0, 8) + "..." : str;
    };

    return (
      <div key={widget.id} className="widget-card">
        <div className="widget-header">
          <div>
            {showTitle && <span className="widget-title">{displayTitle}</span>}
            {showDescription && displayDescription && (
              <p style={{ fontSize: "11px", color: "var(--text-tertiary)", margin: "2px 0 0 0" }}>{displayDescription}</p>
            )}
          </div>
          <div className="widget-meta">
            {showChartType && <span className="widget-tag">{displayChartType}</span>}
            {showDataSource && widget.data_source_id && (
              <span className="widget-tag" title={widget.data_source_id}>DS {formatDataSourceId(widget.data_source_id)}</span>
            )}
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

            {chartType === "table" && state.result.columns && state.result.rows && (
              <div style={{ width: "100%", overflow: "auto", maxHeight: "400px" }}>
                <table style={{ 
                  width: "100%", 
                  borderCollapse: "collapse", 
                  fontSize: "12px",
                  border: `1px solid ${previewCfg.tableBorder || "#e5e7eb"}`
                }}>
                  <thead>
                    <tr style={{ borderBottom: `1px solid ${previewCfg.tableBorder || "#e5e7eb"}` }}>
                      {state.result.columns.map((col, idx) => (
                        <th key={idx} style={{ 
                          padding: "8px", 
                          textAlign: "left", 
                          fontWeight: "600", 
                          color: previewCfg.tableHeaderText || "#1f2937", 
                          background: previewCfg.tableHeaderBg || "#f3f4f6",
                          borderRight: idx < state.result.columns.length - 1 ? `1px solid ${previewCfg.tableBorder || "#e5e7eb"}` : "none"
                        }}>
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {state.result.rows.map((row, rowIdx) => {
                      const isStriped = (previewCfg.tableStriped !== false) && rowIdx % 2 === 1; // Default to true
                      const rowBg = isStriped 
                        ? (previewCfg.tableRowBg === "transparent" ? "#f9fafb" : previewCfg.tableRowBg) // Light gray for striped
                        : (previewCfg.tableRowBg === "transparent" ? "transparent" : previewCfg.tableRowBg);
                      return (
                        <tr key={rowIdx} style={{ 
                          borderBottom: `1px solid ${previewCfg.tableBorder || "#e5e7eb"}`,
                          background: rowBg
                        }}>
                          {row.map((cell, cellIdx) => (
                            <td key={cellIdx} style={{ 
                              padding: "8px", 
                              color: previewCfg.tableRowText || "#374151",
                              borderRight: cellIdx < row.length - 1 ? `1px solid ${previewCfg.tableBorder || "#e5e7eb"}` : "none"
                            }}>
                              {String(cell ?? "")}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {showChart && chartOpt && chartType !== "table" && chartType !== "kpi" && (
                <div style={{ width: "100%", height: "100%", minHeight: "200px" }}>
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
          
          {!state.loading && !state.error && !state.result && (
            <div style={{ 
              display: "flex", 
              flexDirection: "column", 
              alignItems: "center", 
              justifyContent: "center", 
              padding: "40px 20px",
              color: "var(--text-tertiary)",
              textAlign: "center"
            }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="48" height="48" style={{ marginBottom: "12px", opacity: 0.5 }}>
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <line x1="3" y1="9" x2="21" y2="9" />
                <line x1="3" y1="15" x2="21" y2="15" />
                <line x1="9" y1="3" x2="9" y2="21" />
                <line x1="15" y1="3" x2="15" y2="21" />
              </svg>
              <p style={{ fontSize: "13px", margin: 0 }}>No data available</p>
              <p style={{ fontSize: "11px", margin: "4px 0 0 0", opacity: 0.7 }}>Click refresh or check widget configuration</p>
            </div>
          )}
        </div>

        {showTable && state.result?.columns && state.result?.rows && (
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
                  onClick={() => {
                    if (dashboardId) {
                      router.push(`/admin/dashboards/${dashboardId}/permissions`);
                    }
                  }}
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

          <div className="drawer-body" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            {/* Basic Information Section */}
            <div style={{ borderBottom: "1px solid var(--border-subtle)", paddingBottom: "16px" }}>
              <h3 style={{ fontSize: "14px", fontWeight: "600", marginBottom: "12px", color: "var(--text-primary)" }}>Basic Information</h3>
              <div className="form-group">
                <label className="form-label">Title</label>
                <input type="text" className="form-input" value={editorTitle} onChange={(e) => setEditorTitle(e.target.value)} placeholder="Widget title" />
              </div>

              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea className="form-input" rows={2} value={editorDescription} onChange={(e) => setEditorDescription(e.target.value)} placeholder="Optional description" />
              </div>

              <div className="form-group">
                <label className="form-label">Chart Type</label>
                <select className="form-select" value={editorChartType} onChange={(e) => setEditorChartType(e.target.value)}>
                  {SUPPORTED_CHART_TYPES.map((t) => <option key={t} value={t}>{CHART_TYPE_LABELS[t] || t}</option>)}
                </select>
                <p style={{ fontSize: "11px", color: "var(--text-tertiary)", marginTop: "4px" }}>
                  Changing chart type may require adjusting your data query
                </p>
              </div>
            </div>

            {/* Visualization Settings - Only for chart types */}
            {(editorChartType !== "table" && editorChartType !== "kpi") && (
              <div style={{ borderBottom: "1px solid var(--border-subtle)", paddingBottom: "16px" }}>
                <h3 style={{ fontSize: "14px", fontWeight: "600", marginBottom: "12px", color: "var(--text-primary)" }}>Visualization</h3>
                
                <div className="form-group">
                  <label className="form-label">Display Options</label>
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer", padding: "8px", borderRadius: "var(--radius-sm)", background: editorShowChart ? "var(--bg-tertiary)" : "transparent" }}>
                      <input type="checkbox" checked={editorShowChart} onChange={(e) => setEditorShowChart(e.target.checked)} />
                      <span>Show chart visualization</span>
                    </label>
                    <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer", padding: "8px", borderRadius: "var(--radius-sm)", background: editorShowTable ? "var(--bg-tertiary)" : "transparent" }}>
                      <input type="checkbox" checked={editorShowTable} onChange={(e) => setEditorShowTable(e.target.checked)} />
                      <span>Show data table below chart</span>
                    </label>
                  </div>
                </div>

                {/* Color Palette - Only for charts that use colors */}
                {!["table", "kpi", "gauge"].includes(editorChartType) && (
                  <div className="form-group">
                    <label className="form-label">Color Palette</label>
                    <p style={{ fontSize: "11px", color: "var(--text-tertiary)", marginBottom: "8px" }}>
                      Click colors to remove, or select from palette below to add
                    </p>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", padding: "12px", background: "var(--bg-tertiary)", borderRadius: "var(--radius-md)", marginBottom: "8px", minHeight: "40px" }}>
                      {editorColors.map((color, idx) => (
                        <div
                          key={idx}
                          onClick={() => setEditorColors(editorColors.filter((_, i) => i !== idx))}
                          style={{ width: "32px", height: "32px", borderRadius: "4px", backgroundColor: color, cursor: "pointer", border: "2px solid rgba(255,255,255,0.2)", position: "relative", transition: "transform 0.2s" }}
                          title="Click to remove"
                          onMouseEnter={(e) => e.currentTarget.style.transform = "scale(1.1)"}
                          onMouseLeave={(e) => e.currentTarget.style.transform = "scale(1)"}
                        >
                          <span style={{ position: "absolute", top: "-6px", right: "-6px", width: "16px", height: "16px", borderRadius: "50%", backgroundColor: "var(--accent-red)", color: "white", fontSize: "11px", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "bold" }}>×</span>
                        </div>
                      ))}
                      {editorColors.length === 0 && <span style={{ fontSize: "12px", color: "var(--text-tertiary)", alignSelf: "center" }}>No colors selected</span>}
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                      {availableColors.map((c) => (
                        <div
                          key={c.value}
                          onClick={() => !editorColors.includes(c.value) && setEditorColors([...editorColors, c.value])}
                          style={{ width: "28px", height: "28px", borderRadius: "4px", backgroundColor: c.value, cursor: editorColors.includes(c.value) ? "not-allowed" : "pointer", opacity: editorColors.includes(c.value) ? 0.3 : 1, border: "2px solid rgba(255,255,255,0.1)", transition: "transform 0.2s" }}
                          title={editorColors.includes(c.value) ? `${c.label} (already added)` : `Add ${c.label}`}
                          onMouseEnter={(e) => !editorColors.includes(c.value) && (e.currentTarget.style.transform = "scale(1.1)")}
                          onMouseLeave={(e) => e.currentTarget.style.transform = "scale(1)"}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Chart Color Settings - For all chart types */}
                <div className="form-group" style={{ marginTop: "16px" }}>
                  <label className="form-label">Chart Colors</label>
                  <p style={{ fontSize: "11px", color: "var(--text-tertiary)", marginBottom: "12px" }}>
                    Customize colors for different parts of the chart
                  </p>
                  
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "12px" }}>
                    <div className="form-group">
                      <label className="form-label" style={{ fontSize: "12px" }}>Chart Background</label>
                      <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                        <input 
                          type="color" 
                          value={editorChartBackground === "transparent" ? "#000000" : editorChartBackground} 
                          onChange={(e) => setEditorChartBackground(e.target.value)}
                          onClick={() => editorChartBackground === "transparent" && setEditorChartBackground("#ffffff")}
                          style={{ width: "50px", height: "36px", borderRadius: "4px", border: "1px solid var(--border-default)", cursor: "pointer" }}
                        />
                        <input 
                          type="text" 
                          value={editorChartBackground} 
                          onChange={(e) => setEditorChartBackground(e.target.value)}
                          placeholder="transparent or #hex"
                          style={{ flex: 1, padding: "8px", borderRadius: "4px", border: "1px solid var(--border-default)", background: "var(--bg-primary)", color: "var(--text-primary)", fontSize: "12px" }}
                        />
                        {editorChartBackground !== "transparent" && (
                          <button 
                            onClick={() => setEditorChartBackground("transparent")}
                            style={{ padding: "8px 12px", fontSize: "11px", borderRadius: "4px", border: "1px solid var(--border-default)", background: "var(--bg-secondary)", color: "var(--text-primary)", cursor: "pointer" }}
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label" style={{ fontSize: "12px" }}>Text Color</label>
                      <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                        <input 
                          type="color" 
                          value={editorTextColor} 
                          onChange={(e) => setEditorTextColor(e.target.value)}
                          style={{ width: "50px", height: "36px", borderRadius: "4px", border: "1px solid var(--border-default)", cursor: "pointer" }}
                        />
                        <input 
                          type="text" 
                          value={editorTextColor} 
                          onChange={(e) => setEditorTextColor(e.target.value)}
                          placeholder="#hex"
                          style={{ flex: 1, padding: "8px", borderRadius: "4px", border: "1px solid var(--border-default)", background: "var(--bg-primary)", color: "var(--text-primary)", fontSize: "12px" }}
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label" style={{ fontSize: "12px" }}>Axis Line Color</label>
                      <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                        <input 
                          type="color" 
                          value={editorAxisLineColor} 
                          onChange={(e) => setEditorAxisLineColor(e.target.value)}
                          style={{ width: "50px", height: "36px", borderRadius: "4px", border: "1px solid var(--border-default)", cursor: "pointer" }}
                        />
                        <input 
                          type="text" 
                          value={editorAxisLineColor} 
                          onChange={(e) => setEditorAxisLineColor(e.target.value)}
                          placeholder="#hex"
                          style={{ flex: 1, padding: "8px", borderRadius: "4px", border: "1px solid var(--border-default)", background: "var(--bg-primary)", color: "var(--text-primary)", fontSize: "12px" }}
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label" style={{ fontSize: "12px" }}>Grid Line Color</label>
                      <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                        <input 
                          type="color" 
                          value={editorGridLineColor} 
                          onChange={(e) => setEditorGridLineColor(e.target.value)}
                          style={{ width: "50px", height: "36px", borderRadius: "4px", border: "1px solid var(--border-default)", cursor: "pointer" }}
                        />
                        <input 
                          type="text" 
                          value={editorGridLineColor} 
                          onChange={(e) => setEditorGridLineColor(e.target.value)}
                          placeholder="#hex"
                          style={{ flex: 1, padding: "8px", borderRadius: "4px", border: "1px solid var(--border-default)", background: "var(--bg-primary)", color: "var(--text-primary)", fontSize: "12px" }}
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label" style={{ fontSize: "12px" }}>Legend Text Color</label>
                      <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                        <input 
                          type="color" 
                          value={editorLegendTextColor} 
                          onChange={(e) => setEditorLegendTextColor(e.target.value)}
                          style={{ width: "50px", height: "36px", borderRadius: "4px", border: "1px solid var(--border-default)", cursor: "pointer" }}
                        />
                        <input 
                          type="text" 
                          value={editorLegendTextColor} 
                          onChange={(e) => setEditorLegendTextColor(e.target.value)}
                          placeholder="#hex"
                          style={{ flex: 1, padding: "8px", borderRadius: "4px", border: "1px solid var(--border-default)", background: "var(--bg-primary)", color: "var(--text-primary)", fontSize: "12px" }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* KPI/Gauge Specific Settings */}
            {(editorChartType === "kpi" || editorChartType === "gauge") && (
              <div style={{ borderBottom: "1px solid var(--border-subtle)", paddingBottom: "16px" }}>
                <h3 style={{ fontSize: "14px", fontWeight: "600", marginBottom: "12px", color: "var(--text-primary)" }}>Display Settings</h3>
                
                <div className="form-group">
                  <label className="form-label">Number Format</label>
                  <select className="form-select" value={editorFormat} onChange={(e) => setEditorFormat(e.target.value)}>
                    <option value="number">Number (e.g., 1,234)</option>
                    <option value="percent">Percentage (e.g., 12.5%)</option>
                    <option value="currency">Currency (e.g., $1,234)</option>
                  </select>
                </div>

                {editorChartType === "kpi" && (
                  <div className="form-group">
                    <label className="form-label">Primary Color</label>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                      {availableColors.map((c) => (
                        <div
                          key={c.value}
                          onClick={() => setEditorColors([c.value])}
                          style={{ width: "32px", height: "32px", borderRadius: "4px", backgroundColor: c.value, cursor: "pointer", border: editorColors[0] === c.value ? "3px solid var(--accent-primary)" : "2px solid rgba(255,255,255,0.1)", transition: "transform 0.2s" }}
                          title={c.label}
                          onMouseEnter={(e) => e.currentTarget.style.transform = "scale(1.1)"}
                          onMouseLeave={(e) => e.currentTarget.style.transform = "scale(1)"}
                        />
                      ))}
                    </div>
                  </div>
                )}

                <div className="form-group">
                  <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer" }}>
                    <input type="checkbox" checked={editorShowTable} onChange={(e) => setEditorShowTable(e.target.checked)} />
                    <span>Show data table</span>
                  </label>
                </div>
              </div>
            )}

            {/* Table Specific Settings */}
            {editorChartType === "table" && (
              <div style={{ borderBottom: "1px solid var(--border-subtle)", paddingBottom: "16px" }}>
                <h3 style={{ fontSize: "14px", fontWeight: "600", marginBottom: "12px", color: "var(--text-primary)" }}>Table Settings</h3>
                
                <div className="form-group">
                  <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer" }}>
                    <input type="checkbox" checked={editorShowTable} onChange={(e) => setEditorShowTable(e.target.checked)} />
                    <span>Show full data table</span>
                  </label>
                  <p style={{ fontSize: "11px", color: "var(--text-tertiary)", marginTop: "4px" }}>
                    Table widgets always display data in tabular format
                  </p>
                </div>

                <div className="form-group">
                  <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer" }}>
                    <input type="checkbox" checked={editorTableStriped} onChange={(e) => setEditorTableStriped(e.target.checked)} />
                    <span>Striped rows (alternating row colors)</span>
                  </label>
                </div>

                <div style={{ marginTop: "16px" }}>
                  <h4 style={{ fontSize: "12px", fontWeight: "600", marginBottom: "12px", color: "var(--text-secondary)" }}>Header Colors</h4>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "16px" }}>
                    <div className="form-group">
                      <label className="form-label" style={{ fontSize: "12px" }}>Header Background</label>
                      <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                        <input 
                          type="color" 
                          value={editorTableHeaderBg} 
                          onChange={(e) => setEditorTableHeaderBg(e.target.value)}
                          style={{ width: "50px", height: "36px", borderRadius: "4px", border: "1px solid var(--border-default)", cursor: "pointer" }}
                        />
                        <input 
                          type="text" 
                          value={editorTableHeaderBg} 
                          onChange={(e) => setEditorTableHeaderBg(e.target.value)}
                          className="form-input"
                          style={{ flex: 1, fontSize: "12px" }}
                          placeholder="#f3f4f6"
                        />
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label" style={{ fontSize: "12px" }}>Header Text</label>
                      <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                        <input 
                          type="color" 
                          value={editorTableHeaderText} 
                          onChange={(e) => setEditorTableHeaderText(e.target.value)}
                          style={{ width: "50px", height: "36px", borderRadius: "4px", border: "1px solid var(--border-default)", cursor: "pointer" }}
                        />
                        <input 
                          type="text" 
                          value={editorTableHeaderText} 
                          onChange={(e) => setEditorTableHeaderText(e.target.value)}
                          className="form-input"
                          style={{ flex: 1, fontSize: "12px" }}
                          placeholder="#1f2937"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div style={{ marginTop: "16px" }}>
                  <h4 style={{ fontSize: "12px", fontWeight: "600", marginBottom: "12px", color: "var(--text-secondary)" }}>Row Colors</h4>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "16px" }}>
                    <div className="form-group">
                      <label className="form-label" style={{ fontSize: "12px" }}>Row Background</label>
                      <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                        <input 
                          type="color" 
                          value={editorTableRowBg === "transparent" ? "#ffffff" : (editorTableRowBg.startsWith("#") ? editorTableRowBg : "#ffffff")} 
                          onChange={(e) => {
                            const newColor = e.target.value;
                            setEditorTableRowBg(newColor);
                          }}
                          onClick={(e) => {
                            // If transparent, set to white first so color picker opens
                            if (editorTableRowBg === "transparent") {
                              setEditorTableRowBg("#ffffff");
                            }
                          }}
                          style={{ width: "50px", height: "36px", borderRadius: "4px", border: "1px solid var(--border-default)", cursor: "pointer" }}
                        />
                        <input 
                          type="text" 
                          value={editorTableRowBg} 
                          onChange={(e) => setEditorTableRowBg(e.target.value)}
                          className="form-input"
                          style={{ flex: 1, fontSize: "12px" }}
                          placeholder="transparent or #hex"
                        />
                        {editorTableRowBg !== "transparent" && (
                          <button
                            type="button"
                            onClick={() => setEditorTableRowBg("transparent")}
                            style={{
                              padding: "6px 12px",
                              fontSize: "11px",
                              background: "var(--bg-tertiary)",
                              border: "1px solid var(--border-default)",
                              borderRadius: "4px",
                              color: "var(--text-secondary)",
                              cursor: "pointer"
                            }}
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label" style={{ fontSize: "12px" }}>Row Text</label>
                      <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                        <input 
                          type="color" 
                          value={editorTableRowText} 
                          onChange={(e) => setEditorTableRowText(e.target.value)}
                          style={{ width: "50px", height: "36px", borderRadius: "4px", border: "1px solid var(--border-default)", cursor: "pointer" }}
                        />
                        <input 
                          type="text" 
                          value={editorTableRowText} 
                          onChange={(e) => setEditorTableRowText(e.target.value)}
                          className="form-input"
                          style={{ flex: 1, fontSize: "12px" }}
                          placeholder="#374151"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontSize: "12px" }}>Border Color</label>
                  <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                    <input 
                      type="color" 
                      value={editorTableBorder} 
                      onChange={(e) => setEditorTableBorder(e.target.value)}
                      style={{ width: "50px", height: "36px", borderRadius: "4px", border: "1px solid var(--border-default)", cursor: "pointer" }}
                    />
                        <input 
                          type="text" 
                          value={editorTableBorder} 
                          onChange={(e) => setEditorTableBorder(e.target.value)}
                          className="form-input"
                          style={{ flex: 1, fontSize: "12px" }}
                          placeholder="#e5e7eb"
                        />
                  </div>
                </div>
              </div>
            )}

            {/* Widget Metadata Visibility */}
            <div style={{ borderBottom: "1px solid var(--border-subtle)", paddingBottom: "16px" }}>
              <h3 style={{ fontSize: "14px", fontWeight: "600", marginBottom: "12px", color: "var(--text-primary)" }}>Widget Header Visibility</h3>
              <p style={{ fontSize: "11px", color: "var(--text-tertiary)", marginBottom: "12px" }}>
                Control which information is displayed in the widget header
              </p>
              
              <div className="form-group">
                <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer" }}>
                  <input type="checkbox" checked={editorShowTitle} onChange={(e) => setEditorShowTitle(e.target.checked)} />
                  <span>Show widget title</span>
                </label>
              </div>

              <div className="form-group">
                <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer" }}>
                  <input type="checkbox" checked={editorShowDescription} onChange={(e) => setEditorShowDescription(e.target.checked)} />
                  <span>Show widget description</span>
                </label>
              </div>

              <div className="form-group">
                <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer" }}>
                  <input type="checkbox" checked={editorShowChartType} onChange={(e) => setEditorShowChartType(e.target.checked)} />
                  <span>Show chart type tag</span>
                </label>
              </div>

              <div className="form-group">
                <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer" }}>
                  <input type="checkbox" checked={editorShowDataSource} onChange={(e) => setEditorShowDataSource(e.target.checked)} />
                  <span>Show data source ID</span>
                </label>
              </div>
            </div>

            {editorError && (
              <div style={{ padding: "12px", background: "rgba(239, 68, 68, 0.1)", borderRadius: "var(--radius-md)", border: "1px solid rgba(239, 68, 68, 0.3)" }}>
                <p style={{ color: "var(--accent-red)", fontSize: "13px", margin: 0 }}>{editorError}</p>
              </div>
            )}
          </div>

          <div className="drawer-footer">
            <button className="btn btn-secondary" onClick={closeEditor} disabled={editorSaving}>Cancel</button>
            <button className="btn btn-success" onClick={saveEditor} disabled={editorSaving}>
              {editorSaving ? (
                <>
                  <svg viewBox="0 0 24 24" width="14" height="14" style={{ marginRight: "6px", animation: "embedSpin 0.8s linear infinite" }}>
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" opacity="0.25" />
                    <path fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </button>
          </div>
      </div>
      )}
    </Layout>
  );
}
