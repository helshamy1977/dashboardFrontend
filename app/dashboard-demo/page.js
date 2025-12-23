"use client";

import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Responsive, WidthProvider } from "react-grid-layout";
import {
  buildChartOption,
  extractKpi,
  SUPPORTED_CHART_TYPES,
  CHART_TYPE_LABELS,
} from "../../lib/charting";

const ReactECharts = dynamic(() => import("echarts-for-react"), { ssr: false });
const ResponsiveGridLayout = WidthProvider(Responsive);

export default function DashboardDemo() {
  const [widgets, setWidgets] = useState([]);
  const [loadingWidgets, setLoadingWidgets] = useState(false);
  const [widgetsError, setWidgetsError] = useState(null);

  const [widgetResults, setWidgetResults] = useState({}); // { [id]: { loading, error, result } }

  // layouts for all breakpoints; we mainly care about "lg" now
  const [layouts, setLayouts] = useState({ lg: [] });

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
  
  // Font styling options
  const [editorFontFamily, setEditorFontFamily] = useState("system-ui");
  const [editorFontSize, setEditorFontSize] = useState(14);
  const [editorFontColor, setEditorFontColor] = useState("#e5e7eb");
  const [editorFontBold, setEditorFontBold] = useState(false);
  const [editorFontItalic, setEditorFontItalic] = useState(false);
  const [editorFontUnderline, setEditorFontUnderline] = useState(false);
  
  // Axis and legend options
  const [editorShowLegend, setEditorShowLegend] = useState(true);
  const [editorLegendPosition, setEditorLegendPosition] = useState("top");
  const [editorShowAxisLabels, setEditorShowAxisLabels] = useState(true);
  const [editorShowGrid, setEditorShowGrid] = useState(true);
  const [editorXAxisLabel, setEditorXAxisLabel] = useState("");
  const [editorYAxisLabel, setEditorYAxisLabel] = useState("");

  // Available color options for the palette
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

  // ----- Global filter state (dynamic framework) -----
  const [globalFilters, setGlobalFilters] = useState([
    // example filter object:
    // {
    //   id: 1,
    //   column: "name",
    //   type: "text",      // "text" | "date" | "number"
    //   operator: "contains", // or "=", ">", "<", "between" etc.
    //   value: "",
    //   valueTo: ""        // for between / date range
    // }
  ]);

  // ----- Delete confirmation state -----
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteWidgetId, setDeleteWidgetId] = useState(null);
  const [deleteWidgetTitle, setDeleteWidgetTitle] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  // ----- Global filter helpers -----
  function addFilter() {
    setGlobalFilters((prev) => [
      ...prev,
      {
        id: Date.now(),     // simple unique id
        column: "",
        type: "text",
        operator: "contains",
        value: "",
        valueTo: "",
      },
    ]);
  }

  function updateFilter(id, patch) {
    setGlobalFilters((prev) =>
      prev.map((f) => (f.id === id ? { ...f, ...patch } : f))
    );
  }

  function removeFilter(id) {
    setGlobalFilters((prev) => prev.filter((f) => f.id !== id));
  }

  async function loadWidgets() {
    setLoadingWidgets(true);
    setWidgetsError(null);
    try {
      const res = await fetch("http://127.0.0.1:8000/api/dashboards/1/widgets");
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Backend error (${res.status}): ${text}`);
      }
      const data = await res.json();
      setWidgets(data);

      // build initial layout for large breakpoint
      const lgLayout = data.map((w, idx) => ({
        i: String(w.id),
        x: w.pos_x ?? (idx % 3) * 4,
        y: w.pos_y ?? Math.floor(idx / 3) * 3,
        w: w.width || 4,
        h: w.height || 3,
        minW: 3,
        minH: 2,
      }));

      setLayouts({
        lg: lgLayout,
        md: lgLayout,
        sm: lgLayout,
        xs: lgLayout,
        xxs: lgLayout,
      });

      // fetch data per widget
      data.forEach((w) => fetchWidgetData(w));
    } catch (err) {
      setWidgetsError(err.message);
    } finally {
      setLoadingWidgets(false);
    }
  }

  // Helper: check whether widget's query uses a column
  function widgetUsesColumn(widget, colName) {
    const v = widget.visual_json || {};
    const cols = v.columns || [];
    const groups = v.group_by || [];
    const filters = v.filters || [];

    if (cols.includes(colName)) return true;
    if (groups.includes(colName)) return true;
    if (filters.some((f) => f.column === colName)) return true;

    return false;
  }

  // Helper: extract all unique column names used across all widgets
  function getAllAvailableColumns() {
    const columnSet = new Set();
    
    widgets.forEach((widget) => {
      const v = widget.visual_json || {};
      const cols = v.columns || [];
      const groups = v.group_by || [];
      const filters = v.filters || [];
      const aggs = v.aggregations || [];

      cols.forEach((c) => columnSet.add(c));
      groups.forEach((c) => columnSet.add(c));
      filters.forEach((f) => f.column && columnSet.add(f.column));
      aggs.forEach((a) => a.column && a.column !== "*" && columnSet.add(a.column));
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
        [id]: {
          loading: false,
          error: "Widget has no visual_json or data_source_id",
          result: null,
        },
      }));
      return;
    }

    setWidgetResults((prev) => ({
      ...prev,
      [id]: { loading: true, error: null, result: null },
    }));

    try {
      // Clone base visual (deep clone to avoid mutation issues)
      const visual = JSON.parse(JSON.stringify(baseVisual));

      // Ensure filters array exists
      if (!visual.filters) {
        visual.filters = [];
      }

      // Get widget config for filter mappings
      const cfg = widget.config_json || {};
      const filterMappings = cfg.filterMappings || [];

      // Apply each global filter with mapping support
      globalFilters.forEach((f) => {
        const rawCol = (f.column || "").trim();
        if (!rawCol) return;

        // Find mapping in widget.config_json.filterMappings
        const mapping = filterMappings.find((m) => m.filterColumn === rawCol);
        const targetCol = mapping ? mapping.widgetColumn : rawCol;

        if (!targetCol) return;

        // Only apply if widget actually uses this field
        if (!widgetUsesColumn(widget, targetCol)) return;

        // Build actual filter expression based on f.type & f.operator
        if (f.type === "text") {
          if (f.operator === "contains") {
            visual.filters.push({ column: targetCol, operator: "ILIKE", value: `%${f.value}%` });
          } else if (f.operator === "equals") {
            visual.filters.push({ column: targetCol, operator: "=", value: f.value });
          } else if (f.operator === "starts") {
            visual.filters.push({ column: targetCol, operator: "ILIKE", value: `${f.value}%` });
          }
        } else if (f.type === "date") {
          if (f.operator === "=") {
            visual.filters.push({ column: targetCol, operator: "=", value: f.value });
          } else if (f.operator === ">") {
            visual.filters.push({ column: targetCol, operator: ">", value: f.value });
          } else if (f.operator === "<") {
            visual.filters.push({ column: targetCol, operator: "<", value: f.value });
          } else if (f.operator === "between") {
            if (f.value) {
              visual.filters.push({ column: targetCol, operator: ">=", value: f.value });
            }
            if (f.valueTo) {
              visual.filters.push({ column: targetCol, operator: "<=", value: f.valueTo });
            }
          }
        } else if (f.type === "number") {
          const v1 = f.value === "" ? null : Number(f.value);
          const v2 = f.valueTo === "" ? null : Number(f.valueTo);

          if (f.operator === "=" && v1 !== null) {
            visual.filters.push({ column: targetCol, operator: "=", value: v1 });
          } else if (f.operator === ">" && v1 !== null) {
            visual.filters.push({ column: targetCol, operator: ">", value: v1 });
          } else if (f.operator === "<" && v1 !== null) {
            visual.filters.push({ column: targetCol, operator: "<", value: v1 });
          } else if (f.operator === "between") {
            if (v1 !== null) {
              visual.filters.push({ column: targetCol, operator: ">=", value: v1 });
            }
            if (v2 !== null) {
              visual.filters.push({ column: targetCol, operator: "<=", value: v2 });
            }
          }
        }
      });

      const payload = {
        data_source_id: dataSourceId,
        visual,
      };
      const resp = await fetch(
        "http://127.0.0.1:8000/api/visual-query/preview",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      if (!resp.ok) {
        const text = await resp.text();
        throw new Error(`Preview error (${resp.status}): ${text}`);
      }
      const data = await resp.json();

      setWidgetResults((prev) => ({
        ...prev,
        [id]: { loading: false, error: null, result: data.result || null },
      }));
    } catch (err) {
      setWidgetResults((prev) => ({
        ...prev,
        [id]: { loading: false, error: err.message, result: null },
      }));
    }
  }

  // Refresh all widgets (used after changing global filters)
  function refreshAllWidgets() {
    if (widgets && widgets.length > 0) {
      widgets.forEach((w) => fetchWidgetData(w));
    }
  }

  // Clear all filters and refresh
  function clearAllFilters() {
    setGlobalFilters([]);
    // Use a small delay to ensure React state update completes
    setTimeout(() => {
      if (widgets && widgets.length > 0) {
        widgets.forEach((w) => fetchWidgetData(w));
      }
    }, 10);
  }

  // Save filters to dashboard as default
  async function saveFiltersToDashboard() {
    try {
      const resp = await fetch("http://127.0.0.1:8000/api/dashboards/1/filters", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filters_json: globalFilters }),
      });
      if (!resp.ok) {
        const text = await resp.text();
        throw new Error(text);
      }
      // Show success message
      alert("Filters saved as default for this dashboard.");
    } catch (err) {
      console.error("Error saving dashboard filters:", err);
      alert("Error saving filters: " + err.message);
    }
  }

  useEffect(() => {
    loadWidgets();
  }, []);

  // Load dashboard filters on mount
  useEffect(() => {
    fetch("http://127.0.0.1:8000/api/dashboards/1")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load dashboard");
        return res.json();
      })
      .then((d) => {
        if (Array.isArray(d.filters_json) && d.filters_json.length > 0) {
          setGlobalFilters(d.filters_json);
        }
      })
      .catch((err) => {
        console.error("Error loading dashboard filters:", err);
      });
  }, []);

  // Called whenever layout changes (drag/resize)
  async function handleLayoutChange(currentLayout, allLayouts) {
    setLayouts(allLayouts);

    // Persist layout to backend for lg layout only (others are responsive copies)
    const lgLayout = allLayouts.lg || currentLayout;
    for (const item of lgLayout) {
      const widgetId = parseInt(item.i, 10);
      const widget = widgets.find((w) => w.id === widgetId);
      if (!widget) continue;

      if (
        widget.pos_x === item.x &&
        widget.pos_y === item.y &&
        widget.width === item.w &&
        widget.height === item.h
      ) {
        continue;
      }

      try {
        await fetch(`http://127.0.0.1:8000/api/widgets/${widgetId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pos_x: item.x,
            pos_y: item.y,
            width: item.w,
            height: item.h,
          }),
        });
      } catch (err) {
        console.error("Failed to update widget layout", widgetId, err);
      }
    }
  }

  // ----- Widget editor helpers -----

  function openEditor(widget) {
    setEditorWidgetId(widget.id);
    setEditorTitle(widget.title || "");
    setEditorDescription(widget.description || "");
    setEditorChartType(widget.chart_type || "bar");
    setEditorError(null);
    
    // Load existing widget config into editor
    const cfg = widget.config_json || {};
    setEditorShowChart(cfg.showChart ?? true);
    setEditorShowTable(cfg.showTable ?? true);
    setEditorColor(cfg.color ?? "#3b82f6");
    setEditorColors(cfg.colors ?? ["#3b82f6", "#22c55e", "#f97316", "#a855f7", "#eab308", "#64748b"]);
    setEditorFormat(cfg.format ?? "number");
    setEditorFilterMappings(cfg.filterMappings ?? []);
    
    // Load font styling
    setEditorFontFamily(cfg.fontFamily ?? "system-ui");
    setEditorFontSize(cfg.fontSize ?? 14);
    setEditorFontColor(cfg.fontColor ?? "#e5e7eb");
    setEditorFontBold(cfg.fontBold ?? false);
    setEditorFontItalic(cfg.fontItalic ?? false);
    setEditorFontUnderline(cfg.fontUnderline ?? false);
    
    // Load axis and legend options
    setEditorShowLegend(cfg.showLegend ?? true);
    setEditorLegendPosition(cfg.legendPosition ?? "top");
    setEditorShowAxisLabels(cfg.showAxisLabels ?? true);
    setEditorShowGrid(cfg.showGrid ?? true);
    setEditorXAxisLabel(cfg.xAxisLabel ?? "");
    setEditorYAxisLabel(cfg.yAxisLabel ?? "");
    
    setEditorOpen(true);
  }

  function closeEditor() {
    setEditorOpen(false);
    setEditorWidgetId(null);
    setEditorTitle("");
    setEditorDescription("");
    setEditorChartType("bar");
    setEditorSaving(false);
    setEditorError(null);
  }

  async function saveEditor() {
    if (!editorWidgetId) return;
    setEditorSaving(true);
    setEditorError(null);
    try {
      const resp = await fetch(
        `http://127.0.0.1:8000/api/widgets/${editorWidgetId}`,
        {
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
              // Font styling
              fontFamily: editorFontFamily,
              fontSize: editorFontSize,
              fontColor: editorFontColor,
              fontBold: editorFontBold,
              fontItalic: editorFontItalic,
              fontUnderline: editorFontUnderline,
              // Axis and legend
              showLegend: editorShowLegend,
              legendPosition: editorLegendPosition,
              showAxisLabels: editorShowAxisLabels,
              showGrid: editorShowGrid,
              xAxisLabel: editorXAxisLabel,
              yAxisLabel: editorYAxisLabel,
            },
          }),
        }
      );
      if (!resp.ok) {
        const text = await resp.text();
        throw new Error(`Save error (${resp.status}): ${text}`);
      }
      const updated = await resp.json();

      // Update local widgets state
      setWidgets((prev) =>
        prev.map((w) => (w.id === updated.id ? { ...w, ...updated } : w))
      );

      closeEditor();
    } catch (err) {
      setEditorError(err.message);
    } finally {
      setEditorSaving(false);
    }
  }

  // ----- Delete helpers -----

  function openDeleteConfirm(widget) {
    setDeleteWidgetId(widget.id);
    setDeleteWidgetTitle(widget.title || "Untitled widget");
    setDeleteError(null);
    setDeleteConfirmOpen(true);
  }

  function closeDeleteConfirm() {
    setDeleteConfirmOpen(false);
    setDeleteWidgetId(null);
    setDeleteWidgetTitle("");
    setDeleting(false);
    setDeleteError(null);
  }

  async function confirmDelete() {
    if (!deleteWidgetId) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const resp = await fetch(
        `http://127.0.0.1:8000/api/widgets/${deleteWidgetId}`,
        {
          method: "DELETE",
        }
      );
      if (!resp.ok) {
        const text = await resp.text();
        throw new Error(`Delete error (${resp.status}): ${text}`);
      }

      // Remove widget from local state
      setWidgets((prev) => prev.filter((w) => w.id !== deleteWidgetId));
      
      // Remove widget result from state
      setWidgetResults((prev) => {
        const updated = { ...prev };
        delete updated[deleteWidgetId];
        return updated;
      });

      closeDeleteConfirm();
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleting(false);
    }
  }

  function renderWidgetCard(widget) {
    const state = widgetResults[widget.id] || {
      loading: false,
      error: null,
      result: null,
    };
    const chartType = widget.chart_type || "bar";
    const chartOpt = buildChartOption(state.result, chartType);
    const kpiData = chartType === "kpi" ? extractKpi(state.result) : null;
    const cfg = widget.config_json || {};

    return (
      <div
        key={widget.id}
        style={{
          backgroundColor: "#020617",
          borderRadius: "12px",
          border: "1px solid #1f2937",
          padding: "1rem",
          display: "flex",
          flexDirection: "column",
          gap: "0.5rem",
          height: "100%",
          boxSizing: "border-box",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "0.5rem",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "0.1rem",
            }}
          >
            <h3 style={{ fontSize: "1rem", fontWeight: 600, margin: 0 }}>
              {widget.title}
            </h3>
            {widget.description && (
              <span style={{ fontSize: "0.75rem", opacity: 0.7 }}>
                {widget.description}
              </span>
            )}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.35rem",
            }}
          >
            <span
              style={{
                fontSize: "0.7rem",
                opacity: 0.6,
                borderRadius: "999px",
                border: "1px solid #374151",
                padding: "0.15rem 0.5rem",
              }}
            >
              {chartType} · DS {widget.data_source_id}
            </span>
             <button
               className="react-grid-no-drag"
               onClick={() => openEditor(widget)}
               style={{
                 fontSize: "0.75rem",
                 padding: "0.2rem 0.5rem",
                 borderRadius: "999px",
                 border: "1px solid #374151",
                 background: "#020617",
                 color: "#e5e7eb",
                 cursor: "pointer",
               }}
             >
               Edit
             </button>
             <button
               className="react-grid-no-drag"
               onClick={() => openDeleteConfirm(widget)}
               style={{
                 fontSize: "0.75rem",
                 padding: "0.2rem 0.5rem",
                 borderRadius: "999px",
                 border: "1px solid #7f1d1d",
                 background: "#450a0a",
                 color: "#fca5a5",
                 cursor: "pointer",
               }}
             >
               Delete
             </button>
          </div>
        </div>

        {state.loading && (
          <p style={{ fontSize: "0.85rem", color: "#a5b4fc" }}>Loading…</p>
        )}
        {state.error && (
          <p style={{ fontSize: "0.85rem", color: "#fca5a5" }}>
            {state.error}
          </p>
        )}

        {state.result && (
          <>
            {/* KPI Card Display */}
            {chartType === "kpi" && kpiData && (
              <div
                style={{
                  flex: "1 1 auto",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "center",
                  alignItems: "center",
                  padding: "2rem 1rem",
                }}
              >
                <div
                  style={{
                    fontSize: "0.85rem",
                    opacity: 0.7,
                    marginBottom: "0.5rem",
                  }}
                >
                  {kpiData.label}
                </div>
                <div
                  style={{
                    fontSize: "2.5rem",
                    fontWeight: "700",
                    color: (cfg.colors && cfg.colors[0]) || cfg.color || "#3b82f6",
                  }}
                >
                  {(() => {
                    let value = kpiData.value;
                    if (cfg.format === "percent") return (value * 100).toFixed(1) + "%";
                    if (cfg.format === "currency") return "$" + value.toLocaleString();
                    return value.toLocaleString();
                  })()}
                </div>
              </div>
            )}

            {/* ECharts Display (bar, line, pie, gauge) */}
            {cfg.showChart !== false && chartOpt && chartType !== "table" && chartType !== "kpi" && (
              <div
                style={{
                  marginTop: "0.25rem",
                  marginBottom: "0.5rem",
                  flex: "1 1 auto",
                  minHeight: "100px",
                }}
              >
                <ReactECharts
                  option={(() => {
                    // Use custom color palette if available, otherwise default
                    const defaultPalette = ["#3b82f6", "#22c55e", "#f97316", "#a855f7", "#eab308", "#64748b"];
                    const palette = cfg.colors && cfg.colors.length > 0 ? cfg.colors : defaultPalette;
                    
                    // For pie charts, apply color palette to the chart
                    if (chartType === "pie") {
                      return {
                        ...chartOpt,
                        color: palette,
                      };
                    }
                    
                    // For bar/line charts, apply colors to individual data points
                    // This makes each bar/point a different color
                    return {
                      ...chartOpt,
                      color: palette,
                      series: chartOpt.series.map((s) => ({
                        ...s,
                        // For bar charts, color each bar differently
                        itemStyle: chartType === "bar" ? {
                          color: (params) => palette[params.dataIndex % palette.length],
                        } : {
                          color: palette[0],
                        },
                        // For line charts, use gradient or first color
                        lineStyle: chartType === "line" ? { color: palette[0] } : undefined,
                        areaStyle: chartType === "line" ? {
                          color: {
                            type: "linear",
                            x: 0, y: 0, x2: 0, y2: 1,
                            colorStops: [
                              { offset: 0, color: palette[0] + "80" },
                              { offset: 1, color: palette[0] + "10" },
                            ],
                          },
                        } : undefined,
                      })),
                    };
                  })()}
                  style={{ height: "100%" }}
                />
              </div>
            )}

            {/* Table Display - show for table type or as additional info for other types */}
            {cfg.showTable !== false && state.result.columns && state.result.rows && (
              <div
                style={{
                  maxHeight: chartType === "table" ? "100%" : "90px",
                  overflow: "auto",
                  borderRadius: "8px",
                  border: "1px solid #1f2937",
                  flex: chartType === "table" ? "1 1 auto" : "0 0 auto",
                }}
              >
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: "0.8rem",
                  }}
                >
                  <thead>
                    <tr>
                      {state.result.columns.map((c) => (
                        <th
                          key={c}
                          style={{
                            padding: "0.25rem 0.4rem",
                            borderBottom: "1px solid #1f2937",
                            background: "#020617",
                            textAlign: "left",
                            position: "sticky",
                            top: 0,
                          }}
                        >
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {state.result.rows.map((row, i) => (
                      <tr key={i}>
                        {row.map((cell, j) => (
                          <td
                            key={j}
                            style={{
                              padding: "0.25rem 0.4rem",
                              borderTop: "1px solid #111827",
                            }}
                          >
                            {String(cell)}
                          </td>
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
    );
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#0f172a",
        color: "#e5e7eb",
        fontFamily:
          'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        padding: "2rem 1rem",
      }}
    >
      <div
        style={{
          backgroundColor: "#020617",
          padding: "2rem 2.5rem",
          borderRadius: "16px",
          boxShadow: "0 20px 40px rgba(0,0,0,0.5)",
          maxWidth: "1500px",
          width: "100%",
          position: "relative",
        }}
      >
        <h1
          style={{
            fontSize: "1.8rem",
            marginBottom: "0.25rem",
          }}
        >
          Dashboard demo (id = 1)
        </h1>
        <p style={{ fontSize: "0.9rem", opacity: 0.7, marginBottom: "1rem" }}>
          Drag and resize cards. Layout is saved automatically. Data is rendered
          using widget visual definitions.
        </p>

        {/* Global filter bar - Dynamic filters */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "0.75rem",
            marginBottom: "1rem",
            padding: "0.75rem 1rem",
            borderRadius: "12px",
            border: "1px solid #1f2937",
            background: "linear-gradient(90deg, rgba(59,130,246,0.05), transparent)",
          }}
        >
          {/* Header row with Add Filter / Apply / Clear */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.5rem",
              flexWrap: "wrap",
            }}
          >
            <span style={{ fontSize: "0.85rem", opacity: 0.8 }}>Filters:</span>
            <button
              onClick={addFilter}
              style={{
                padding: "0.3rem 0.7rem",
                borderRadius: "999px",
                border: "1px solid #374151",
                background: "#020617",
                color: "#e5e7eb",
                fontSize: "0.85rem",
                cursor: "pointer",
              }}
            >
              + Add filter
            </button>

            <div style={{ marginLeft: "auto", display: "flex", gap: "0.5rem" }}>
              <button
                onClick={() => refreshAllWidgets()}
                style={{
                  padding: "0.35rem 0.8rem",
                  borderRadius: "999px",
                  border: "none",
                  backgroundColor: "#3b82f6",
                  color: "white",
                  fontSize: "0.85rem",
                  fontWeight: 500,
                  cursor: "pointer",
                }}
              >
                Apply
              </button>
              {globalFilters.length > 0 && (
                <>
                  <button
                    onClick={clearAllFilters}
                    style={{
                      padding: "0.35rem 0.8rem",
                      borderRadius: "999px",
                      border: "1px solid #374151",
                      background: "#020617",
                      color: "#e5e7eb",
                      fontSize: "0.85rem",
                      cursor: "pointer",
                    }}
                  >
                    Clear
                  </button>
                  <button
                    onClick={saveFiltersToDashboard}
                    style={{
                      padding: "0.35rem 0.8rem",
                      borderRadius: "999px",
                      border: "1px solid #22c55e",
                      background: "#022c22",
                      color: "#bbf7d0",
                      fontSize: "0.85rem",
                      cursor: "pointer",
                    }}
                  >
                    Save as default
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Filter rows */}
          {globalFilters.map((f) => {
            const availableColumns = getAllAvailableColumns();
            
            return (
            <div
              key={f.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                flexWrap: "wrap",
                fontSize: "0.85rem",
                padding: "0.5rem",
                borderRadius: "8px",
                background: "#020617",
              }}
            >
              {/* Column name dropdown */}
              <select
                value={f.column}
                onChange={(e) => updateFilter(f.id, { column: e.target.value })}
                style={{
                  padding: "0.3rem 0.6rem",
                  borderRadius: "8px",
                  border: "1px solid #374151",
                  background: "#020617",
                  color: "#e5e7eb",
                  minWidth: "180px",
                }}
              >
                <option value="">Select column...</option>
                {availableColumns.map((col) => (
                  <option key={col} value={col}>
                    {col}
                  </option>
                ))}
              </select>

              {/* Type selector */}
              <select
                value={f.type}
                onChange={(e) => updateFilter(f.id, { type: e.target.value })}
                style={{
                  padding: "0.3rem 0.5rem",
                  borderRadius: "8px",
                  border: "1px solid #374151",
                  background: "#020617",
                  color: "#e5e7eb",
                }}
              >
                <option value="text">Text</option>
                <option value="date">Date</option>
                <option value="number">Number</option>
              </select>

              {/* Operator */}
              <select
                value={f.operator}
                onChange={(e) => updateFilter(f.id, { operator: e.target.value })}
                style={{
                  padding: "0.3rem 0.5rem",
                  borderRadius: "8px",
                  border: "1px solid #374151",
                  background: "#020617",
                  color: "#e5e7eb",
                }}
              >
                {f.type === "text" && (
                  <>
                    <option value="contains">contains</option>
                    <option value="equals">equals</option>
                    <option value="starts">starts with</option>
                  </>
                )}
                {f.type !== "text" && (
                  <>
                    <option value="=">=</option>
                    <option value=">">&gt;</option>
                    <option value="<">&lt;</option>
                    <option value="between">between</option>
                  </>
                )}
              </select>

              {/* Value(s) */}
              {f.operator !== "between" ? (
                <input
                  type={f.type === "date" ? "date" : "text"}
                  value={f.value}
                  onChange={(e) => updateFilter(f.id, { value: e.target.value })}
                  placeholder={f.type === "date" ? "YYYY-MM-DD" : "Value"}
                  style={{
                    padding: "0.3rem 0.6rem",
                    borderRadius: "8px",
                    border: "1px solid #374151",
                    background: "#020617",
                    color: "#e5e7eb",
                    minWidth: "120px",
                  }}
                />
              ) : (
                <>
                  <input
                    type={f.type === "date" ? "date" : "text"}
                    value={f.value}
                    onChange={(e) => updateFilter(f.id, { value: e.target.value })}
                    placeholder={f.type === "date" ? "From" : "From"}
                    style={{
                      padding: "0.3rem 0.6rem",
                      borderRadius: "8px",
                      border: "1px solid #374151",
                      background: "#020617",
                      color: "#e5e7eb",
                      minWidth: "120px",
                    }}
                  />
                  <span style={{ opacity: 0.5 }}>→</span>
                  <input
                    type={f.type === "date" ? "date" : "text"}
                    value={f.valueTo}
                    onChange={(e) => updateFilter(f.id, { valueTo: e.target.value })}
                    placeholder={f.type === "date" ? "To" : "To"}
                    style={{
                      padding: "0.3rem 0.6rem",
                      borderRadius: "8px",
                      border: "1px solid #374151",
                      background: "#020617",
                      color: "#e5e7eb",
                      minWidth: "120px",
                    }}
                  />
                </>
              )}

              {/* Remove button */}
              <button
                onClick={() => removeFilter(f.id)}
                style={{
                  padding: "0.2rem 0.5rem",
                  borderRadius: "999px",
                  border: "1px solid #4b5563",
                  background: "#111827",
                  color: "#fca5a5",
                  cursor: "pointer",
                  fontSize: "0.85rem",
                }}
              >
                ✕
              </button>
            </div>
            );
          })}

          {globalFilters.length === 0 && (
            <p style={{ fontSize: "0.85rem", opacity: 0.6, margin: 0 }}>
              No filters active. Click "+ Add filter" to create one.
            </p>
          )}
        </div>

        {loadingWidgets && (
          <p style={{ color: "#a5b4fc", marginBottom: "0.5rem" }}>
            Loading widgets…
          </p>
        )}
        {widgetsError && (
          <p style={{ color: "#fca5a5", marginBottom: "0.5rem" }}>
            {widgetsError}
          </p>
        )}

        {!loadingWidgets && !widgetsError && widgets.length === 0 && (
          <p style={{ opacity: 0.7 }}>No widgets found on this dashboard.</p>
        )}

        {!loadingWidgets && !widgetsError && widgets.length > 0 && (
          <div
            style={{
              borderRadius: "16px",
              border: "1px solid #1f2937",
              padding: "0.75rem",
              background:
                "linear-gradient(180deg, rgba(15,23,42,0.9), rgba(15,23,42,0.95))",
            }}
          >
            <ResponsiveGridLayout
              className="layout"
              layouts={layouts}
              breakpoints={{ lg: 1200, md: 996, sm: 768, xs: 480, xxs: 0 }}
              cols={{ lg: 12, md: 10, sm: 8, xs: 4, xxs: 2 }}
              rowHeight={70}
              margin={[16, 16]}
              isDraggable
              isResizable
              compactType={null}
              preventCollision={false}
              onLayoutChange={handleLayoutChange}
              draggableCancel=".react-grid-no-drag"
            >
              {widgets.map((w) => (
                <div key={String(w.id)}>
                  {renderWidgetCard(w)}
                </div>
              ))}
            </ResponsiveGridLayout>
          </div>
        )}

         {/* Delete confirmation modal */}
         {deleteConfirmOpen && (
           <div
             style={{
               position: "fixed",
               top: 0,
               left: 0,
               right: 0,
               bottom: 0,
               backgroundColor: "rgba(0, 0, 0, 0.75)",
               display: "flex",
               alignItems: "center",
               justifyContent: "center",
               zIndex: 100,
             }}
             onClick={closeDeleteConfirm}
           >
             <div
               onClick={(e) => e.stopPropagation()}
               style={{
                 backgroundColor: "#020617",
                 borderRadius: "16px",
                 border: "1px solid #1f2937",
                 padding: "1.5rem",
                 maxWidth: "420px",
                 width: "90%",
                 boxShadow: "0 20px 40px rgba(0,0,0,0.6)",
               }}
             >
               <h2
                 style={{
                   fontSize: "1.2rem",
                   marginBottom: "0.75rem",
                   color: "#fca5a5",
                 }}
               >
                 Delete widget?
               </h2>
               <p
                 style={{
                   fontSize: "0.9rem",
                   opacity: 0.85,
                   marginBottom: "1rem",
                 }}
               >
                 Are you sure you want to delete{" "}
                 <strong>"{deleteWidgetTitle}"</strong>? This action cannot be
                 undone.
               </p>

               {deleteError && (
                 <p
                   style={{
                     color: "#fca5a5",
                     fontSize: "0.85rem",
                     marginBottom: "0.75rem",
                   }}
                 >
                   {deleteError}
                 </p>
               )}

               <div
                 style={{
                   display: "flex",
                   gap: "0.75rem",
                   justifyContent: "flex-end",
                 }}
               >
                 <button
                   onClick={closeDeleteConfirm}
                   disabled={deleting}
                   style={{
                     padding: "0.5rem 1rem",
                     borderRadius: "8px",
                     border: "1px solid #374151",
                     background: "#020617",
                     color: "#e5e7eb",
                     fontSize: "0.9rem",
                     cursor: "pointer",
                   }}
                 >
                   Cancel
                 </button>
                 <button
                   onClick={confirmDelete}
                   disabled={deleting}
                   style={{
                     padding: "0.5rem 1rem",
                     borderRadius: "8px",
                     border: "none",
                     backgroundColor: deleting ? "#7f1d1d" : "#dc2626",
                     color: "white",
                     fontSize: "0.9rem",
                     fontWeight: 500,
                     cursor: "pointer",
                     opacity: deleting ? 0.8 : 1,
                   }}
                 >
                   {deleting ? "Deleting…" : "Delete"}
                 </button>
               </div>
             </div>
           </div>
         )}

         {/* Widget editor side panel */}
         {editorOpen && (
          <div
            style={{
              position: "fixed",
              top: 0,
              right: 0,
              width: "360px",
              height: "100vh",
              backgroundColor: "#020617",
              borderLeft: "1px solid #1f2937",
              boxShadow: "-12px 0 40px rgba(0,0,0,0.6)",
              padding: "1.25rem 1.5rem",
              display: "flex",
              flexDirection: "column",
              gap: "0.75rem",
              zIndex: 50,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <h2
                style={{
                  fontSize: "1.1rem",
                  margin: 0,
                }}
              >
                Edit widget
              </h2>
              <button
                onClick={closeEditor}
                style={{
                  border: "none",
                  background: "transparent",
                  color: "#9ca3af",
                  fontSize: "1.1rem",
                  cursor: "pointer",
                }}
              >
                ✕
              </button>
            </div>

            <label style={{ fontSize: "0.85rem", opacity: 0.85 }}>
              Title
              <input
                value={editorTitle}
                onChange={(e) => setEditorTitle(e.target.value)}
                style={{
                  marginTop: "0.25rem",
                  width: "100%",
                  padding: "0.4rem 0.6rem",
                  borderRadius: "8px",
                  border: "1px solid #374151",
                  background: "#020617",
                  color: "#e5e7eb",
                  fontSize: "0.9rem",
                }}
              />
            </label>

            <label style={{ fontSize: "0.85rem", opacity: 0.85 }}>
              Description
              <textarea
                value={editorDescription}
                onChange={(e) => setEditorDescription(e.target.value)}
                rows={3}
                style={{
                  marginTop: "0.25rem",
                  width: "100%",
                  padding: "0.4rem 0.6rem",
                  borderRadius: "8px",
                  border: "1px solid #374151",
                  background: "#020617",
                  color: "#e5e7eb",
                  fontSize: "0.9rem",
                  resize: "vertical",
                }}
              />
            </label>

            <label style={{ fontSize: "0.85rem", opacity: 0.85 }}>
              Chart type
              <select
                value={editorChartType}
                onChange={(e) => setEditorChartType(e.target.value)}
                style={{
                  marginTop: "0.25rem",
                  width: "100%",
                  padding: "0.4rem 0.6rem",
                  borderRadius: "8px",
                  border: "1px solid #374151",
                  background: "#020617",
                  color: "#e5e7eb",
                  fontSize: "0.9rem",
                }}
              >
                {SUPPORTED_CHART_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {CHART_TYPE_LABELS[t] || t}
                  </option>
                ))}
              </select>
            </label>

            {/* Edit Data button - opens Visual Builder with widget data */}
            <button
              onClick={() => {
                window.location.href = `/?editWidget=${editorWidgetId}`;
              }}
              className="react-grid-no-drag"
              style={{
                padding: "0.4rem 0.9rem",
                borderRadius: "999px",
                border: "1px solid #374151",
                backgroundColor: "#111827",
                color: "white",
                cursor: "pointer",
                fontSize: "0.85rem",
              }}
            >
              Edit Data…
            </button>

            {/* Chart Display Toggles */}
<label style={{ fontSize: "0.85rem", opacity: 0.85 }}>
  Display settings
  <div style={{ marginTop: "0.3rem", display: "flex", flexDirection: "column", gap: "0.35rem" }}>
    <label style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
      <input
        type="checkbox"
        checked={editorShowChart}
        onChange={(e) => setEditorShowChart(e.target.checked)}
      />
      Show chart
    </label>

    <label style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
      <input
        type="checkbox"
        checked={editorShowTable}
        onChange={(e) => setEditorShowTable(e.target.checked)}
      />
      Show table
    </label>
  </div>
</label>
<div style={{ fontSize: "0.85rem", opacity: 0.85 }}>
  Color palette
  <p style={{ fontSize: "0.75rem", opacity: 0.6, margin: "0.25rem 0" }}>
    Click colors to add/remove. Drag to reorder.
  </p>
  
  {/* Selected colors */}
  <div
    style={{
      display: "flex",
      flexWrap: "wrap",
      gap: "0.35rem",
      marginBottom: "0.5rem",
      padding: "0.5rem",
      borderRadius: "8px",
      border: "1px solid #374151",
      background: "#020617",
      minHeight: "36px",
    }}
  >
    {editorColors.map((color, idx) => (
      <div
        key={idx}
        onClick={() => {
          // Remove color on click
          setEditorColors(editorColors.filter((_, i) => i !== idx));
        }}
        style={{
          width: "28px",
          height: "28px",
          borderRadius: "6px",
          backgroundColor: color,
          cursor: "pointer",
          border: "2px solid rgba(255,255,255,0.3)",
          position: "relative",
        }}
        title={`Click to remove ${availableColors.find(c => c.value === color)?.label || color}`}
      >
        <span
          style={{
            position: "absolute",
            top: "-6px",
            right: "-6px",
            width: "14px",
            height: "14px",
            borderRadius: "50%",
            backgroundColor: "#ef4444",
            color: "white",
            fontSize: "10px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            opacity: 0.8,
          }}
        >
          ×
        </span>
      </div>
    ))}
    {editorColors.length === 0 && (
      <span style={{ fontSize: "0.75rem", opacity: 0.5 }}>No colors selected</span>
    )}
  </div>
  
  {/* Available colors to add */}
  <div
    style={{
      display: "flex",
      flexWrap: "wrap",
      gap: "0.35rem",
    }}
  >
    {availableColors.map((colorOpt) => {
      const isSelected = editorColors.includes(colorOpt.value);
      return (
        <div
          key={colorOpt.value}
          onClick={() => {
            if (!isSelected) {
              setEditorColors([...editorColors, colorOpt.value]);
            }
          }}
          style={{
            width: "28px",
            height: "28px",
            borderRadius: "6px",
            backgroundColor: colorOpt.value,
            cursor: isSelected ? "default" : "pointer",
            border: "2px solid rgba(255,255,255,0.2)",
            opacity: isSelected ? 0.3 : 1,
          }}
          title={isSelected ? `${colorOpt.label} (already added)` : `Add ${colorOpt.label}`}
        />
      );
    })}
  </div>
</div>
<label style={{ fontSize: "0.85rem", opacity: 0.85 }}>
  Number Format
  <select
    value={editorFormat}
    onChange={(e) => setEditorFormat(e.target.value)}
    style={{
      marginTop: "0.25rem",
      width: "100%",
      padding: "0.4rem 0.6rem",
      borderRadius: "8px",
      border: "1px solid #374151",
      background: "#020617",
      color: "#e5e7eb",
      fontSize: "0.9rem",
    }}
  >
    <option value="number">Number</option>
    <option value="percent">Percent</option>
    <option value="currency">Currency</option>
  </select>
</label>

            {/* Font Styling Section */}
            <div
              style={{
                marginTop: "0.75rem",
                paddingTop: "0.75rem",
                borderTop: "1px solid #1f2937",
              }}
            >
              <div style={{ fontSize: "0.9rem", marginBottom: "0.5rem", opacity: 0.85 }}>
                Font Styling
              </div>

              <label style={{ fontSize: "0.85rem", opacity: 0.85, display: "block", marginBottom: "0.5rem" }}>
                Font Family
                <select
                  value={editorFontFamily}
                  onChange={(e) => setEditorFontFamily(e.target.value)}
                  style={{
                    marginTop: "0.25rem",
                    width: "100%",
                    padding: "0.3rem 0.5rem",
                    borderRadius: "8px",
                    border: "1px solid #374151",
                    background: "#020617",
                    color: "#e5e7eb",
                    fontSize: "0.85rem",
                  }}
                >
                  <option value="system-ui">System UI</option>
                  <option value="Arial">Arial</option>
                  <option value="Helvetica">Helvetica</option>
                  <option value="Times New Roman">Times New Roman</option>
                  <option value="Georgia">Georgia</option>
                  <option value="Courier New">Courier New</option>
                  <option value="Verdana">Verdana</option>
                  <option value="Trebuchet MS">Trebuchet MS</option>
                </select>
              </label>

              <div style={{ display: "flex", gap: "0.5rem", marginBottom: "0.5rem" }}>
                <label style={{ fontSize: "0.85rem", opacity: 0.85, flex: 1 }}>
                  Font Size
                  <input
                    type="number"
                    value={editorFontSize}
                    onChange={(e) => setEditorFontSize(Number(e.target.value))}
                    min="8"
                    max="32"
                    style={{
                      marginTop: "0.25rem",
                      width: "100%",
                      padding: "0.3rem 0.5rem",
                      borderRadius: "8px",
                      border: "1px solid #374151",
                      background: "#020617",
                      color: "#e5e7eb",
                      fontSize: "0.85rem",
                    }}
                  />
                </label>

                <label style={{ fontSize: "0.85rem", opacity: 0.85, flex: 1 }}>
                  Color
                  <input
                    type="color"
                    value={editorFontColor}
                    onChange={(e) => setEditorFontColor(e.target.value)}
                    style={{
                      marginTop: "0.25rem",
                      width: "100%",
                      height: "32px",
                      borderRadius: "8px",
                      border: "1px solid #374151",
                      background: "#020617",
                      cursor: "pointer",
                    }}
                  />
                </label>
              </div>

              <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
                <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.85rem" }}>
                  <input
                    type="checkbox"
                    checked={editorFontBold}
                    onChange={(e) => setEditorFontBold(e.target.checked)}
                  />
                  <strong>Bold</strong>
                </label>

                <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.85rem" }}>
                  <input
                    type="checkbox"
                    checked={editorFontItalic}
                    onChange={(e) => setEditorFontItalic(e.target.checked)}
                  />
                  <em>Italic</em>
                </label>

                <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.85rem" }}>
                  <input
                    type="checkbox"
                    checked={editorFontUnderline}
                    onChange={(e) => setEditorFontUnderline(e.target.checked)}
                  />
                  <u>Underline</u>
                </label>
              </div>
            </div>

            {/* Axis & Legend Settings Section */}
            <div
              style={{
                marginTop: "0.75rem",
                paddingTop: "0.75rem",
                borderTop: "1px solid #1f2937",
              }}
            >
              <div style={{ fontSize: "0.9rem", marginBottom: "0.5rem", opacity: 0.85 }}>
                Chart Options
              </div>

              <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.85rem", marginBottom: "0.5rem" }}>
                <input
                  type="checkbox"
                  checked={editorShowLegend}
                  onChange={(e) => setEditorShowLegend(e.target.checked)}
                />
                Show Legend
              </label>

              {editorShowLegend && (
                <label style={{ fontSize: "0.85rem", opacity: 0.85, display: "block", marginBottom: "0.5rem" }}>
                  Legend Position
                  <select
                    value={editorLegendPosition}
                    onChange={(e) => setEditorLegendPosition(e.target.value)}
                    style={{
                      marginTop: "0.25rem",
                      width: "100%",
                      padding: "0.3rem 0.5rem",
                      borderRadius: "8px",
                      border: "1px solid #374151",
                      background: "#020617",
                      color: "#e5e7eb",
                      fontSize: "0.85rem",
                    }}
                  >
                    <option value="top">Top</option>
                    <option value="bottom">Bottom</option>
                    <option value="left">Left</option>
                    <option value="right">Right</option>
                  </select>
                </label>
              )}

              <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.85rem", marginBottom: "0.5rem" }}>
                <input
                  type="checkbox"
                  checked={editorShowAxisLabels}
                  onChange={(e) => setEditorShowAxisLabels(e.target.checked)}
                />
                Show Axis Labels
              </label>

              <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.85rem", marginBottom: "0.5rem" }}>
                <input
                  type="checkbox"
                  checked={editorShowGrid}
                  onChange={(e) => setEditorShowGrid(e.target.checked)}
                />
                Show Grid Lines
              </label>

              <label style={{ fontSize: "0.85rem", opacity: 0.85, display: "block", marginBottom: "0.5rem" }}>
                X-Axis Label
                <input
                  type="text"
                  value={editorXAxisLabel}
                  onChange={(e) => setEditorXAxisLabel(e.target.value)}
                  placeholder="e.g., Month"
                  style={{
                    marginTop: "0.25rem",
                    width: "100%",
                    padding: "0.3rem 0.5rem",
                    borderRadius: "8px",
                    border: "1px solid #374151",
                    background: "#020617",
                    color: "#e5e7eb",
                    fontSize: "0.85rem",
                  }}
                />
              </label>

              <label style={{ fontSize: "0.85rem", opacity: 0.85, display: "block" }}>
                Y-Axis Label
                <input
                  type="text"
                  value={editorYAxisLabel}
                  onChange={(e) => setEditorYAxisLabel(e.target.value)}
                  placeholder="e.g., Revenue"
                  style={{
                    marginTop: "0.25rem",
                    width: "100%",
                    padding: "0.3rem 0.5rem",
                    borderRadius: "8px",
                    border: "1px solid #374151",
                    background: "#020617",
                    color: "#e5e7eb",
                    fontSize: "0.85rem",
                  }}
                />
              </label>
            </div>

            {/* Filter Mappings Section */}
            <div
              style={{
                marginTop: "0.75rem",
                paddingTop: "0.75rem",
                borderTop: "1px solid #1f2937",
              }}
            >
              <div
                style={{
                  fontSize: "0.9rem",
                  marginBottom: "0.35rem",
                  opacity: 0.85,
                }}
              >
                Filter mappings
              </div>

              {globalFilters.length === 0 && (
                <p style={{ fontSize: "0.8rem", opacity: 0.7, margin: 0 }}>
                  No dashboard filters defined yet.
                </p>
              )}

              {globalFilters.map((f) => {
                const mapping =
                  editorFilterMappings.find((m) => m.filterColumn === f.column) || {};
                const value = mapping.widgetColumn || f.column || "";

                return (
                  <div
                    key={f.id}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "0.2rem",
                      marginBottom: "0.6rem",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "0.8rem",
                        opacity: 0.8,
                      }}
                    >
                      Dashboard filter <code style={{ background: "#1f2937", padding: "0.1rem 0.3rem", borderRadius: "4px" }}>{f.column}</code> → widget field:
                    </div>
                    <input
                      className="react-grid-no-drag"
                      type="text"
                      value={value}
                      onChange={(e) => {
                        const newVal = e.target.value;
                        setEditorFilterMappings((prev) => {
                          const existingIndex = prev.findIndex(
                            (m) => m.filterColumn === f.column
                          );
                          if (existingIndex === -1) {
                            return [
                              ...prev,
                              { filterColumn: f.column, widgetColumn: newVal },
                            ];
                          }
                          const next = [...prev];
                          next[existingIndex] = {
                            ...next[existingIndex],
                            widgetColumn: newVal,
                          };
                          return next;
                        });
                      }}
                      placeholder={`Widget column (default: ${f.column})`}
                      style={{
                        padding: "0.3rem 0.6rem",
                        borderRadius: "8px",
                        border: "1px solid #374151",
                        background: "#020617",
                        color: "#e5e7eb",
                        fontSize: "0.85rem",
                      }}
                    />
                  </div>
                );
              })}
            </div>


            {editorError && (
              <p style={{ color: "#fca5a5", fontSize: "0.85rem" }}>
                {editorError}
              </p>
            )}

            <div
              style={{
                marginTop: "auto",
                display: "flex",
                gap: "0.5rem",
                justifyContent: "flex-end",
              }}
            >
              <button
                onClick={closeEditor}
                disabled={editorSaving}
                style={{
                  padding: "0.4rem 0.8rem",
                  borderRadius: "999px",
                  border: "1px solid #374151",
                  background: "#020617",
                  color: "#e5e7eb",
                  fontSize: "0.85rem",
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                onClick={saveEditor}
                disabled={editorSaving}
                style={{
                  padding: "0.4rem 0.9rem",
                  borderRadius: "999px",
                  border: "none",
                  backgroundColor: "#22c55e",
                  color: "white",
                  fontSize: "0.85rem",
                  fontWeight: 500,
                  cursor: "pointer",
                  opacity: editorSaving ? 0.8 : 1,
                }}
              >
                {editorSaving ? "Saving…" : "Save changes"}
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
