"use client";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { buildChartOption, extractKpi, SUPPORTED_CHART_TYPES, CHART_TYPE_LABELS, CHART_TYPE_ICONS } from "../lib/charting";
import { useEffect, useState, Suspense } from "react";
import Layout, { StatusBadge, Icons } from "../components/Layout";

// Dynamic import for Schema Canvas V2 (uses React Flow which needs client-side only)
const SchemaCanvas = dynamic(() => import("../components/SchemaCanvasV2"), { ssr: false });
import { useAuth } from "../contexts/AuthContext";

// dynamic import so ECharts only runs on client
const ReactECharts = dynamic(() => import("echarts-for-react"), { ssr: false });

export default function Home() {
  return (
    <Suspense fallback={<div style={{ minHeight: "100vh", backgroundColor: "var(--bg-primary)" }} />}>
      <HomeContent />
    </Suspense>
  );
}

function HomeContent() {
  // ----- Auth context for RBAC -----
  const { user } = useAuth();
  
  // ----- Edit mode (from dashboard) -----
  const searchParams = useSearchParams();
  const editWidgetId = searchParams.get("editWidget");
  const editDashboardId = searchParams.get("dashboardId");
  
  // ----- Access denied state -----
  const [accessDenied, setAccessDenied] = useState(false);
  const [accessDeniedMessage, setAccessDeniedMessage] = useState("");

  // ----- Query runner state (saved queries) -----
  const [queryIdInput, setQueryIdInput] = useState("");
  const [jobState, setJobState] = useState(null);
  const [jobResult, setJobResult] = useState(null);
  const [jobError, setJobError] = useState(null);
  const [jobLoading, setJobLoading] = useState(false);

  // ----- Saved queries list -----
  const [queries, setQueries] = useState([]);
  const [queriesLoading, setQueriesLoading] = useState(false);
  const [queriesError, setQueriesError] = useState(null);

  // ----- Data sources (dynamic) -----
  const [dataSources, setDataSources] = useState([]);
  const [dsLoading, setDsLoading] = useState(false);
  const [dsError, setDsError] = useState(null);
  const [selectedDsId, setSelectedDsId] = useState(null);

  // ----- Dashboards (for saving widgets) -----
  const [dashboards, setDashboards] = useState([]);
  const [dashboardsLoading, setDashboardsLoading] = useState(false);
  const [dashboardsError, setDashboardsError] = useState(null);
  const [selectedDashboardId, setSelectedDashboardId] = useState(null);

  // ----- Schema introspection (tables & columns) -----
  const [tables, setTables] = useState([]);
  const [tablesLoading, setTablesLoading] = useState(false);
  const [tablesError, setTablesError] = useState(null);
  const [selectedTable, setSelectedTable] = useState("");
  const [tableColumns, setTableColumns] = useState([]);
  const [columnsLoading, setColumnsLoading] = useState(false);
  const [columnsError, setColumnsError] = useState(null);
  
  // ----- Trino multi-catalog support -----
  const [isTrinoDataSource, setIsTrinoDataSource] = useState(false);
  const [trinoCatalogs, setTrinoCatalogs] = useState([]);
  const [allTrinoTables, setAllTrinoTables] = useState([]); // Tables from all catalogs

  // ----- Visual Query Builder state -----
  const [vqTable, setVqTable] = useState("");
  const [vqColumns, setVqColumns] = useState("");
  const [vqFilterColumn, setVqFilterColumn] = useState("");
  const [vqFilterOp, setVqFilterOp] = useState("=");
  const [vqFilterValue, setVqFilterValue] = useState("");
  const [vqLimit, setVqLimit] = useState("100");
  const [vqSql, setVqSql] = useState("");
  const [vqLoading, setVqLoading] = useState(false);
  const [vqError, setVqError] = useState(null);

  // ----- Aggregation / Group by -----
  const [vqAggFunc, setVqAggFunc] = useState("");
  const [vqAggColumn, setVqAggColumn] = useState("");
  const [vqGroupBy, setVqGroupBy] = useState("");

  // ----- Order By (multiple) -----
  const [vqOrderBy, setVqOrderBy] = useState("");
  const [vqOrderDir, setVqOrderDir] = useState("DESC");
  const [vqOrderBys, setVqOrderBys] = useState([]);
  // Order structure: { id, column, direction: "ASC" | "DESC" }

  // ----- Multiple Filters -----
  const [vqFilters, setVqFilters] = useState([]);
  // Filter structure: { id, column, operator, value, logic: "AND" | "OR" }

  // ----- JOINs -----
  const [vqJoins, setVqJoins] = useState([]);
  // Join structure: { id, type: "INNER"|"LEFT"|"RIGHT"|"FULL", table, on: { leftCol, rightCol } }

  // ----- Multiple Aggregations -----
  const [vqAggregations, setVqAggregations] = useState([]);
  // Aggregation structure: { id, func, column, alias }

  // ----- HAVING clause -----
  const [vqHaving, setVqHaving] = useState([]);
  // Having structure: { id, column, operator, value, logic }

  // ----- DISTINCT -----
  const [vqDistinct, setVqDistinct] = useState(false);

  // ----- Chart type (for preview & widget) -----
  const [chartType, setChartType] = useState("bar");
  const [showChartGallery, setShowChartGallery] = useState(false);

  // ----- Query Mode: "visual" or "sql" -----
  const [queryMode, setQueryMode] = useState("visual");
  const [sqlQuery, setSqlQuery] = useState("");
  const [sqlDataSourceId, setSqlDataSourceId] = useState("");

  // ----- Save-as-widget UI state -----
  const [widgetTitle, setWidgetTitle] = useState("");
  const [widgetDescription, setWidgetDescription] = useState("");
  const [widgetSaving, setWidgetSaving] = useState(false);
  const [widgetSaveError, setWidgetSaveError] = useState(null);
  const [widgetSaveSuccess, setWidgetSaveSuccess] = useState(null);
  
  // ----- Save Query state -----
  const [showSaveQueryModal, setShowSaveQueryModal] = useState(false);
  const [saveQueryName, setSaveQueryName] = useState("");
  const [saveQueryLoading, setSaveQueryLoading] = useState(false);
  const [saveQueryError, setSaveQueryError] = useState(null);

  // Chart option derived from jobResult
  const chartOption = buildChartOption(jobResult, chartType);

  // Helper function to get chart descriptions
  function getChartDescription(type) {
    const descriptions = {
      bar: "Compare values across categories with vertical bars",
      line: "Show trends over time with connected data points",
      area: "Display cumulative trends with filled regions",
      pie: "Show proportions as slices of a circle",
      donut: "Like pie chart but with a center hole for labels",
      table: "Display raw data in rows and columns",
      kpi: "Highlight a single key metric prominently",
      gauge: "Show progress or performance as a dial",
      stacked_bar: "Compare multiple series stacked vertically",
      stacked_area: "Show cumulative trends with multiple series",
      scatter: "Reveal correlations between two variables",
      bubble: "Show 3 dimensions: category, value, and size",
      radar: "Compare multiple dimensions in a web pattern",
      funnel: "Visualize conversion rates and process flows",
      treemap: "Show hierarchies as nested rectangles",
      sunburst: "Display hierarchies in a radial layout",
      heatmap: "Show data density with color intensity",
      bar_line: "Combine bar and line for dual metrics",
      map: "Visualize data by latitude/longitude coordinates",
      calendar: "Show daily activity patterns over time",
      gantt: "Plan projects with task timelines and durations",
    };
    return descriptions[type] || "A powerful visualization option";
  }

  // -- Load all saved queries --
  async function loadQueries() {
    setQueriesLoading(true);
    setQueriesError(null);
    try {
      const res = await fetch("http://127.0.0.1:8000/api/queries");
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Backend error (${res.status}): ${text}`);
      }
      const data = await res.json();
      setQueries(data);
    } catch (err) {
      setQueriesError(err.message);
    } finally {
      setQueriesLoading(false);
    }
  }

  // -- Load data sources for project 1 --
  async function loadDataSources() {
    setDsLoading(true);
    setDsError(null);
    try {
      const res = await fetch("http://127.0.0.1:8000/api/projects/1/data-sources");
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Backend error (${res.status}): ${text}`);
      }
      const data = await res.json();
      setDataSources(data);
      if (data.length > 0) {
        setSelectedDsId(data[0].id);
        setSqlDataSourceId(String(data[0].id)); // Also set for SQL editor
      }
    } catch (err) {
      setDsError(err.message);
    } finally {
      setDsLoading(false);
    }
  }

  // -- Load dashboards for project 1 --
  async function loadDashboards() {
    setDashboardsLoading(true);
    setDashboardsError(null);
    try {
      const res = await fetch("http://127.0.0.1:8000/api/projects/1/dashboards");
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Backend error (${res.status}): ${text}`);
      }
      const data = await res.json();
      const dashboardList = data.dashboards || data;
      
      // Filter to only show dashboards user can edit (for saving widgets)
      // Backend should already filter this, but we double-check on frontend
      const editableDashboards = dashboardList.filter((d) => {
        // If effectivePermissions exists, check canEdit
        if (d.effectivePermissions) {
          return d.effectivePermissions.canEdit !== false;
        }
        // If no permissions info, allow (backend hasn't implemented RBAC yet)
        return true;
      });
      
      setDashboards(editableDashboards);
      if (editableDashboards.length > 0) {
        setSelectedDashboardId(editableDashboards[0].id);
      }
    } catch (err) {
      setDashboardsError(err.message);
    } finally {
      setDashboardsLoading(false);
    }
  }

  // -- Load tables for selected data source --
  async function loadTablesForDs(dsId) {
    if (!dsId) {
      setTables([]);
      setSelectedTable("");
      setTableColumns([]);
      setIsTrinoDataSource(false);
      setTrinoCatalogs([]);
      setAllTrinoTables([]);
      return;
    }
    setTablesLoading(true);
    setTablesError(null);
    
    // Check if this is a Trino data source
    const selectedDs = dataSources.find((ds) => ds.id === parseInt(dsId));
    const isTrino = selectedDs?.engine?.toLowerCase() === "trino";
    setIsTrinoDataSource(isTrino);
    
    try {
      // Load tables for the selected data source
      const res = await fetch(`http://127.0.0.1:8000/api/data-sources/${dsId}/tables`);
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Backend error (${res.status}): ${text}`);
      }
      const data = await res.json();
      setTables(data);
      
      // If Trino, also load tables from ALL catalogs for cross-catalog JOINs
      if (isTrino) {
        await loadTrinoAllCatalogs();
      } else {
        setTrinoCatalogs([]);
        setAllTrinoTables([]);
      }
    } catch (err) {
      setTablesError(err.message);
    } finally {
      setTablesLoading(false);
    }
  }
  
  // -- Load all Trino catalogs and their tables --
  async function loadTrinoAllCatalogs() {
    try {
      const res = await fetch("http://127.0.0.1:8000/api/trino/catalogs");
      if (!res.ok) return;
      
      const data = await res.json();
      const catalogs = data.catalogs || [];
      setTrinoCatalogs(catalogs);
      
      // Build a flat list of all tables with their full paths
      const allTables = [];
      for (const catalog of catalogs) {
        const catalogName = catalog.name;
        // For each catalog, we assume "public" schema. We could expand this later.
        // Tables will be shown as "catalog.public.tablename"
        if (catalog.schemas && catalog.schemas.includes("public")) {
          try {
            // Fetch tables for this catalog
            const tablesRes = await fetch(
              `http://127.0.0.1:8000/api/trino/catalogs/${catalogName}/schemas/public/tables`
            );
            if (tablesRes.ok) {
              const tablesData = await tablesRes.json();
              const tableList = tablesData.tables || tablesData || [];
              tableList.forEach((t) => {
                const tableName = typeof t === "string" ? t : t.name;
                allTables.push({
                  catalog: catalogName,
                  schema: "public",
                  table: tableName,
                  fullName: `${catalogName}.public.${tableName}`,
                  displayName: `${catalogName} / ${tableName}`,
                });
              });
            }
          } catch (e) {
            console.log(`Could not load tables for catalog ${catalogName}:`, e);
          }
        }
      }
      setAllTrinoTables(allTables);
    } catch (err) {
      console.log("Could not load Trino catalogs:", err);
    }
  }

  // -- Load columns for a table --
  async function loadColumnsForTable(dsId, tableName) {
    setColumnsLoading(true);
    setColumnsError(null);
    try {
      const res = await fetch(`http://127.0.0.1:8000/api/data-sources/${dsId}/tables/${tableName}/columns`);
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Backend error (${res.status}): ${text}`);
      }
      const data = await res.json();
      setTableColumns(data);
    } catch (err) {
      setColumnsError(err.message);
      setTableColumns([]);
    } finally {
      setColumnsLoading(false);
    }
  }

  // Load data on mount
  useEffect(() => {
    loadQueries();
    loadDataSources();
    loadDashboards();
  }, []);

  // When selected data source changes, load its tables
  useEffect(() => {
    if (selectedDsId != null) {
      loadTablesForDs(selectedDsId);
      setSelectedTable("");
      setTableColumns([]);
      setVqTable("");
      setVqColumns("");
      setVqFilterColumn("");
      setVqFilterValue("");
      setVqFilters([]);
      setVqJoins([]);
      setVqAggFunc("");
      setVqAggColumn("");
      setVqAggregations([]);
      setVqGroupBy("");
      setVqHaving([]);
      setVqOrderBy("");
      setVqOrderDir("DESC");
      setVqOrderBys([]);
      setVqDistinct(false);
      setVqSql("");
      setJobResult(null);
    }
  }, [selectedDsId]);

  // If edit mode, fetch widget data
  useEffect(() => {
    if (!editWidgetId) return;

    fetch(`http://127.0.0.1:8000/api/widgets/${editWidgetId}`)
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load widget " + editWidgetId);
        return res.json();
      })
      .then((w) => {
        const v = w.visual_json || {};
        setSelectedDsId(w.data_source_id);

        setTimeout(() => {
          setVqTable(v.table || "");
          setVqColumns((v.columns || []).join(","));
          setVqDistinct(v.distinct || false);
          
          // Load JOINs
          if (v.joins && v.joins.length > 0) {
            const loadedJoins = v.joins.map((j, idx) => ({
              id: Date.now() + idx,
              type: j.type || "INNER",
              table: j.table || "",
              leftCol: j.on?.left || "",
              rightCol: j.on?.right || "",
            }));
            setVqJoins(loadedJoins);
          }
          
          // Load filters - new multi-filter format
          if (v.filters && v.filters.length > 0) {
            const loadedFilters = v.filters.map((f, idx) => ({
              id: Date.now() + idx + 1000,
              column: f.column || "",
              operator: f.operator || "=",
              value: f.value !== undefined && f.value !== null ? String(f.value) : "",
              logic: f.logic || "AND",
            }));
            setVqFilters(loadedFilters);
          }
          
          // Load aggregations (multiple)
          if (v.aggregations && v.aggregations.length > 0) {
            if (v.aggregations.length === 1) {
              // Single aggregation - use legacy fields for compatibility
              const agg = v.aggregations[0];
              setVqAggFunc(agg.type || "");
              setVqAggColumn(agg.column === "*" ? "" : agg.column || "");
            } else {
              // Multiple aggregations
              const loadedAggs = v.aggregations.map((a, idx) => ({
                id: Date.now() + idx + 2000,
                func: a.type?.toUpperCase() || "",
                column: a.column === "*" ? "" : a.column || "",
                alias: a.as || "",
              }));
              setVqAggregations(loadedAggs);
            }
          }
          
          setVqGroupBy((v.group_by || []).join(","));
          
          // Load HAVING
          if (v.having && v.having.length > 0) {
            const loadedHaving = v.having.map((h, idx) => ({
              id: Date.now() + idx + 3000,
              column: h.column || "",
              operator: h.operator || ">",
              value: h.value !== undefined && h.value !== null ? String(h.value) : "",
              logic: h.logic || "AND",
            }));
            setVqHaving(loadedHaving);
          }
          
          // Load order by (multiple)
          if (v.order_by && v.order_by.length > 0) {
            if (v.order_by.length === 1) {
              // Single order - use legacy fields
              setVqOrderBy(v.order_by[0].column || "");
              setVqOrderDir(v.order_by[0].direction || "DESC");
            } else {
              // Multiple orders
              const loadedOrders = v.order_by.map((o, idx) => ({
                id: Date.now() + idx + 4000,
                column: o.column || "",
                direction: o.direction || "DESC",
              }));
              setVqOrderBys(loadedOrders);
            }
          }
          
          setVqLimit(v.limit ? String(v.limit) : "100");
          setChartType(w.chart_type || "bar");
        }, 100);
      })
      .catch((err) => {
        console.error("Failed to load widget for edit:", err);
      });
  }, [editWidgetId]);

  // -- Run query async via Flask API --
  async function runQueryAsync() {
    const qid = queryIdInput.trim();
    if (!qid) {
      setJobError("Please enter a query ID.");
      return;
    }

    setJobLoading(true);
    setJobState("QUEUING");
    setJobResult(null);
    setJobError(null);

    try {
      const resp = await fetch(`http://127.0.0.1:8000/api/queries/${qid}/run-async`, { method: "POST" });
      if (!resp.ok) {
        const text = await resp.text();
        throw new Error(`Backend error (${resp.status}): ${text}`);
      }
      const data = await resp.json();
      await pollJob(data.task_id);
    } catch (err) {
      setJobError(err.message);
      setJobState("FAILURE");
    } finally {
      setJobLoading(false);
    }
  }

  async function pollJob(taskId) {
    let done = false;
    while (!done) {
      const resp = await fetch(`http://127.0.0.1:8000/api/jobs/${taskId}`);
      if (!resp.ok) {
        const text = await resp.text();
        throw new Error(`Job status error (${resp.status}): ${text}`);
      }
      const data = await resp.json();
      setJobState(data.state);
      if (data.state === "PENDING" || data.state === "STARTED") {
        await new Promise((res) => setTimeout(res, 800));
      } else if (data.state === "SUCCESS") {
        setJobResult(data.result || null);
        done = true;
      } else if (data.state === "FAILURE") {
        setJobError(data.error || "Unknown error");
        done = true;
      } else {
        setJobError(`Unexpected state: ${data.state}`);
        done = true;
      }
    }
  }

  // -- Build visual JSON from state --
  function buildVisualFromState() {
    if (!selectedDsId) throw new Error("Please select a data source.");
    const visual = {};
    const tableName = (vqTable.trim() || selectedTable || "").trim();
    if (!tableName) throw new Error("Please choose a table.");
    visual.table = tableName;

    // DISTINCT
    if (vqDistinct) {
      visual.distinct = true;
    }

    // Columns
    if (vqColumns.trim()) {
      const cols = vqColumns.split(",").map((c) => c.trim()).filter(Boolean);
      if (cols.length > 0) visual.columns = cols;
    }

    // JOINs
    if (vqJoins && vqJoins.length > 0) {
      const joins = vqJoins
        .filter((j) => j.table && j.leftCol && j.rightCol)
        .map((j) => ({
          type: j.type || "INNER",
          table: j.table.trim(),
          on: {
            left: j.leftCol.trim(),
            right: j.rightCol.trim(),
          },
        }));
      if (joins.length > 0) visual.joins = joins;
    }

    // Build filters from multiple filters array OR legacy single filter
    const filters = [];
    
    // Check new multi-filter array first
    if (vqFilters && vqFilters.length > 0) {
      vqFilters.forEach((f) => {
        if (f.column) {
          // Handle IS NULL / IS NOT NULL operators that don't need a value
          if (["IS NULL", "IS NOT NULL"].includes(f.operator)) {
            filters.push({
              column: f.column.trim(),
              operator: f.operator,
              logic: f.logic || "AND",
            });
          } else if (f.value !== undefined && f.value !== "") {
            filters.push({
              column: f.column.trim(),
              operator: f.operator || "=",
              value: f.value,
              logic: f.logic || "AND",
            });
          }
        }
      });
    }
    // Fallback to legacy single filter
    else if (vqFilterColumn.trim() && vqFilterValue.trim()) {
      filters.push({ column: vqFilterColumn.trim(), operator: vqFilterOp || "=", value: vqFilterValue });
    }
    
    if (filters.length > 0) visual.filters = filters;

    // Multiple Aggregations (new) or single aggregation (legacy)
    if (vqAggregations && vqAggregations.length > 0) {
      const aggs = vqAggregations
        .filter((a) => a.func)
        .map((a) => ({
          type: a.func.toLowerCase(),
          column: a.column?.trim() || "*",
          as: a.alias?.trim() || `${a.func.toLowerCase()}_${(a.column || "all").replace(/[^a-zA-Z0-9_]/g, "")}`,
        }));
      if (aggs.length > 0) visual.aggregations = aggs;
    } else if (vqAggFunc) {
      // Legacy single aggregation
      const col = vqAggColumn.trim() || "*";
      const aliasBase = vqAggFunc.toLowerCase();
      const alias = col === "*" ? `${aliasBase}_rows` : `${aliasBase}_${col.replace(/[^a-zA-Z0-9_]/g, "")}`;
      visual.aggregations = [{ type: vqAggFunc.toLowerCase(), column: col === "*" ? "*" : col, as: alias }];
    }

    // Group By
    if (vqGroupBy.trim()) {
      const groups = vqGroupBy.split(",").map((g) => g.trim()).filter(Boolean);
      if (groups.length > 0) visual.group_by = groups;
    }

    // HAVING clause
    if (vqHaving && vqHaving.length > 0) {
      const having = vqHaving
        .filter((h) => h.column && h.value !== undefined && h.value !== "")
        .map((h) => ({
          column: h.column.trim(),
          operator: h.operator || ">",
          value: h.value,
          logic: h.logic || "AND",
        }));
      if (having.length > 0) visual.having = having;
    }

    // ORDER BY (multiple or single)
    if (vqOrderBys && vqOrderBys.length > 0) {
      const orders = vqOrderBys
        .filter((o) => o.column)
        .map((o) => ({
          column: o.column.trim(),
          direction: o.direction || "DESC",
        }));
      if (orders.length > 0) visual.order_by = orders;
    } else if (vqOrderBy.trim()) {
      // Legacy single order by
      visual.order_by = [{ column: vqOrderBy.trim(), direction: vqOrderDir || "DESC" }];
    }

    // Limit
    const nLimit = parseInt(vqLimit, 10);
    if (!Number.isNaN(nLimit) && nLimit > 0) visual.limit = nLimit;

    return visual;
  }

  // -- Run visual query preview --
  async function runVisualPreview() {
    setVqLoading(true);
    setVqError(null);
    setVqSql("");
    setJobResult(null);
    setJobState("VISUAL_PREVIEW");
    setJobError(null);
    setAccessDenied(false);

    try {
      const visual = buildVisualFromState();
      const payload = { data_source_id: selectedDsId, visual };
      const resp = await fetch("http://127.0.0.1:8000/api/visual-query/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
        credentials: "include",
          body: JSON.stringify(payload),
      });
      
      // Handle RBAC: 403 means user doesn't have permission
      if (resp.status === 403) {
        setAccessDenied(true);
        setAccessDeniedMessage("You don't have permission to query this data source or table.");
        setJobState("ACCESS_DENIED");
        return;
      }

      if (!resp.ok) {
        const text = await resp.text();
        throw new Error(`Backend error (${resp.status}): ${text}`);
      }
      const data = await resp.json();
      setVqSql(data.sql || "");
      setJobResult(data.result || null);
      setJobState("VISUAL_PREVIEW_SUCCESS");
    } catch (err) {
      setVqError(err.message);
      setJobState("VISUAL_PREVIEW_ERROR");
    } finally {
      setVqLoading(false);
    }
  }

  // -- Run SQL query directly --
  async function runSqlQuery() {
    if (!sqlQuery.trim()) {
      setJobError("Please enter a SQL query.");
      return;
    }
    if (!sqlDataSourceId) {
      setJobError("Please select a data source.");
      return;
    }

    setJobLoading(true);
    setJobState("SQL_RUNNING");
    setJobResult(null);
    setJobError(null);
    setAccessDenied(false);

    try {
      const resp = await fetch("http://127.0.0.1:8000/api/sql/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ data_source_id: Number(sqlDataSourceId), sql: sqlQuery }),
      });
      
      // Handle RBAC: 403 means user doesn't have permission
      if (resp.status === 403) {
        setAccessDenied(true);
        setAccessDeniedMessage("You don't have permission to execute SQL on this data source.");
        setJobState("ACCESS_DENIED");
        return;
      }
      
      if (!resp.ok) {
        const text = await resp.text();
        throw new Error(`SQL error (${resp.status}): ${text}`);
      }
      const data = await resp.json();
      
      // Handle different response formats from backend:
      // Format 1: { result: { columns: [...], rows: [...] } }
      // Format 2: { columns: [...], rows: [...] }
      // Format 3: { data: { columns: [...], rows: [...] } }
      let result = null;
      if (data.result && data.result.columns) {
        result = data.result;
      } else if (data.columns && data.rows) {
        result = { columns: data.columns, rows: data.rows };
      } else if (data.data && data.data.columns) {
        result = data.data;
      }
      
      console.log("SQL Query Response:", data);
      console.log("Parsed Result:", result);
      
      setJobResult(result);
      setJobState("SQL_SUCCESS");
    } catch (err) {
      setJobError(err.message);
      setJobState("SQL_ERROR");
    } finally {
      setJobLoading(false);
    }
  }

  // -- Save visual query as widget --
  async function saveVisualAsWidget() {
    setWidgetSaving(true);
    setWidgetSaveError(null);
    setWidgetSaveSuccess(null);

    try {
      if (!selectedDashboardId) throw new Error("Please select a dashboard.");
      const title = widgetTitle.trim();
      if (!title) throw new Error("Please enter a widget title.");

      let payload;
      
      // Check which mode we're in: SQL, Schema, or Visual
      if (queryMode === "sql") {
        // SQL Mode: save raw SQL query
        if (!sqlQuery.trim()) throw new Error("Please enter a SQL query.");
        if (!sqlDataSourceId) throw new Error("Please select a data source.");
        
        payload = {
          title,
          description: widgetDescription || "",
          data_source_id: Number(sqlDataSourceId),
          chart_type: chartType,
          // Save the raw SQL in visual_json with a special flag
          visual_json: {
            mode: "sql",
            raw_sql: sqlQuery.trim(),
          },
          pos_x: 0,
          pos_y: 0,
          width: 4,
          height: 3,
        };
      } else if (queryMode === "schema") {
        // Schema Designer Mode: save the generated SQL
        if (!sqlQuery.trim()) throw new Error("Please build a query in the Schema Designer first.");
        if (!selectedDsId) throw new Error("Please select a data source.");
        
        payload = {
          title,
          description: widgetDescription || "",
          data_source_id: Number(selectedDsId),
          chart_type: chartType,
          // Save the generated SQL from Schema Designer
          visual_json: {
            mode: "sql",
            raw_sql: sqlQuery.trim(),
            source: "schema_designer", // Track that this came from schema designer
          },
          pos_x: 0,
          pos_y: 0,
          width: 4,
          height: 3,
        };
      } else {
        // Visual Mode: build from visual query fields
        if (!selectedDsId) throw new Error("Please select a data source.");
        const visual = buildVisualFromState();
        
        payload = {
          title,
          description: widgetDescription || "",
          data_source_id: selectedDsId,
          chart_type: chartType,
          visual_json: visual,
          pos_x: 0,
          pos_y: 0,
          width: 4,
          height: 3,
        };
      }

      const resp = await fetch(`http://127.0.0.1:8000/api/dashboards/${selectedDashboardId}/widgets`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
        credentials: "include",
          body: JSON.stringify(payload),
      });
      
      // Handle RBAC: 403 means user can't edit this dashboard
      if (resp.status === 403) {
        throw new Error("You don't have permission to add widgets to this dashboard.");
        }

      if (!resp.ok) {
        const text = await resp.text();
        throw new Error(`Widget save error (${resp.status}): ${text}`);
      }
      const data = await resp.json();
      setWidgetSaveSuccess(`Widget saved successfully (id=${data.id})`);
      setTimeout(() => {
        window.location.href = `/dashboards/${selectedDashboardId}`;
      }, 1500);
    } catch (err) {
      setWidgetSaveError(err.message);
    } finally {
      setWidgetSaving(false);
    }
  }
  
  // -- Save query to backend --
  async function saveQueryToBackend() {
    setSaveQueryLoading(true);
    setSaveQueryError(null);
    
    try {
      const name = saveQueryName.trim();
      if (!name) throw new Error("Please enter a query name.");
      
      let sql = "";
      let dsId = null;
      
      if (queryMode === "sql") {
        // SQL Editor mode
        sql = sqlQuery.trim();
        dsId = sqlDataSourceId ? Number(sqlDataSourceId) : null;
      } else if (queryMode === "schema") {
        // Schema Designer mode - SQL is stored in sqlQuery via onQueryChange
        sql = sqlQuery.trim();
        dsId = selectedDsId ? Number(selectedDsId) : null;
      } else {
        // Visual Builder mode - build SQL from visual_json
        const visual = buildVisualFromState();
        // We'll save the visual as a representation, backend can convert to SQL
        sql = `-- Visual Query\n-- Table: ${visual.table}\n-- Columns: ${visual.columns?.join(', ')}\nSELECT ${visual.columns?.join(', ') || '*'} FROM ${visual.table}`;
        dsId = selectedDsId ? Number(selectedDsId) : null;
      }
      
      if (!sql) throw new Error("No query to save. Please build or write a query first.");
      if (!dsId) throw new Error("Please select a data source.");
      
      const payload = {
        name,
        data_source_id: dsId,
        sql,
      };
      
      const resp = await fetch("http://127.0.0.1:8000/api/queries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        credentials: "include",
      });
      
      if (!resp.ok) {
        const text = await resp.text();
        throw new Error(`Error ${resp.status}: ${text}`);
      }
      
      // Success!
      setShowSaveQueryModal(false);
      setSaveQueryName("");
      
      // Refresh the queries list
      loadQueries();
      
      alert("Query saved successfully!");
    } catch (err) {
      setSaveQueryError(err.message);
    } finally {
      setSaveQueryLoading(false);
    }
  }

  // -- Save changes to existing widget --
  async function saveEditWidget() {
    if (!editWidgetId) return;
    try {
      const visual = buildVisualFromState();
      const payload = { chart_type: chartType, visual_json: visual };
      const resp = await fetch(`http://127.0.0.1:8000/api/widgets/${editWidgetId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!resp.ok) {
        const text = await resp.text();
        throw new Error(text);
      }
      const redirectDashboard = editDashboardId || "1";
      window.location.href = `/dashboards/${redirectDashboard}`;
    } catch (err) {
      alert("Error saving widget: " + err.message);
    }
  }

  // Helper: handle clicking a column
  function handleColumnClick(colName) {
    const current = vqColumns.split(",").map((c) => c.trim()).filter(Boolean);
    if (!current.includes(colName)) {
      setVqColumns([...current, colName].join(","));
    }
    if (!vqFilterColumn) setVqFilterColumn(colName);
    if (!vqGroupBy) setVqGroupBy(colName);
    if (!vqAggColumn && vqAggFunc && colName !== "*") setVqAggColumn(colName);
  }

  // Render result table
  function renderResultTable() {
    if (!jobResult || !jobResult.columns || !jobResult.rows) return null;
    const { columns, rows } = jobResult;

    return (
      <div style={{ overflowX: "auto", marginTop: "1rem" }}>
        <table className="data-table">
        <thead>
          <tr>
            {columns.map((col) => (
                <th key={col}>{col}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                  <td key={j}>{String(cell)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    );
  }

  return (
    <Layout activeSection="query-builder">
      <div className="page-header">
        <h1 className="page-title">
          {editWidgetId ? "Edit Widget Data" : "Query Builder"}
        </h1>
        <p className="page-subtitle">
          {editWidgetId
            ? "Modify the data query for your widget"
            : "Build and execute queries across your connected data sources"}
        </p>
          </div>

      {/* Main Query Builder Card */}
      <div className="card" style={{ marginBottom: "20px" }}>
        <div className="card-header">
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            {/* Data Source Selector */}
            <div style={{ minWidth: "200px" }}>
              {dsLoading ? (
                <span style={{ fontSize: "13px", color: "var(--text-secondary)" }}>Loading...</span>
              ) : dsError ? (
                <span style={{ fontSize: "13px", color: "var(--accent-red)" }}>{dsError}</span>
              ) : (
                  <select
                  className="form-select"
                value={selectedDsId ?? ""}
                  onChange={(e) => {
                    const dsId = e.target.value ? Number(e.target.value) : null;
                    setSelectedDsId(dsId);
                    setSqlDataSourceId(e.target.value || "");
                }}
              >
                {dataSources.map((ds) => (
                  <option key={ds.id} value={ds.id}>
                    {ds.name} ({ds.engine})
                  </option>
                ))}
              </select>
            )}
            </div>
            {selectedDsId && <StatusBadge status="connected" />}
          </div>

          {/* Mode Tabs */}
          <div className="mode-tabs">
            <button
              className={`mode-tab ${queryMode === "visual" ? "active" : ""}`}
              onClick={() => setQueryMode("visual")}
            >
              Visual Builder
            </button>
            <button
              className={`mode-tab ${queryMode === "schema" ? "active" : ""}`}
              onClick={() => setQueryMode("schema")}
              title="Build queries by dragging tables and drawing relationships"
            >
              Schema Designer
            </button>
            <button
              className={`mode-tab ${queryMode === "sql" ? "active" : ""}`}
              onClick={() => setQueryMode("sql")}
            >
              SQL Editor
            </button>
          </div>
        </div>

        <div className="card-body">
          {/* Visual Builder Mode */}
          {queryMode === "visual" && (
            <div className="query-builder-layout">
              {/* Schema Browser */}
              <div>
                {/* Trino Multi-Catalog Banner */}
                {isTrinoDataSource && trinoCatalogs.length > 0 && (
                  <div style={{
                    padding: "8px 12px",
                    background: "linear-gradient(135deg, rgba(99, 102, 241, 0.1), rgba(14, 165, 233, 0.1))",
                    border: "1px solid rgba(99, 102, 241, 0.2)",
                    borderRadius: "var(--radius-md)",
                    marginBottom: "12px",
                    fontSize: "12px",
                  }}>
                    <div style={{ fontWeight: "600", color: "var(--accent-blue)", marginBottom: "4px" }}>
                      Trino Federated Queries
                    </div>
                    <div style={{ color: "var(--text-secondary)" }}>
                      {trinoCatalogs.length} catalogs available. Use <code style={{ background: "var(--bg-tertiary)", padding: "1px 4px", borderRadius: "3px" }}>catalog.schema.table</code> for cross-database JOINs.
                    </div>
                  </div>
                )}
                
                <label className="form-label">Tables {isTrinoDataSource && `(${trinoCatalogs.length} catalogs)`}</label>
                <div className="schema-browser">
              {tablesLoading && (
                    <div className="schema-item">
                      <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>Loading...</span>
                    </div>
              )}
              {tablesError && (
                    <div className="schema-item">
                      <span style={{ fontSize: "12px", color: "var(--accent-red)" }}>{tablesError}</span>
                    </div>
                  )}
              {!tablesLoading && !tablesError && tables.length === 0 && !isTrinoDataSource && (
                    <div className="schema-item">
                      <span style={{ fontSize: "12px", color: "var(--text-tertiary)" }}>No tables found</span>
                    </div>
                  )}
                  
                  {/* For Trino: Show tables grouped by catalog */}
                  {isTrinoDataSource && allTrinoTables.length > 0 ? (
                    <>
                      {trinoCatalogs.map((catalog) => {
                        const catalogTables = allTrinoTables.filter(t => t.catalog === catalog.name);
                        if (catalogTables.length === 0) return null;
                        return (
                          <div key={catalog.name}>
                            <div style={{
                              padding: "6px 8px",
                              fontSize: "11px",
                              fontWeight: "600",
                              color: "var(--text-secondary)",
                              textTransform: "uppercase",
                              letterSpacing: "0.5px",
                              borderBottom: "1px solid var(--border-subtle)",
                              background: "var(--bg-tertiary)",
                              position: "sticky",
                              top: 0,
                            }}>
                              {catalog.name} ({catalogTables.length})
                            </div>
                            {catalogTables.map((t) => (
                              <div
                                key={t.fullName}
                                className={`schema-item ${vqTable === t.fullName ? "selected" : ""}`}
                                onClick={() => {
                                  setSelectedTable(t.table);
                                  setVqTable(t.fullName);
                                  // For cross-catalog queries, we need full table name
                                }}
                                title={`Click to use: ${t.fullName}`}
                              >
                                {Icons.table}
                                <span className="schema-name">{t.table}</span>
                              </div>
                            ))}
                          </div>
                        );
                      })}
                    </>
                  ) : (
                    // For non-Trino: Show simple table list
                    !tablesLoading && !tablesError && tables.map((t) => (
                    <div
                        key={`${t.schema}.${t.table}`}
                      className={`schema-item ${selectedTable === t.table ? "selected" : ""}`}
                          onClick={() => {
                            setSelectedTable(t.table);
                            setVqTable(t.table);
                            loadColumnsForTable(selectedDsId, t.table);
                          }}
                    >
                      {Icons.table}
                      <span className="schema-name">{t.table}</span>
                    </div>
                    ))
                  )}
                </div>

                {/* Columns for selected table */}
                {selectedTable && (
                  <div style={{ marginTop: "16px" }}>
                    <label className="form-label">Columns</label>
                    <div className="schema-browser" style={{ maxHeight: "200px" }}>
                            {columnsLoading && (
                        <div className="schema-item">
                          <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>Loading...</span>
                        </div>
                            )}
                            {columnsError && (
                        <div className="schema-item">
                          <span style={{ fontSize: "12px", color: "var(--accent-red)" }}>{columnsError}</span>
                        </div>
                      )}
                      {!columnsLoading && !columnsError && tableColumns.map((col) => (
                        <div
                          key={col.name}
                          className="schema-item"
                          onClick={() => handleColumnClick(col.name)}
                          style={{ cursor: "pointer" }}
                        >
                          <span className="schema-name">{col.name}</span>
                          <span className="schema-count">{col.data_type}</span>
                        </div>
                      ))}
                    </div>
                  </div>
              )}
            </div>

              {/* Query Form */}
            <div>
                {/* Table, Columns, Limit Row */}
                <div className="form-row" style={{ flexWrap: "wrap" }}>
                  <div className="form-group" style={{ flex: "1 1 200px", minWidth: 0 }}>
                    <label className="form-label">Table</label>
                  <input
                      type="text"
                      className="form-input"
                    value={vqTable || selectedTable}
                    onChange={(e) => setVqTable(e.target.value)}
                    placeholder="e.g. tenants"
                  />
                </div>
                  <div className="form-group" style={{ flex: "2 1 250px", minWidth: 0 }}>
                    <label className="form-label">Columns</label>
                  <input
                      type="text"
                      className="form-input"
                    value={vqColumns}
                    onChange={(e) => setVqColumns(e.target.value)}
                      placeholder="e.g. id, name, created_at"
                  />
                </div>
                  <div className="form-group" style={{ flex: 1 }}>
                    <label className="form-label">Limit</label>
                  <input
                      type="number"
                      className="form-input"
                    value={vqLimit}
                    onChange={(e) => setVqLimit(e.target.value)}
                    placeholder="100"
                  />
                </div>
                  <div className="form-group" style={{ display: "flex", alignItems: "flex-end", paddingBottom: "8px" }}>
                    <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", fontSize: "13px", color: "var(--text-secondary)" }}>
                      <input
                        type="checkbox"
                        checked={vqDistinct}
                        onChange={(e) => setVqDistinct(e.target.checked)}
                        style={{ width: "16px", height: "16px" }}
                      />
                      DISTINCT
                    </label>
                  </div>
              </div>

                {/* JOINs Section */}
                <div style={{ marginBottom: "16px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
                    <label className="form-label" style={{ margin: 0 }}>JOINs</label>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setVqJoins([...vqJoins, { id: Date.now(), type: "INNER", table: "", leftCol: "", rightCol: "" }])}
                    >
                      + Add JOIN
                    </button>
                  </div>
                  
                  {vqJoins.length === 0 ? (
                    <div style={{ padding: "12px", background: "var(--bg-tertiary)", borderRadius: "var(--radius-md)", fontSize: "13px", color: "var(--text-tertiary)" }}>
                      No JOINs. Click "+ Add JOIN" to combine tables.
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      {vqJoins.map((j) => (
                        <div key={j.id} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px", background: "var(--bg-tertiary)", borderRadius: "var(--radius-md)", flexWrap: "wrap" }}>
                          <select
                            className="form-select"
                            style={{ width: "100px" }}
                            value={j.type}
                            onChange={(e) => {
                              const updated = vqJoins.map((x) => x.id === j.id ? { ...x, type: e.target.value } : x);
                              setVqJoins(updated);
                            }}
                          >
                            <option value="INNER">INNER JOIN</option>
                            <option value="LEFT">LEFT JOIN</option>
                            <option value="RIGHT">RIGHT JOIN</option>
                            <option value="FULL">FULL JOIN</option>
                            <option value="CROSS">CROSS JOIN</option>
                          </select>
                          {isTrinoDataSource && allTrinoTables.length > 0 ? (
                            /* Trino mode: Show all tables from all catalogs */
                            <select
                              className="form-select"
                              style={{ flex: 1, minWidth: "180px" }}
                              value={j.table}
                              onChange={(e) => {
                                const updated = vqJoins.map((x) => x.id === j.id ? { ...x, table: e.target.value } : x);
                                setVqJoins(updated);
                              }}
                            >
                              <option value="">Select table (catalog.schema.table)...</option>
                              {trinoCatalogs.map((catalog) => {
                                const catalogTables = allTrinoTables.filter(t => t.catalog === catalog.name);
                                if (catalogTables.length === 0) return null;
                                return (
                                  <optgroup key={catalog.name} label={`${catalog.name} (${catalogTables.length} tables)`}>
                                    {catalogTables.map((t) => (
                                      <option key={t.fullName} value={t.fullName}>{t.table}</option>
                                    ))}
                                  </optgroup>
                                );
                              })}
                            </select>
                          ) : (
                            /* Non-Trino mode: Show tables from current data source */
                            <select
                              className="form-select"
                              style={{ flex: 1, minWidth: "120px" }}
                              value={j.table}
                              onChange={(e) => {
                                const updated = vqJoins.map((x) => x.id === j.id ? { ...x, table: e.target.value } : x);
                                setVqJoins(updated);
                              }}
                            >
                              <option value="">Select table...</option>
                              {tables.map((t) => (
                                <option key={`${t.schema}.${t.table}`} value={t.table}>{t.table}</option>
                              ))}
                            </select>
                          )}
                          <span style={{ color: "var(--text-tertiary)", fontSize: "12px" }}>ON</span>
                          <input
                            type="text"
                            className="form-input"
                            style={{ flex: 1, minWidth: "100px" }}
                            value={j.leftCol}
                            onChange={(e) => {
                              const updated = vqJoins.map((x) => x.id === j.id ? { ...x, leftCol: e.target.value } : x);
                              setVqJoins(updated);
                            }}
                            placeholder="main.column"
                          />
                          <span style={{ color: "var(--text-tertiary)", fontSize: "12px" }}>=</span>
                          <input
                            type="text"
                            className="form-input"
                            style={{ flex: 1, minWidth: "100px" }}
                            value={j.rightCol}
                            onChange={(e) => {
                              const updated = vqJoins.map((x) => x.id === j.id ? { ...x, rightCol: e.target.value } : x);
                              setVqJoins(updated);
                            }}
                            placeholder="joined.column"
                          />
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ color: "var(--accent-red)", padding: "4px 8px" }}
                            onClick={() => setVqJoins(vqJoins.filter((x) => x.id !== j.id))}
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Filters Section */}
                <div style={{ marginBottom: "16px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
                    <label className="form-label" style={{ margin: 0 }}>Filters</label>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setVqFilters([...vqFilters, { id: Date.now(), column: "", operator: "=", value: "", logic: "AND" }])}
                    >
                      + Add Filter
                    </button>
                  </div>
                  
                  {vqFilters.length === 0 ? (
                    <div style={{ padding: "12px", background: "var(--bg-tertiary)", borderRadius: "var(--radius-md)", fontSize: "13px", color: "var(--text-tertiary)" }}>
                      No filters. Click "+ Add Filter" to add conditions.
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      {vqFilters.map((f, idx) => (
                        <div key={f.id} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px", background: "var(--bg-tertiary)", borderRadius: "var(--radius-md)", flexWrap: "wrap" }}>
                          {idx > 0 && (
                            <select
                              className="form-select"
                              style={{ width: "70px" }}
                              value={f.logic}
                              onChange={(e) => {
                                const updated = vqFilters.map((x) => x.id === f.id ? { ...x, logic: e.target.value } : x);
                                setVqFilters(updated);
                              }}
                            >
                              <option value="AND">AND</option>
                              <option value="OR">OR</option>
                            </select>
                          )}
                          <select
                            className="form-select"
                            style={{ flex: 1 }}
                            value={f.column}
                            onChange={(e) => {
                              const updated = vqFilters.map((x) => x.id === f.id ? { ...x, column: e.target.value } : x);
                              setVqFilters(updated);
                            }}
                          >
                            <option value="">Select column...</option>
                            {tableColumns.map((col) => (
                              <option key={col.name} value={col.name}>{col.name}</option>
                            ))}
                          </select>
                          <select
                            className="form-select"
                            style={{ width: "100px" }}
                            value={f.operator}
                            onChange={(e) => {
                              const updated = vqFilters.map((x) => x.id === f.id ? { ...x, operator: e.target.value } : x);
                              setVqFilters(updated);
                            }}
                          >
                            <option value="=">=</option>
                            <option value="!=">!=</option>
                            <option value=">">&gt;</option>
                            <option value="<">&lt;</option>
                            <option value=">=">&gt;=</option>
                            <option value="<=">&lt;=</option>
                            <option value="LIKE">LIKE</option>
                            <option value="ILIKE">ILIKE (case-insensitive)</option>
                            <option value="IN">IN</option>
                            <option value="NOT IN">NOT IN</option>
                            <option value="IS NULL">IS NULL</option>
                            <option value="IS NOT NULL">IS NOT NULL</option>
                          </select>
                          {!["IS NULL", "IS NOT NULL"].includes(f.operator) && (
                            <input
                              type="text"
                              className="form-input"
                              style={{ flex: 1 }}
                              value={f.value}
                              onChange={(e) => {
                                const updated = vqFilters.map((x) => x.id === f.id ? { ...x, value: e.target.value } : x);
                                setVqFilters(updated);
                              }}
                              placeholder={f.operator === "IN" ? "val1, val2, val3" : "Value..."}
                            />
                          )}
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ color: "var(--accent-red)", padding: "4px 8px" }}
                            onClick={() => setVqFilters(vqFilters.filter((x) => x.id !== f.id))}
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Aggregations Section */}
                <div style={{ marginBottom: "16px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
                    <label className="form-label" style={{ margin: 0 }}>Aggregations</label>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setVqAggregations([...vqAggregations, { id: Date.now(), func: "COUNT", column: "", alias: "" }])}
                    >
                      + Add Aggregation
                    </button>
                  </div>
                  
                  {vqAggregations.length === 0 ? (
                    // Simple mode - single aggregation (legacy)
                    <div className="form-row">
                      <div className="form-group">
                        <select
                          className="form-select"
                          value={vqAggFunc}
                          onChange={(e) => setVqAggFunc(e.target.value)}
                        >
                          <option value="">(none)</option>
                          <option value="COUNT">COUNT</option>
                          <option value="SUM">SUM</option>
                          <option value="AVG">AVG</option>
                          <option value="MIN">MIN</option>
                          <option value="MAX">MAX</option>
                          <option value="COUNT DISTINCT">COUNT DISTINCT</option>
                        </select>
                      </div>
                      <div className="form-group" style={{ flex: "1 1 200px", minWidth: 0 }}>
                        <input
                          type="text"
                          className="form-input"
                          value={vqAggColumn}
                          onChange={(e) => setVqAggColumn(e.target.value)}
                          placeholder="Column (leave empty for *)"
                        />
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      {vqAggregations.map((a) => (
                        <div key={a.id} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px", background: "var(--bg-tertiary)", borderRadius: "var(--radius-md)", flexWrap: "wrap" }}>
                          <select
                            className="form-select"
                            style={{ width: "130px" }}
                            value={a.func}
                            onChange={(e) => {
                              const updated = vqAggregations.map((x) => x.id === a.id ? { ...x, func: e.target.value } : x);
                              setVqAggregations(updated);
                            }}
                          >
                            <option value="COUNT">COUNT</option>
                            <option value="SUM">SUM</option>
                            <option value="AVG">AVG</option>
                            <option value="MIN">MIN</option>
                            <option value="MAX">MAX</option>
                            <option value="COUNT DISTINCT">COUNT DISTINCT</option>
                          </select>
                          <select
                            className="form-select"
                            style={{ flex: 1 }}
                            value={a.column}
                            onChange={(e) => {
                              const updated = vqAggregations.map((x) => x.id === a.id ? { ...x, column: e.target.value } : x);
                              setVqAggregations(updated);
                            }}
                          >
                            <option value="">* (all)</option>
                            {tableColumns.map((col) => (
                              <option key={col.name} value={col.name}>{col.name}</option>
                            ))}
                          </select>
                          <span style={{ color: "var(--text-tertiary)", fontSize: "12px" }}>AS</span>
                          <input
                            type="text"
                            className="form-input"
                            style={{ flex: 1 }}
                            value={a.alias}
                            onChange={(e) => {
                              const updated = vqAggregations.map((x) => x.id === a.id ? { ...x, alias: e.target.value } : x);
                              setVqAggregations(updated);
                            }}
                            placeholder="alias (optional)"
                          />
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ color: "var(--accent-red)", padding: "4px 8px" }}
                            onClick={() => setVqAggregations(vqAggregations.filter((x) => x.id !== a.id))}
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Group By and HAVING Row */}
                <div className="form-row" style={{ flexWrap: "wrap" }}>
                  <div className="form-group" style={{ flex: "1 1 300px", minWidth: 0 }}>
                    <label className="form-label">Group By</label>
                    <input
                      type="text"
                      className="form-input"
                      value={vqGroupBy}
                      onChange={(e) => setVqGroupBy(e.target.value)}
                      placeholder="e.g. region, status, team_id"
                    />
                  </div>
                </div>

                {/* HAVING Section */}
                <div style={{ marginBottom: "16px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
                    <label className="form-label" style={{ margin: 0 }}>HAVING (filter on aggregates)</label>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setVqHaving([...vqHaving, { id: Date.now(), column: "", operator: ">", value: "", logic: "AND" }])}
                    >
                      + Add HAVING
                    </button>
                  </div>
                  
                  {vqHaving.length === 0 ? (
                    <div style={{ padding: "12px", background: "var(--bg-tertiary)", borderRadius: "var(--radius-md)", fontSize: "13px", color: "var(--text-tertiary)" }}>
                      No HAVING conditions. Use to filter after GROUP BY (e.g., COUNT(*) &gt; 10).
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      {vqHaving.map((h, idx) => (
                        <div key={h.id} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px", background: "var(--bg-tertiary)", borderRadius: "var(--radius-md)", flexWrap: "wrap" }}>
                          {idx > 0 && (
                            <select
                              className="form-select"
                              style={{ width: "70px" }}
                              value={h.logic}
                              onChange={(e) => {
                                const updated = vqHaving.map((x) => x.id === h.id ? { ...x, logic: e.target.value } : x);
                                setVqHaving(updated);
                              }}
                            >
                              <option value="AND">AND</option>
                              <option value="OR">OR</option>
                            </select>
                          )}
                          <input
                            type="text"
                            className="form-input"
                            style={{ flex: 1 }}
                            value={h.column}
                            onChange={(e) => {
                              const updated = vqHaving.map((x) => x.id === h.id ? { ...x, column: e.target.value } : x);
                              setVqHaving(updated);
                            }}
                            placeholder="e.g. COUNT(*) or SUM(amount)"
                          />
                          <select
                            className="form-select"
                            style={{ width: "80px" }}
                            value={h.operator}
                            onChange={(e) => {
                              const updated = vqHaving.map((x) => x.id === h.id ? { ...x, operator: e.target.value } : x);
                              setVqHaving(updated);
                            }}
                          >
                            <option value="=">=</option>
                            <option value="!=">&ne;</option>
                            <option value=">">&gt;</option>
                            <option value="<">&lt;</option>
                            <option value=">=">&ge;</option>
                            <option value="<=">&le;</option>
                          </select>
                          <input
                            type="text"
                            className="form-input"
                            style={{ width: "100px" }}
                            value={h.value}
                            onChange={(e) => {
                              const updated = vqHaving.map((x) => x.id === h.id ? { ...x, value: e.target.value } : x);
                              setVqHaving(updated);
                            }}
                            placeholder="Value"
                          />
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ color: "var(--accent-red)", padding: "4px 8px" }}
                            onClick={() => setVqHaving(vqHaving.filter((x) => x.id !== h.id))}
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Order By Section */}
                <div style={{ marginBottom: "16px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
                    <label className="form-label" style={{ margin: 0 }}>Order By</label>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setVqOrderBys([...vqOrderBys, { id: Date.now(), column: "", direction: "DESC" }])}
                    >
                      + Add Sort
                    </button>
                  </div>
                  
                  {vqOrderBys.length === 0 ? (
                    // Simple mode - single order by (legacy)
                    <div className="form-row" style={{ flexWrap: "wrap" }}>
                      <div className="form-group" style={{ flex: "1 1 200px", minWidth: 0 }}>
                        <select
                          className="form-select"
                          value={vqOrderBy}
                          onChange={(e) => setVqOrderBy(e.target.value)}
                        >
                          <option value="">No ordering</option>
                          {vqColumns.split(",").map((c) => c.trim()).filter(Boolean).map((col) => (
                            <option key={col} value={col}>{col}</option>
                          ))}
                          {tableColumns.map((col) => (
                            <option key={col.name} value={col.name}>{col.name}</option>
                          ))}
                        </select>
                      </div>
                      <div className="form-group" style={{ flex: 1 }}>
                        <select
                          className="form-select"
                          value={vqOrderDir}
                          onChange={(e) => setVqOrderDir(e.target.value)}
                        >
                          <option value="DESC">DESC ↓</option>
                          <option value="ASC">ASC ↑</option>
                        </select>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      {vqOrderBys.map((o, idx) => (
                        <div key={o.id} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px", background: "var(--bg-tertiary)", borderRadius: "var(--radius-md)", flexWrap: "wrap" }}>
                          <span style={{ color: "var(--text-tertiary)", fontSize: "12px", width: "20px" }}>{idx + 1}.</span>
                          <select
                            className="form-select"
                            style={{ flex: "1 1 150px", minWidth: 0 }}
                            value={o.column}
                            onChange={(e) => {
                              const updated = vqOrderBys.map((x) => x.id === o.id ? { ...x, column: e.target.value } : x);
                              setVqOrderBys(updated);
                            }}
                          >
                            <option value="">Select column...</option>
                            {vqColumns.split(",").map((c) => c.trim()).filter(Boolean).map((col) => (
                              <option key={col} value={col}>{col}</option>
                            ))}
                            {tableColumns.map((col) => (
                              <option key={col.name} value={col.name}>{col.name}</option>
                            ))}
                          </select>
                          <select
                            className="form-select"
                            style={{ width: "100px" }}
                            value={o.direction}
                            onChange={(e) => {
                              const updated = vqOrderBys.map((x) => x.id === o.id ? { ...x, direction: e.target.value } : x);
                              setVqOrderBys(updated);
                            }}
                          >
                            <option value="DESC">DESC ↓</option>
                            <option value="ASC">ASC ↑</option>
                          </select>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ color: "var(--accent-red)", padding: "4px 8px" }}
                            onClick={() => setVqOrderBys(vqOrderBys.filter((x) => x.id !== o.id))}
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* RBAC Access Denied Message */}
                {accessDenied && (
                  <div style={{ padding: "16px", background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.3)", borderRadius: "var(--radius-lg)", marginBottom: "16px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                      <div style={{ width: "40px", height: "40px", background: "rgba(239, 68, 68, 0.2)", borderRadius: "var(--radius-md)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-red)" strokeWidth="2" width="20" height="20">
                          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                          <path d="M12 8v4M12 16h.01" />
                        </svg>
                      </div>
                  <div>
                        <div style={{ fontWeight: "600", color: "var(--accent-red)", marginBottom: "4px" }}>Access Denied</div>
                        <div style={{ fontSize: "13px", color: "var(--text-secondary)" }}>{accessDeniedMessage}</div>
                    </div>
                    </div>
                  </div>
                )}

                {vqError && (
                  <div style={{ padding: "12px", background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.2)", borderRadius: "var(--radius-md)", marginBottom: "16px", color: "var(--accent-red)", fontSize: "13px" }}>
                    {vqError}
                  </div>
                )}

                {vqSql && (
                  <div style={{ padding: "12px", background: "var(--bg-tertiary)", borderRadius: "var(--radius-md)", marginBottom: "16px", fontSize: "12px", fontFamily: "var(--font-mono)" }}>
                    <span style={{ color: "var(--text-tertiary)" }}>Generated SQL:</span>
                    <code style={{ display: "block", marginTop: "4px", color: "var(--accent-blue)" }}>{vqSql}</code>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Schema Designer Mode */}
          {queryMode === "schema" && selectedDsId && (
            <div style={{ height: "600px" }}>
              <SchemaCanvas
                tables={isTrinoDataSource ? allTrinoTables : tables.map(t => ({
                  table: t.table,
                  schema: t.schema,
                  fullName: t.table,
                  columns: tableColumns.length > 0 ? tableColumns : [],
                }))}
                catalog={isTrinoDataSource ? "trino" : null}
                dataSourceId={selectedDsId}
                onQueryChange={(sql) => {
                  setSqlQuery(sql);
                }}
                onRunQuery={async (sql) => {
                  setSqlQuery(sql);
                  // Execute the query
                  try {
                    setJobLoading(true);
                    const res = await fetch("http://127.0.0.1:8000/api/sql/execute", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      credentials: "include",
                      body: JSON.stringify({
                        data_source_id: selectedDsId,
                        sql: sql,
                      }),
                    });
                    if (res.ok) {
                      const data = await res.json();
                      setJobResult(data.result || data);
                    }
                  } catch (err) {
                    console.error("Query error:", err);
                  } finally {
                    setJobLoading(false);
                  }
                }}
              />
            </div>
          )}

          {queryMode === "schema" && !selectedDsId && (
            <div style={{
              height: "400px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              color: "var(--text-tertiary)",
              gap: "12px",
            }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="48" height="48">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              <div>Please select a data source to use Schema Designer</div>
            </div>
          )}

          {/* SQL Editor Mode */}
          {queryMode === "sql" && (
            <div>
              <div className="form-group">
                <label className="form-label">SQL Query</label>
                <textarea
                  className="sql-editor"
                  value={sqlQuery}
                  onChange={(e) => setSqlQuery(e.target.value)}
                  placeholder="SELECT id, name, created_at FROM users WHERE status = 'active' LIMIT 100"
                  rows={12}
                    />
                  </div>
              <p style={{ fontSize: "12px", color: "var(--text-tertiary)", marginTop: "-12px" }}>
                Write any SQL query supported by your data source
              </p>
                </div>
          )}
              </div>

        <div className="card-footer">
          <div className="action-bar">
            <div className="action-group">
              {queryMode === "visual" && (
                  <button
                  className="btn btn-primary"
                    onClick={runVisualPreview}
                    disabled={vqLoading}
                >
                  {Icons.play}
                  {vqLoading ? "Running..." : "Run Query"}
                  </button>
              )}
              {queryMode === "schema" && (
                <button
                  className="btn btn-primary"
                  onClick={runSqlQuery}
                  disabled={jobLoading || !selectedDsId}
                >
                  {Icons.play}
                  {jobLoading ? "Running..." : "Run Schema Query"}
                </button>
              )}
              {queryMode === "sql" && (
                <button
                  className="btn btn-primary"
                  onClick={runSqlQuery}
                  disabled={jobLoading || !sqlDataSourceId}
                >
                  {Icons.play}
                  {jobLoading ? "Running..." : "Run SQL"}
                </button>
              )}
              <button className="btn btn-secondary" onClick={() => setShowChartGallery(true)}>
                Chart: {CHART_TYPE_LABELS[chartType] || chartType}
              </button>
            </div>

            <div className="action-group">
              {!editWidgetId && (
                <>
                        <select
                    className="form-select"
                    style={{ width: "180px" }}
                          value={selectedDashboardId ?? ""}
                    onChange={(e) => setSelectedDashboardId(e.target.value ? Number(e.target.value) : null)}
                  >
                    <option value="">Save to Dashboard...</option>
                          {dashboards.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                          ))}
                        </select>
                    <input
                    type="text"
                    className="form-input"
                    style={{ width: "160px" }}
                    placeholder="Widget title"
                      value={widgetTitle}
                      onChange={(e) => setWidgetTitle(e.target.value)}
                    />
                    <button
                    className="btn btn-success"
                      onClick={saveVisualAsWidget}
                      disabled={widgetSaving}
                  >
                    {widgetSaving ? "Saving..." : "Save as Widget"}
                    </button>
                    <button
                      className="btn btn-secondary"
                      onClick={() => setShowSaveQueryModal(true)}
                      style={{ marginLeft: "8px" }}
                    >
                      Save Query
                    </button>
                </>
              )}
              {editWidgetId && (
                <button className="btn btn-success" onClick={saveEditWidget}>
                  Save Widget Changes
                </button>
              )}
              {!editWidgetId && queryMode !== "visual" && (
                <button
                  className="btn btn-secondary"
                  onClick={() => setShowSaveQueryModal(true)}
                >
                  Save Query
                </button>
              )}
                  </div>
                </div>

                {widgetSaveError && (
            <p style={{ marginTop: "12px", color: "var(--accent-red)", fontSize: "13px" }}>{widgetSaveError}</p>
                )}
                {widgetSaveSuccess && (
            <p style={{ marginTop: "12px", color: "var(--accent-green)", fontSize: "13px" }}>{widgetSaveSuccess}</p>
                )}
              </div>
            </div>

      {/* Results Section */}
      {jobResult && (
        <div className="card" style={{ marginBottom: "20px" }}>
          <div className="card-header">
            <span className="card-title">Query Results</span>
            <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
              {jobResult.rows?.length || 0} rows
            </span>
          </div>
          <div className="card-body">
            {/* Chart Preview */}
            {chartType !== "table" && chartType !== "kpi" && chartOption && (
              <div style={{ marginBottom: "20px", background: "var(--bg-tertiary)", borderRadius: "var(--radius-lg)", padding: "16px" }}>
                <ReactECharts option={chartOption} style={{ height: "320px", width: "100%" }} />
              </div>
            )}

            {/* KPI Display */}
            {chartType === "kpi" && (() => {
              const kpi = extractKpi(jobResult);
              if (!kpi) return <p style={{ color: "var(--text-tertiary)" }}>No numeric data for KPI</p>;
              return (
                <div style={{ textAlign: "center", padding: "40px 20px", background: "var(--bg-tertiary)", borderRadius: "var(--radius-lg)", marginBottom: "20px" }}>
                  <div style={{ fontSize: "14px", color: "var(--text-secondary)", marginBottom: "8px" }}>{kpi.label}</div>
                  <div style={{ fontSize: "48px", fontWeight: "700", color: "var(--accent-blue)" }}>{kpi.value.toLocaleString()}</div>
                </div>
              );
            })()}

            {/* Data Table */}
            {renderResultTable()}
          </div>
        </div>
      )}

      {/* Recent Queries */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">Recent Queries</span>
          <button className="btn btn-ghost btn-sm">View All</button>
        </div>
        {queriesLoading && (
          <div className="card-body">
            <p style={{ color: "var(--text-secondary)" }}>Loading queries...</p>
          </div>
        )}
          {queriesError && (
          <div className="card-body">
            <p style={{ color: "var(--accent-red)" }}>{queriesError}</p>
          </div>
          )}
          {!queriesLoading && !queriesError && queries.length > 0 && (
          <table className="data-table">
              <thead>
                <tr>
                <th>Name</th>
                <th>Data Source</th>
                <th style={{ width: "100px" }}></th>
                </tr>
              </thead>
              <tbody>
              {queries.slice(0, 5).map((q) => (
                  <tr key={q.id}>
                  <td className="name-cell">{q.name || `Query #${q.id}`}</td>
                  <td>DS {q.data_source_id}</td>
                  <td>
                      <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => setQueryIdInput(String(q.id))}
                      >
                        Use
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
      </div>

      {/* Chart Gallery Modal */}
      {showChartGallery && (
        <div className="modal-overlay" onClick={() => setShowChartGallery(false)}>
          <div
            className="modal-content"
            style={{ maxWidth: "900px", maxHeight: "80vh", overflow: "auto" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
              <h2 style={{ fontSize: "18px", fontWeight: "600" }}>Chart Template Gallery</h2>
              <button
                style={{ border: "none", background: "none", color: "var(--text-tertiary)", fontSize: "20px", cursor: "pointer" }}
                onClick={() => setShowChartGallery(false)}
              >
                ✕
              </button>
            </div>
            <p style={{ color: "var(--text-secondary)", marginBottom: "20px", fontSize: "13px" }}>
              Choose a visualization type that best represents your data
            </p>
            <div className="chart-gallery">
              {SUPPORTED_CHART_TYPES.map((type) => (
                <div
                  key={type}
                  className={`chart-gallery-item ${chartType === type ? "selected" : ""}`}
                  onClick={() => {
                    setChartType(type);
                    setShowChartGallery(false);
                  }}
                >
                  <div className="chart-gallery-icon">
                    {CHART_TYPE_ICONS[type] || (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <rect x="3" y="12" width="4" height="9" rx="1"/>
                        <rect x="10" y="6" width="4" height="15" rx="1"/>
                        <rect x="17" y="9" width="4" height="12" rx="1"/>
                      </svg>
                    )}
                  </div>
                  <div className="chart-gallery-name">
                    {CHART_TYPE_LABELS[type] || type}
                  </div>
                  <div className="chart-gallery-desc">{getChartDescription(type)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      
      {/* Save Query Modal */}
      {showSaveQueryModal && (
        <div className="modal-overlay" onClick={() => setShowSaveQueryModal(false)}>
          <div
            className="modal-content"
            style={{ maxWidth: "500px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ fontSize: "18px", fontWeight: "600", marginBottom: "20px" }}>
              Save Query
            </h2>
            <p style={{ marginBottom: "16px", color: "var(--text-secondary)", fontSize: "14px" }}>
              Save your current query for future use. You can access it from the Saved Queries page.
            </p>
            
            <div className="form-group">
              <label className="form-label">Query Name</label>
              <input
                type="text"
                className="form-input"
                value={saveQueryName}
                onChange={(e) => setSaveQueryName(e.target.value)}
                placeholder="My Query"
                autoFocus
              />
            </div>
            
            <div style={{ marginTop: "8px", padding: "12px", background: "var(--bg-tertiary)", borderRadius: "var(--radius-md)", fontSize: "13px" }}>
              <strong>Data Source:</strong>{" "}
              {queryMode === "sql" 
                ? dataSources.find(d => String(d.id) === String(sqlDataSourceId))?.name || "Not selected"
                : dataSources.find(d => d.id === selectedDsId)?.name || "Not selected"
              }
              <br />
              <strong>Mode:</strong>{" "}
              {queryMode === "sql" ? "SQL Editor" : queryMode === "schema" ? "Schema Designer" : "Visual Builder"}
            </div>
            
            {saveQueryError && (
              <div style={{ marginTop: "12px", padding: "12px", background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.2)", borderRadius: "var(--radius-md)", color: "var(--accent-red)", fontSize: "13px" }}>
                {saveQueryError}
              </div>
            )}
            
            <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end", marginTop: "20px" }}>
              <button
                className="btn btn-secondary"
                onClick={() => {
                  setShowSaveQueryModal(false);
                  setSaveQueryName("");
                  setSaveQueryError(null);
                }}
                disabled={saveQueryLoading}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={saveQueryToBackend}
                disabled={saveQueryLoading || !saveQueryName.trim()}
              >
                {saveQueryLoading ? "Saving..." : "Save Query"}
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
