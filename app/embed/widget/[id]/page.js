"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, Suspense, use } from "react";
import { useSearchParams } from "next/navigation";
import {
  buildChartOption,
  extractKpi,
  CHART_TYPE_LABELS,
} from "../../../../lib/charting";

const ReactECharts = dynamic(() => import("echarts-for-react"), { ssr: false });

const API_BASE = "http://127.0.0.1:8000";

function EmbedWidgetContent({ widgetId }) {
  const searchParams = useSearchParams();
  
  // Extract parameters
  const token = searchParams.get("token");
  const hideTitle = searchParams.get("hideTitle") === "true";
  const autoRefresh = parseInt(searchParams.get("autoRefresh") || "0", 10);

  // State
  const [widget, setWidget] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Load widget
  useEffect(() => {
    if (!widgetId) return;
    loadWidget();
  }, [widgetId, token]);

  // Auto-refresh
  useEffect(() => {
    if (autoRefresh > 0 && widget) {
      const interval = setInterval(() => {
        fetchWidgetData(widget);
      }, autoRefresh * 1000);
      return () => clearInterval(interval);
    }
  }, [autoRefresh, widget]);

  async function loadWidget() {
    setLoading(true);
    setError(null);

    try {
      const headers = { "Content-Type": "application/json" };
      if (token) {
        headers["X-Embed-Token"] = token;
      }

      const res = await fetch(`${API_BASE}/api/widgets/${widgetId}`, {
        headers,
        credentials: "include",
      });

      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          throw new Error("Access denied. Please check your embed token.");
        }
        throw new Error("Failed to load widget");
      }

      const widgetData = await res.json();
      setWidget(widgetData);
      await fetchWidgetData(widgetData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function fetchWidgetData(w) {
    const baseVisual = w.visual_json;
    const dataSourceId = w.data_source_id;

    if (!baseVisual || !dataSourceId) {
      setError("Widget configuration error");
      return;
    }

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
        
        const queryResult = data.result || (data.columns ? { columns: data.columns, rows: data.rows } : null);
        setResult(queryResult);
        return;
      }

      // Visual query mode
      const resp = await fetch(`${API_BASE}/api/visual-query/preview`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          ...(token ? { "X-Embed-Token": token } : {}),
        },
        credentials: "include",
        body: JSON.stringify({ data_source_id: dataSourceId, visual: baseVisual }),
      });

      if (!resp.ok) throw new Error("Query failed");
      const data = await resp.json();
      setResult(data.result || null);
    } catch (err) {
      setError(err.message);
    }
  }

  // Loading state
  if (loading) {
    return (
      <div className="embed-widget-page embed-center">
        <div className="embed-spinner" />
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="embed-widget-page embed-center embed-error-page">
        <div className="embed-error-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="32" height="32">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 8v4M12 16h.01" />
          </svg>
        </div>
        <p>{error}</p>
      </div>
    );
  }

  if (!widget) return null;

  const chartType = widget.chart_type || "bar";
  const chartOpt = buildChartOption(result, chartType);
  const kpiData = chartType === "kpi" ? extractKpi(result) : null;
  const cfg = widget.config_json || {};
  const palette = cfg.colors?.length > 0 ? cfg.colors : ["#3b82f6", "#22c55e", "#f97316", "#a855f7", "#eab308", "#64748b"];

  return (
    <div className="embed-widget-page">
      {!hideTitle && (
        <div className="embed-widget-standalone-header">
          <span className="embed-widget-title">{widget.title}</span>
          <span className="embed-widget-type">{CHART_TYPE_LABELS[chartType] || chartType}</span>
        </div>
      )}

      <div className="embed-widget-standalone-body">
        {!result && <div className="embed-loading">No data</div>}

        {result && (
          <>
            {chartType === "kpi" && kpiData && (
              <div className="embed-kpi embed-kpi-large">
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

            {chartType === "table" && result.columns && result.rows && (
              <div className="embed-table-container">
                <table className="embed-table">
                  <thead>
                    <tr>
                      {result.columns.map((c) => (
                        <th key={c}>{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.rows.slice(0, 50).map((row, i) => (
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

function EmbedWidgetWrapper({ params }) {
  // Unwrap params - handle both Promise (Next.js 15+) and direct object
  const resolvedParams = typeof params?.then === "function" ? use(params) : params;
  const widgetId = resolvedParams?.id ? Number(resolvedParams.id) : null;

  if (!widgetId) {
    return (
      <div className="embed-widget-page embed-center">
        <div className="embed-error">Invalid widget ID</div>
      </div>
    );
  }

  return <EmbedWidgetContent widgetId={widgetId} />;
}

export default function EmbedWidgetPage({ params }) {
  return (
    <Suspense fallback={<div className="embed-widget-page embed-center"><div className="embed-spinner" /></div>}>
      <EmbedWidgetWrapper params={params} />
    </Suspense>
  );
}
