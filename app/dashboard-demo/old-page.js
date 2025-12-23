"use client";

import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Responsive, WidthProvider } from "react-grid-layout";
import { buildChartOption, extractKpi } from "../../lib/charting";


const ReactECharts = dynamic(() => import("echarts-for-react"), { ssr: false });
const ResponsiveGridLayout = WidthProvider(Responsive);


export default function DashboardDemo() {
  const [widgets, setWidgets] = useState([]);
  const [loadingWidgets, setLoadingWidgets] = useState(false);
  const [widgetsError, setWidgetsError] = useState(null);

  const [widgetResults, setWidgetResults] = useState({}); // { [id]: { loading, error, result } }

  // layouts for all breakpoints; we mainly care about "lg" now
  const [layouts, setLayouts] = useState({ lg: [] });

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

  async function fetchWidgetData(widget) {
    const id = widget.id;
    const visual = widget.visual_json;
    const dataSourceId = widget.data_source_id;

    if (!visual || !dataSourceId) {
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

  useEffect(() => {
    loadWidgets();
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

  function renderWidgetCard(widget) {
    const state = widgetResults[widget.id] || {
      loading: false,
      error: null,
      result: null,
    };
    const chartType = widget.chart_type || "bar";
    const chartOpt = buildChartOption(state.result, chartType);
    const kpiData = chartType === "kpi" ? extractKpi(state.result) : null;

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
            alignItems: "baseline",
            gap: "0.5rem",
          }}
        >
          <h3 style={{ fontSize: "1rem", fontWeight: 600, margin: 0 }}>
            {widget.title}
          </h3>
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
        </div>
        {widget.description && (
          <p
            style={{
              fontSize: "0.8rem",
              opacity: 0.75,
              margin: 0,
            }}
          >
            {widget.description}
          </p>
        )}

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
                <div style={{ fontSize: "0.85rem", opacity: 0.7, marginBottom: "0.5rem" }}>
                  {kpiData.label}
                </div>
                <div style={{ fontSize: "2.5rem", fontWeight: "700", color: "#3b82f6" }}>
                  {kpiData.value.toLocaleString()}
                </div>
              </div>
            )}

            {/* ECharts Display (bar, line, pie, gauge) */}
            {chartOpt && chartType !== "table" && chartType !== "kpi" && (
              <div
                style={{
                  marginTop: "0.25rem",
                  marginBottom: "0.5rem",
                  flex: "1 1 auto",
                  minHeight: "100px",
                }}
              >
                <ReactECharts option={chartOpt} style={{ height: "100%" }} />
              </div>
            )}

            {/* Table Display - show for table type or as additional info for other types */}
            {state.result.columns && state.result.rows && (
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
              draggableCancel=".react-grid-no-drag" // if we want to disable drag inside some elements later
            >
              {widgets.map((w) => (
                <div key={String(w.id)}>
                  {renderWidgetCard(w)}
                </div>
              ))}
            </ResponsiveGridLayout>
          </div>
        )}
      </div>
    </main>
  );
}
