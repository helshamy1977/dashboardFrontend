"use client";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { buildChartOption, extractKpi, SUPPORTED_CHART_TYPES, CHART_TYPE_LABELS, CHART_TYPE_ICONS } from "../lib/charting";
import { useEffect, useState, Suspense } from "react";
import Layout, { StatusBadge, Icons } from "../components/Layout";

// Additional icons for Visual Builder
const VisualBuilderIcons = {
  document: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width={16} height={16}>
      <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
      <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" />
    </svg>
  ),
  link: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width={16} height={16}>
      <path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71" />
    </svg>
  ),
  filter: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width={16} height={16}>
      <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
    </svg>
  ),
  aggregate: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width={16} height={16}>
      <line x1="18" y1="20" x2="18" y2="10" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
    </svg>
  ),
  group: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width={16} height={16}>
      <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
    </svg>
  ),
  sort: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width={16} height={16}>
      <path d="M3 6h18M7 12h10M11 18h6" />
    </svg>
  ),
  having: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width={16} height={16}>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4M12 8h.01" />
    </svg>
  ),
};
import { showToast } from "../components/Toast";

// Dynamic import for Schema Canvas V2 (uses React Flow which needs client-side only)
const SchemaCanvas = dynamic(() => import("../components/SchemaCanvasV2"), { ssr: false });
import { useAuth } from "../contexts/AuthContext";
import { canCreateQuery } from "../utils/permissions";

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
  
  // ----- Edit mode (from dashboard) - DISABLED: Widget queries cannot be edited, delete and recreate instead -----
  const searchParams = useSearchParams();
  const editWidgetId = null; // Disabled: widget query editing removed
  const editDashboardId = null;
  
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
  const [vqTable, setVqTable] = useState(""); // Legacy single table - keep for backward compatibility
  const [vqColumns, setVqColumns] = useState(""); // Legacy single columns - keep for backward compatibility
  const [vqTables, setVqTables] = useState([]); // New: Array of { id, table, columns: [] }
  const [vqFilterColumn, setVqFilterColumn] = useState("");
  const [vqFilterOp, setVqFilterOp] = useState("=");
  const [vqFilterValue, setVqFilterValue] = useState("");
  const [vqLimit, setVqLimit] = useState("100");
  const [vqSql, setVqSql] = useState("");
  const [vqLoading, setVqLoading] = useState(false);
  const [vqError, setVqError] = useState(null);
  
  // Collapsible sections state
  const [sectionsCollapsed, setSectionsCollapsed] = useState({
    basic: false,
    joins: false,
    filters: false,
    aggregations: false,
    groupBy: false,
    having: false,
    orderBy: false,
  });
  
  // Helper component for collapsible section header
  const CollapsibleHeader = ({ icon, title, count, collapsed, onToggle, actionButton }) => (
    <div 
      style={{ 
        display: "flex", 
        alignItems: "center", 
        justifyContent: "space-between",
        marginBottom: collapsed ? 0 : "12px",
        fontSize: "14px",
        fontWeight: "600",
        color: "var(--text-primary)",
        cursor: "pointer",
        userSelect: "none"
      }}
      onClick={onToggle}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <span style={{ display: "flex", alignItems: "center" }}>{icon}</span>
        <span>{title}</span>
        {count !== undefined && count > 0 && (
          <span style={{ fontSize: "12px", fontWeight: "400", color: "var(--text-tertiary)", background: "var(--bg-tertiary)", padding: "2px 8px", borderRadius: "12px" }}>
            {count}
          </span>
        )}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        {!collapsed && actionButton}
        <svg 
          viewBox="0 0 24 24" 
          fill="none" 
          stroke="currentColor" 
          strokeWidth="2" 
          width={16} 
          height={16}
          style={{ 
            transform: collapsed ? "rotate(-90deg)" : "rotate(0deg)",
            transition: "transform 0.2s ease",
            color: "var(--text-tertiary)"
          }}
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </div>
    </div>
  );

  // ----- Aggregation / Group by -----
  const [vqAggFunc, setVqAggFunc] = useState("");
  const [vqAggColumn, setVqAggColumn] = useState("");
  const [vqGroupBy, setVqGroupBy] = useState("");
  const [showGroupByDropdown, setShowGroupByDropdown] = useState(false);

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
  // Join structure: { id, type: "INNER"|"LEFT"|"RIGHT"|"FULL", leftTable, table (rightTable), leftCol, rightCol }
  const [joinedTableColumns, setJoinedTableColumns] = useState({}); // Map of table name -> columns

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

  // Parse SQL errors into user-friendly format
  function parseSqlError(errorMessage) {
    if (!errorMessage) return { message: "An unknown error occurred", details: null, sql: null, line: null };
    
    // If already an object, return as-is
    if (typeof errorMessage === 'object') {
      return errorMessage;
    }
    
    // Try to parse JSON error response
    let errorObj = null;
    try {
      errorObj = JSON.parse(errorMessage);
    } catch (e) {
      // Not JSON, treat as plain text
    }
    
    if (errorObj && errorObj.error) {
      errorMessage = errorObj.error;
    }
    
    const result = {
      message: errorMessage,
      details: null,
      sql: null,
      line: null,
      hint: null,
      type: "error"
    };
    
    // Parse PostgreSQL-style errors
    // Example: "column \"order_items.quantity\" must appear in the GROUP BY clause or be used in an aggregate function\nLINE 1: SELECT \"quantity\", SUM(\"order_items\".\"quantity\") AS \"total_i...\n ^\n"
    const lineMatch = errorMessage.match(/LINE (\d+):/i);
    if (lineMatch) {
      result.line = parseInt(lineMatch[1]);
    }
    
    // Extract SQL snippet if present
    const sqlMatch = errorMessage.match(/LINE \d+:\s*(.+?)(?:\n|$)/i);
    if (sqlMatch) {
      result.sql = sqlMatch[1].trim();
    }
    
    // Extract HINT if present
    const hintMatch = errorMessage.match(/HINT:\s*(.+?)(?:\n|$)/i);
    if (hintMatch) {
      result.hint = hintMatch[1].trim();
    }
    
    // Extract the main error message (before LINE)
    const mainMessageMatch = errorMessage.match(/^(.+?)(?:\nLINE|$)/s);
    if (mainMessageMatch) {
      result.message = mainMessageMatch[1].trim();
    }
    
    // Common error patterns and user-friendly messages
    if (errorMessage.includes("must appear in the GROUP BY clause")) {
      result.type = "group_by_error";
      result.message = "Column must be in GROUP BY";
      result.details = "When using aggregate functions (SUM, COUNT, etc.), all non-aggregated columns in SELECT must be included in GROUP BY.";
    } else if (errorMessage.includes("column") && errorMessage.includes("does not exist")) {
      result.type = "column_error";
      result.message = "Column does not exist";
      const colMatch = errorMessage.match(/column "([^"]+)"/i);
      if (colMatch) {
        result.details = `The column "${colMatch[1]}" was not found. Check the column name and table.`;
      }
    } else if (errorMessage.includes("missing FROM-clause entry")) {
      result.type = "from_error";
      result.message = "Table not included in query";
      const tableMatch = errorMessage.match(/table "([^"]+)"/i);
      if (tableMatch) {
        result.details = `The table "${tableMatch[1]}" needs to be joined or included in the FROM clause.`;
      }
    } else if (errorMessage.includes("ambiguous")) {
      result.type = "ambiguous_error";
      result.message = "Ambiguous column reference";
      result.details = "The column name appears in multiple tables. Use table.column format (e.g., orders.order_id).";
    } else if (errorMessage.includes("syntax error")) {
      result.type = "syntax_error";
      result.message = "SQL Syntax Error";
    } else if (errorMessage.includes("function") && errorMessage.includes("does not exist")) {
      result.type = "function_error";
      result.message = "Function does not exist or invalid usage";
      const funcMatch = errorMessage.match(/function (\w+)\(/i);
      if (funcMatch) {
        result.details = `The function "${funcMatch[1]}" cannot be used this way. Check the function syntax and arguments.`;
      }
    }
    
    return result;
  }

  // Error Display Component
  function ErrorDisplay({ error }) {
    if (!error) return null;
    
    const errorInfo = typeof error === 'string' ? parseSqlError(error) : error;
    
    return (
      <div style={{
        padding: "16px",
        background: "rgba(239, 68, 68, 0.1)",
        border: "1px solid rgba(239, 68, 68, 0.3)",
        borderRadius: "var(--radius-lg)",
        marginBottom: "16px"
      }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: "12px" }}>
          <div style={{
            width: "40px",
            height: "40px",
            background: "rgba(239, 68, 68, 0.2)",
            borderRadius: "var(--radius-md)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0
          }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-red)" strokeWidth="2" width="20" height="20">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 8v4M12 16h.01" />
            </svg>
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: "600", color: "var(--accent-red)", marginBottom: "8px", fontSize: "14px" }}>
              {errorInfo.message}
            </div>
            {errorInfo.details && (
              <div style={{ fontSize: "13px", color: "var(--text-secondary)", marginBottom: "8px", lineHeight: "1.5" }}>
                {errorInfo.details}
              </div>
            )}
            {errorInfo.hint && (
              <div style={{
                padding: "8px 12px",
                background: "rgba(59, 130, 246, 0.1)",
                border: "1px solid rgba(59, 130, 246, 0.2)",
                borderRadius: "var(--radius-sm)",
                fontSize: "12px",
                color: "var(--accent-blue)",
                marginTop: "8px"
              }}>
                <strong>💡 Hint:</strong> {errorInfo.hint}
              </div>
            )}
            {errorInfo.sql && (
              <div style={{
                marginTop: "12px",
                padding: "12px",
                background: "var(--bg-tertiary)",
                borderRadius: "var(--radius-sm)",
                fontSize: "12px",
                fontFamily: "var(--font-mono)",
                overflowX: "auto"
              }}>
                {errorInfo.line && (
                  <div style={{ color: "var(--text-tertiary)", marginBottom: "4px" }}>
                    Line {errorInfo.line}:
                  </div>
                )}
                <code style={{ color: "var(--accent-red)" }}>{errorInfo.sql}</code>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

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
      // Don't auto-select first data source - let user choose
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
    // DataSourceV2 uses UUID strings, not integers
    const selectedDs = dataSources.find((ds) => String(ds.id) === String(dsId));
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

  // Load columns for a joined table
  async function loadColumnsForJoinedTable(dsId, tableName, joinId) {
    if (!tableName || !dsId) return;
    try {
      const res = await fetch(`http://127.0.0.1:8000/api/data-sources/${dsId}/tables/${tableName}/columns`);
      if (res.ok) {
        const data = await res.json();
        setJoinedTableColumns(prev => ({ ...prev, [tableName]: data }));
      }
    } catch (err) {
      console.error(`Failed to load columns for joined table ${tableName}:`, err);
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
      setShowGroupByDropdown(false);
      setVqHaving([]);
      setVqOrderBy("");
      setVqOrderDir("DESC");
      setVqOrderBys([]);
      setVqDistinct(false);
      setVqSql("");
      setJobResult(null);
      // Initialize with one empty table entry for better UX
      setVqTables([{ id: Date.now(), table: "", columns: [] }]);
    }
  }, [selectedDsId]);

  // Widget query editing disabled - users should delete and recreate widgets instead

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
        const errorMsg = data.error || "Unknown error";
        const parsedError = parseSqlError(errorMsg);
        setJobError(parsedError);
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
    
    // Use vqTables if available, otherwise fall back to legacy fields
    let mainTable = "";
    let allColumns = []; // Collect columns from all tables
    let explicitJoins = []; // JOINs (explicit + auto-created)
    let hasMultipleTables = false; // Will be set based on tables and joins
    
    if (vqTables && vqTables.length > 0) {
      // Use first table as main table
      const firstTable = vqTables[0];
      mainTable = firstTable.table?.trim() || "";
      
      // First, build the list of explicit JOINs
      if (vqJoins && vqJoins.length > 0) {
        explicitJoins.push(...vqJoins
          .filter((j) => j.leftTable && j.table && j.leftCol && j.rightCol)
          .map((j) => {
            const leftTable = j.leftTable.trim();
            const joinTable = j.table.trim();
            const leftCol = j.leftCol.trim();
            const rightCol = j.rightCol.trim();
            
            // Qualify column names with table names to avoid ambiguity
            // Only qualify if not already qualified (doesn't contain a dot)
            const qualifiedLeft = (!leftCol.includes('.')) 
              ? `${leftTable}.${leftCol}` 
              : leftCol;
            const qualifiedRight = (!rightCol.includes('.')) 
              ? `${joinTable}.${rightCol}` 
              : rightCol;
            
            return {
              type: j.type || "INNER",
              table: joinTable,
              on: {
                left: qualifiedLeft,
                right: qualifiedRight,
              },
            };
          }));
      }
      
      // Auto-create JOINs for tables in vqTables that have selected columns but aren't explicitly joined
      // This must happen BEFORE we collect columns, so columns from auto-joined tables are included
      if (vqTables.length > 1) {
        const joinedTableSet = new Set(explicitJoins.map(j => j.table));
        
        vqTables.slice(1).forEach((vt) => {
          const tableName = vt.table?.trim();
          if (tableName && vt.columns && vt.columns.length > 0 && !vt.columns.includes("*")) {
            // Table has selected columns and is not explicitly joined
            if (!joinedTableSet.has(tableName)) {
              // Try to find a common column name for auto-join
              const mainTableCols = vqTables[0].table ? (joinedTableColumns[vqTables[0].table] || tableColumns) : tableColumns;
              const joinTableCols = joinedTableColumns[tableName] || [];
              
              // Look for common column names (like "id", "customer_id", etc.)
              let leftCol = "";
              let rightCol = "";
              
              // Try to find matching column names
              const commonPatterns = ["id", "customer_id", "order_id", "user_id", "category_id"];
              for (const pattern of commonPatterns) {
                const mainCol = mainTableCols.find(c => c.name.toLowerCase().includes(pattern));
                const joinCol = joinTableCols.find(c => c.name.toLowerCase().includes(pattern));
                if (mainCol && joinCol) {
                  leftCol = mainCol.name;
                  rightCol = joinCol.name;
                  break;
                }
              }
              
              // If no common pattern found, use first available columns
              if (!leftCol && mainTableCols.length > 0 && joinTableCols.length > 0) {
                leftCol = mainTableCols[0].name;
                rightCol = joinTableCols[0].name;
              }
              
              // Only add join if we found columns
              if (leftCol && rightCol) {
                // Qualify column names with table names to avoid ambiguity
                const qualifiedLeft = mainTable ? `${mainTable}.${leftCol}` : leftCol;
                const qualifiedRight = tableName ? `${tableName}.${rightCol}` : rightCol;
                
                explicitJoins.push({
                  type: "INNER",
                  table: tableName,
                  on: {
                    left: qualifiedLeft,
                    right: qualifiedRight,
                  },
                });
                joinedTableSet.add(tableName);
              }
            }
          }
        });
      }
      
      // Now get list of joined table names (including auto-joined tables)
      const joinedTableNames = new Set(explicitJoins.map(j => j.table));
      
      // Get all table names from vqTables (for column prefixing)
      const allTableNames = vqTables.map(vt => vt.table?.trim()).filter(Boolean);
      hasMultipleTables = vqTables.length > 1 || joinedTableNames.size > 0;
      
      // Collect columns from all tables in vqTables
      // IMPORTANT: Only include columns from tables that are either:
      // 1. The main table (always included)
      // 2. Tables that are explicitly joined via vqJoins
      // This prevents selecting columns from tables that aren't in the query
      vqTables.forEach((vt, idx) => {
        if (vt.table && vt.columns && vt.columns.length > 0) {
          const tableName = vt.table.trim();
          const isMainTable = idx === 0;
          const isJoinedTable = joinedTableNames.has(tableName);
          
          // Only include columns from main table or explicitly joined tables
          if (!isMainTable && !isJoinedTable) {
            // Skip this table - it's not joined, so we can't select from it
            // This prevents the "missing FROM-clause entry" error
            return;
          }
          
          // If "*" is selected, skip this table's columns (means SELECT * for this table)
          if (vt.columns.includes("*")) {
            // Don't add any columns for this table - "*" means all columns
            return;
          }
          
          // Get the actual columns for this table to validate
          const tableCols = isMainTable 
            ? tableColumns 
            : (joinedTableColumns[tableName] || []);
          
          vt.columns.forEach((col) => {
            if (col && col.trim()) {
              // Verify column exists in this table (basic validation)
              const colExists = tableCols.some(c => c.name === col.trim());
              if (!colExists && tableCols.length > 0) {
                // Column doesn't exist in this table - skip it to avoid errors
                console.warn(`Column "${col.trim()}" not found in table "${tableName}", skipping`);
                return;
              }
              
              // When multiple tables are involved, always qualify columns with table names
              // to avoid ambiguity and make the query clearer
              if (hasMultipleTables) {
                // Always prefix with table name when multiple tables are present
                allColumns.push(`${tableName}.${col.trim()}`);
              } else {
                // Single table query - no need to qualify
                allColumns.push(col.trim());
              }
            }
          });
        }
      });
    } else {
      // Fallback to legacy fields
      mainTable = (vqTable.trim() || selectedTable || "").trim();
      if (vqColumns.trim()) {
        allColumns = vqColumns.split(",").map((c) => c.trim()).filter(Boolean);
      }
    }
    
    if (!mainTable) throw new Error("Please choose a table.");
    visual.table = mainTable;

    // DISTINCT
    if (vqDistinct) {
      visual.distinct = true;
    }

    // Columns - include all selected columns from all tables
    if (allColumns.length > 0) {
      visual.columns = allColumns;
    } else if (vqColumns.trim() && !vqTables?.length) {
      // Legacy fallback
      const cols = vqColumns.split(",").map((c) => c.trim()).filter(Boolean);
      if (cols.length > 0 && !cols.includes("*")) visual.columns = cols;
    }

    // JOINs - use the explicitJoins that were already created earlier (including auto-joins)
    // The explicitJoins array was populated in the vqTables block above
    if (explicitJoins && explicitJoins.length > 0) {
      visual.joins = explicitJoins;
      // If we have joins, we have multiple tables
      if (!hasMultipleTables) {
        hasMultipleTables = true;
      }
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
        .map((a) => {
          let col = a.column?.trim() || "";
          const funcUpper = a.func.toUpperCase();
          
          // Validate: Only COUNT can use "*", other functions need a column
          if (!col && funcUpper !== "COUNT" && funcUpper !== "COUNT DISTINCT") {
            // Skip invalid aggregation (SUM/AVG/MIN/MAX without column)
            return null;
          }
          
          // If no column specified and it's COUNT, use "*"
          if (!col && (funcUpper === "COUNT" || funcUpper === "COUNT DISTINCT")) {
            col = "*";
          }
          
          // If column is not "*" and multiple tables are involved, qualify it with table name
          if (col !== "*" && col && hasMultipleTables && !col.includes('.')) {
            // Try to find which table this column belongs to
            let foundTable = null;
            // Check main table first
            if (tableColumns.some(c => c.name === col)) {
              foundTable = mainTable;
            } else {
              // Check joined tables
              for (const [tableName, cols] of Object.entries(joinedTableColumns)) {
                if (cols.some(c => c.name === col)) {
                  foundTable = tableName;
                  break;
                }
              }
            }
            if (foundTable) {
              col = `${foundTable}.${col}`;
            }
          }
          
          return {
            type: funcUpper === "COUNT DISTINCT" ? "count_distinct" : a.func.toLowerCase(),
            column: col || "*",
            as: a.alias?.trim() || `${a.func.toLowerCase()}_${(a.column || "all").replace(/[^a-zA-Z0-9_]/g, "")}`,
          };
        })
        .filter(Boolean); // Remove null entries (invalid aggregations)
      if (aggs.length > 0) visual.aggregations = aggs;
    } else if (vqAggFunc) {
      // Legacy single aggregation
      let col = vqAggColumn.trim() || "";
      const funcUpper = vqAggFunc.toUpperCase();
      
      // Validate: Only COUNT can use "*", other functions need a column
      if (!col && funcUpper !== "COUNT" && funcUpper !== "COUNT DISTINCT") {
        // Skip invalid aggregation
        return visual;
      }
      
      // If no column specified and it's COUNT, use "*"
      if (!col && (funcUpper === "COUNT" || funcUpper === "COUNT DISTINCT")) {
        col = "*";
      }
      
      // If column is not "*" and multiple tables are involved, qualify it with table name
      if (col !== "*" && col && hasMultipleTables && !col.includes('.')) {
        // Try to find which table this column belongs to
        let foundTable = null;
        if (tableColumns.some(c => c.name === col)) {
          foundTable = mainTable;
        } else {
          for (const [tableName, cols] of Object.entries(joinedTableColumns)) {
            if (cols.some(c => c.name === col)) {
              foundTable = tableName;
              break;
            }
          }
        }
        if (foundTable) {
          col = `${foundTable}.${col}`;
        }
      }
      const aliasBase = vqAggFunc.toLowerCase();
      const alias = col === "*" ? `${aliasBase}_rows` : `${aliasBase}_${col.replace(/[^a-zA-Z0-9_]/g, "")}`;
      visual.aggregations = [{ type: funcUpper === "COUNT DISTINCT" ? "count_distinct" : vqAggFunc.toLowerCase(), column: col === "*" ? "*" : col, as: alias }];
    }

    // Group By - qualify columns with table names when multiple tables are involved
    let groupByColumns = [];
    if (vqGroupBy.trim()) {
      const groups = vqGroupBy.split(",").map((g) => {
        const col = g.trim();
        if (!col) return null;
        // If multiple tables are involved and column is not already qualified, qualify it
        if (hasMultipleTables && !col.includes('.')) {
          // Try to find which table this column belongs to
          let foundTable = null;
          if (tableColumns.some(c => c.name === col)) {
            foundTable = mainTable;
          } else {
            for (const [tableName, cols] of Object.entries(joinedTableColumns)) {
              if (cols.some(c => c.name === col)) {
                foundTable = tableName;
                break;
              }
            }
          }
          if (foundTable) {
            return `${foundTable}.${col}`;
          }
        }
        return col;
      }).filter(Boolean);
      groupByColumns = groups;
    }
    
    // When aggregations are present, automatically add non-aggregated columns to GROUP BY
    // This ensures SQL compliance: all non-aggregated columns must be in GROUP BY
    if (visual.aggregations && visual.aggregations.length > 0 && visual.columns && visual.columns.length > 0) {
      // Get all columns used in aggregations (normalized - extract just column name)
      const aggregationColumnNames = new Set(
        visual.aggregations
          .map(agg => {
            const col = agg.column;
            if (col === "*") return null;
            // Extract column name (e.g., "order_items.quantity" -> "quantity", or just "quantity" -> "quantity")
            const parts = col.split('.');
            return parts.length > 1 ? parts[parts.length - 1] : col;
          })
          .filter(Boolean)
      );
      
      // Add all non-aggregated columns to GROUP BY
      visual.columns.forEach(col => {
        // Extract column name for comparison
        const colParts = col.split('.');
        const colNameOnly = colParts.length > 1 ? colParts[colParts.length - 1] : col;
        
        // Skip if this column name is used in an aggregation
        if (!aggregationColumnNames.has(colNameOnly)) {
          // Check if this exact column is already in GROUP BY
          const alreadyInGroupBy = groupByColumns.some(gb => {
            // Exact match
            if (gb === col) return true;
            // Match by column name (handle both qualified and unqualified)
            const gbParts = gb.split('.');
            const gbNameOnly = gbParts.length > 1 ? gbParts[gbParts.length - 1] : gb;
            return gbNameOnly === colNameOnly;
          });
          
          if (!alreadyInGroupBy) {
            groupByColumns.push(col);
          }
        }
      });
    }
    
    if (groupByColumns.length > 0) {
      visual.group_by = groupByColumns;
    }
    
    // When aggregations are present but no regular columns selected,
    // automatically include GROUP BY columns in SELECT so they appear in results
    // This is needed for proper widget display in dashboards
    if (visual.aggregations && visual.aggregations.length > 0 && (!visual.columns || visual.columns.length === 0)) {
      if (groupByColumns.length > 0) {
        visual.columns = [...groupByColumns];
      }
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
        let errorMessage = text;
        try {
          const errorData = JSON.parse(text);
          if (errorData.error) {
            errorMessage = errorData.error;
          }
        } catch (e) {
          // Not JSON, use text as-is
        }
        throw new Error(errorMessage);
      }
      const data = await resp.json();
      setVqSql(data.sql || "");
      setJobResult(data.result || null);
      setJobState("VISUAL_PREVIEW_SUCCESS");
    } catch (err) {
      const parsedError = parseSqlError(err.message);
      setVqError(parsedError);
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
    // Check if either sqlDataSourceId or selectedDsId is set
    const dsId = sqlDataSourceId || selectedDsId;
    if (!dsId) {
      setJobError("Please select a data source.");
      return;
    }

    setJobLoading(true);
    setJobState("SQL_RUNNING");
    setJobResult(null);
    setJobError(null);
    setAccessDenied(false);

    try {
      // DataSourceV2 uses UUID strings, not integers
      const dsId = sqlDataSourceId || selectedDsId;
      if (!dsId) {
        throw new Error("Please select a data source.");
      }
      
      const resp = await fetch("http://127.0.0.1:8000/api/sql/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ data_source_id: dsId, sql: sqlQuery }),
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
        let errorMessage = text;
        try {
          const errorData = JSON.parse(text);
          if (errorData.error) {
            errorMessage = errorData.error;
          }
        } catch (e) {
          // Not JSON, use text as-is
        }
        throw new Error(errorMessage);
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
      const parsedError = parseSqlError(err.message);
      setJobError(parsedError);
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
        // DataSourceV2 uses UUID strings, not integers
        const dsId = sqlDataSourceId || selectedDsId;
        if (!dsId) throw new Error("Please select a data source.");
        
        payload = {
          title,
          description: widgetDescription || "",
          data_source_id: dsId,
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
          data_source_id: selectedDsId, // DataSourceV2 uses UUID strings, not integers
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
      showToast("Widget saved successfully!", "success");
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
        // DataSourceV2 uses UUID strings, not integers
        dsId = sqlDataSourceId || selectedDsId || null;
      } else if (queryMode === "schema") {
        // Schema Designer mode - SQL is stored in sqlQuery via onQueryChange
        sql = sqlQuery.trim();
        // DataSourceV2 uses UUID strings, not integers
        dsId = selectedDsId || null;
      } else {
        // Visual Builder mode - build SQL from visual_json
        const visual = buildVisualFromState();
        // We'll save the visual as a representation, backend can convert to SQL
        sql = `-- Visual Query\n-- Table: ${visual.table}\n-- Columns: ${visual.columns?.join(', ')}\nSELECT ${visual.columns?.join(', ') || '*'} FROM ${visual.table}`;
        // DataSourceV2 uses UUID strings, not integers
        dsId = selectedDsId || null;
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
      
      showToast("Query saved successfully!", "success");
    } catch (err) {
      setSaveQueryError(err.message);
    } finally {
      setSaveQueryLoading(false);
    }
  }

  // Widget query editing disabled - users should delete and recreate widgets instead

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
          Query Builder
        </h1>
        <p className="page-subtitle">
          Build and execute queries across your connected data sources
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
                    // DataSourceV2 uses UUID strings, not integers
                    const dsId = e.target.value || null;
                    setSelectedDsId(dsId);
                    setSqlDataSourceId(e.target.value || "");
                }}
              >
                <option value="">Select a data source...</option>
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
            <div style={{ width: "100%" }}>
              {/* Trino Multi-Catalog Banner */}
              {isTrinoDataSource && trinoCatalogs.length > 0 && (
                <div style={{
                  padding: "12px 16px",
                  background: "linear-gradient(135deg, rgba(99, 102, 241, 0.1), rgba(14, 165, 233, 0.1))",
                  border: "1px solid rgba(99, 102, 241, 0.2)",
                  borderRadius: "var(--radius-md)",
                  marginBottom: "16px",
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

              {/* Query Form - Main Content */}
              <div style={{ width: "100%" }}>
                {/* Basic Query Settings - Card Style */}
                <div style={{
                  background: "var(--bg-secondary)",
                  borderRadius: "var(--radius-lg)",
                  padding: "20px",
                  marginBottom: "20px",
                  border: "1px solid var(--border-default)"
                }}>
                  <CollapsibleHeader
                    icon={<span style={{ display: "flex", alignItems: "center", color: "var(--accent-blue)" }}>{VisualBuilderIcons.document}</span>}
                    title="Basic Query Settings"
                    collapsed={sectionsCollapsed.basic}
                    onToggle={() => setSectionsCollapsed({ ...sectionsCollapsed, basic: !sectionsCollapsed.basic })}
                    actionButton={
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!selectedDsId) {
                            alert("Please select a data source first");
                            return;
                          }
                          setVqTables([...vqTables, { id: Date.now(), table: "", columns: [] }]);
                        }}
                        style={{ 
                          fontSize: "12px",
                          display: "flex",
                          alignItems: "center",
                          gap: "6px"
                        }}
                        disabled={!selectedDsId}
                        title={!selectedDsId ? "Select a data source first" : "Add another table"}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                          <circle cx="12" cy="12" r="10" />
                          <line x1="12" y1="8" x2="12" y2="16" />
                          <line x1="8" y1="12" x2="16" y2="12" />
                        </svg>
                        Add Table
                      </button>
                    }
                  />
                  
                  {!sectionsCollapsed.basic && (
                  <div>
                    {vqTables.length === 0 ? (
                      <div style={{ 
                        padding: "16px", 
                        background: "var(--bg-tertiary)", 
                        borderRadius: "var(--radius-md)", 
                        fontSize: "13px", 
                        color: "var(--text-tertiary)",
                        textAlign: "center",
                        border: "1px dashed var(--border-default)",
                        marginBottom: "12px"
                      }}>
                        {!selectedDsId ? (
                          "Please select a data source first"
                        ) : (
                          "No tables selected. Click \"Add Table\" to start building your query."
                        )}
                      </div>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginBottom: "12px" }}>
                        {vqTables.map((vt) => {
                          const tableCols = joinedTableColumns[vt.table] || tableColumns;
                          return (
                            <div key={vt.id} style={{ 
                              padding: "16px", 
                              background: "var(--bg-tertiary)", 
                              borderRadius: "var(--radius-md)",
                              border: "1px solid var(--border-default)"
                            }}>
                              <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "12px" }}>
                                <div style={{ flex: 1 }}>
                                  <label className="form-label" style={{ marginBottom: "6px" }}>Table</label>
                                  <select
                                    className="form-select"
                                    value={vt.table}
                                    onChange={(e) => {
                                      const tableName = e.target.value;
                                      const updated = vqTables.map((x) => x.id === vt.id ? { ...x, table: tableName, columns: [] } : x);
                                      setVqTables(updated);
                                      // Load columns for this table
                                      if (tableName && selectedDsId) {
                                        // Always load columns for joined tables (works for all tables)
                                        loadColumnsForJoinedTable(selectedDsId, tableName, vt.id);
                                        // Also update main table columns if this is the first table
                                        if (vqTables.length === 1 || vt.id === vqTables[0].id) {
                                          loadColumnsForTable(selectedDsId, tableName);
                                          setVqTable(tableName);
                                          setSelectedTable(tableName);
                                        }
                                      }
                                    }}
                                    style={{ width: "100%" }}
                                  >
                                    <option value="">Select a table...</option>
                                    {isTrinoDataSource && allTrinoTables.length > 0 ? (
                                      trinoCatalogs.map((catalog) => {
                                        const catalogTables = allTrinoTables.filter(t => t.catalog === catalog.name);
                                        if (catalogTables.length === 0) return null;
                                        return (
                                          <optgroup key={catalog.name} label={`${catalog.name} (${catalogTables.length})`}>
                                            {catalogTables.map((t) => (
                                              <option key={t.fullName} value={t.fullName}>{t.table}</option>
                                            ))}
                                          </optgroup>
                                        );
                                      })
                                    ) : (
                                      tables.map((t) => (
                                        <option key={`${t.schema}.${t.table}`} value={t.table}>{t.table}</option>
                                      ))
                                    )}
                                  </select>
                                </div>
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-sm"
                                  style={{ color: "var(--accent-red)", padding: "4px 8px", marginTop: "24px" }}
                                  onClick={() => {
                                    setVqTables(vqTables.filter((x) => x.id !== vt.id));
                                    // If this was the main table, clear it
                                    if (vt.table === vqTable) {
                                      setVqTable("");
                                      setSelectedTable("");
                                      setTableColumns([]);
                                    }
                                  }}
                                  title="Remove this table"
                                >
                                  ✕
                                </button>
                              </div>
                              {vt.table && (
                                <div>
                                  <label className="form-label" style={{ marginBottom: "6px" }}>
                                    Columns {vt.columns.length > 0 && !vt.columns.includes("*") && (
                                      <span style={{ fontSize: "11px", fontWeight: "400", color: "var(--text-tertiary)", marginLeft: "6px" }}>
                                        ({vt.columns.length} selected)
                                      </span>
                                    )}
                                  </label>
                                  
                                  {/* Column selection - using checkboxes for better UX */}
                                  <div style={{
                                    border: "1px solid var(--border-default)",
                                    borderRadius: "var(--radius-md)",
                                    padding: "8px",
                                    background: "var(--bg-primary)",
                                    height: "200px",
                                    overflowY: "auto",
                                    overflowX: "hidden",
                                    marginBottom: "8px",
                                    scrollbarWidth: "thin",
                                    scrollbarColor: "var(--border-default) transparent"
                                  }}>
                                    <label style={{ 
                                      display: "flex", 
                                      alignItems: "center", 
                                      gap: "8px", 
                                      padding: "6px 8px",
                                      cursor: "pointer",
                                      borderRadius: "var(--radius-sm)",
                                      marginBottom: "4px",
                                      fontWeight: 500,
                                      background: vt.columns.includes("*") ? "var(--accent-blue)" : "transparent",
                                      color: vt.columns.includes("*") ? "white" : "var(--text-primary)"
                                    }}>
                                      <input
                                        type="checkbox"
                                        checked={vt.columns.includes("*")}
                                        onChange={(e) => {
                                          const updated = vqTables.map((x) => {
                                            if (x.id === vt.id) {
                                              return { ...x, columns: e.target.checked ? ["*"] : [] };
                                            }
                                            return x;
                                          });
                                          setVqTables(updated);
                                          // Update legacy field for first table
                                          const firstTable = updated.find(x => x.id === vt.id);
                                          if (updated.length === 1 && firstTable) {
                                            setVqColumns(e.target.checked ? "*" : "");
                                          }
                                        }}
                                        style={{ width: "16px", height: "16px", cursor: "pointer" }}
                                      />
                                      <span>* (all columns)</span>
                                    </label>
                                    
                                    {tableCols.map((col) => (
                                      <label
                                        key={col.name}
                                        style={{
                                          display: "flex",
                                          alignItems: "center",
                                          gap: "8px",
                                          padding: "6px 8px",
                                          cursor: "pointer",
                                          borderRadius: "var(--radius-sm)",
                                          background: vt.columns.includes(col.name) ? "rgba(59, 130, 246, 0.1)" : "transparent",
                                          color: vt.columns.includes(col.name) ? "var(--accent-blue)" : "var(--text-primary)"
                                        }}
                                      >
                                        <input
                                          type="checkbox"
                                          checked={vt.columns.includes(col.name)}
                                          disabled={vt.columns.includes("*")}
                                          onChange={(e) => {
                                            const currentCols = vt.columns.filter(c => c !== "*");
                                            let newCols;
                                            if (e.target.checked) {
                                              newCols = [...currentCols, col.name];
                                            } else {
                                              newCols = currentCols.filter(c => c !== col.name);
                                            }
                                            
                                            const updated = vqTables.map((x) => {
                                              if (x.id === vt.id) {
                                                return { ...x, columns: newCols };
                                              }
                                              return x;
                                            });
                                            setVqTables(updated);
                                            
                                            // Update legacy field for first table
                                            const firstTable = updated.find(x => x.id === vt.id);
                                            if (updated.length === 1 && firstTable) {
                                              setVqColumns(firstTable.columns.join(", "));
                                            }
                                          }}
                                          style={{ width: "16px", height: "16px", cursor: "pointer" }}
                                        />
                                        <span style={{ fontSize: "13px" }}>
                                          {col.name}
                                          {col.data_type && (
                                            <span style={{ color: "var(--text-tertiary)", marginLeft: "6px", fontSize: "11px" }}>
                                              ({col.data_type})
                                            </span>
                                          )}
                                        </span>
                                      </label>
                                    ))}
                                  </div>
                                  
                                  {/* Selected columns display */}
                                  {vt.columns.length > 0 && !vt.columns.includes("*") && (
                                    <div style={{ marginTop: "8px" }}>
                                      <div style={{ fontSize: "11px", color: "var(--text-tertiary)", marginBottom: "4px" }}>
                                        Selected columns:
                                      </div>
                                      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                                        {vt.columns.map((col) => (
                                          <span
                                            key={col}
                                            style={{
                                              padding: "4px 10px",
                                              background: "var(--accent-blue)",
                                              color: "white",
                                              borderRadius: "var(--radius-md)",
                                              fontSize: "12px",
                                              display: "inline-flex",
                                              alignItems: "center",
                                              gap: "6px",
                                              fontWeight: 500
                                            }}
                                          >
                                            {col}
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const updated = vqTables.map((x) => 
                                                  x.id === vt.id ? { ...x, columns: x.columns.filter(c => c !== col) } : x
                                                );
                                                setVqTables(updated);
                                                // Update legacy field for first table
                                                const firstTable = updated.find(x => x.id === vt.id);
                                                if (updated.length === 1 && firstTable) {
                                                  setVqColumns(firstTable.columns.join(", "));
                                                }
                                              }}
                                              style={{
                                                background: "rgba(255, 255, 255, 0.3)",
                                                border: "none",
                                                color: "white",
                                                cursor: "pointer",
                                                padding: "0 4px",
                                                borderRadius: "3px",
                                                fontSize: "14px",
                                                lineHeight: 1,
                                                fontWeight: "bold"
                                              }}
                                            >
                                              ×
                                            </button>
                                          </span>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                  
                                  {vt.columns.includes("*") && (
                                    <div style={{ 
                                      marginTop: "8px", 
                                      padding: "8px", 
                                      background: "rgba(59, 130, 246, 0.1)", 
                                      borderRadius: "var(--radius-md)",
                                      fontSize: "12px",
                                      color: "var(--accent-blue)"
                                    }}>
                                      ✓ All columns selected
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                    
                    {/* Limit and Distinct */}
                    <div className="form-row" style={{ flexWrap: "wrap", gap: "12px" }}>
                      <div className="form-group" style={{ flex: "0 0 120px" }}>
                        <label className="form-label" style={{ marginBottom: "6px" }}>Limit</label>
                        <input
                          type="number"
                          className="form-input"
                          value={vqLimit}
                          onChange={(e) => setVqLimit(e.target.value)}
                          placeholder="100"
                          style={{ width: "100%" }}
                        />
                      </div>
                      <div className="form-group" style={{ flex: "0 0 auto", display: "flex", alignItems: "flex-end", paddingBottom: "8px" }}>
                        <label style={{ 
                          display: "flex", 
                          alignItems: "center", 
                          gap: "8px", 
                          cursor: "pointer", 
                          fontSize: "13px", 
                          color: "var(--text-secondary)",
                          padding: "8px 12px",
                          borderRadius: "var(--radius-md)",
                          background: "var(--bg-tertiary)",
                          border: "1px solid var(--border-default)"
                        }}>
                          <input
                            type="checkbox"
                            checked={vqDistinct}
                            onChange={(e) => setVqDistinct(e.target.checked)}
                            style={{ width: "16px", height: "16px", cursor: "pointer" }}
                          />
                          DISTINCT
                        </label>
                      </div>
                    </div>
                  </div>
                  )}
                </div>

                {/* JOINs Section - Card Style */}
                <div style={{
                  background: "var(--bg-secondary)",
                  borderRadius: "var(--radius-lg)",
                  padding: "20px",
                  marginBottom: "20px",
                  border: "1px solid var(--border-default)"
                }}>
                  <CollapsibleHeader
                    icon={<span style={{ display: "flex", alignItems: "center", color: "var(--accent-green)" }}>{VisualBuilderIcons.link}</span>}
                    title="JOINs"
                    count={vqJoins.length}
                    collapsed={sectionsCollapsed.joins}
                    onToggle={() => setSectionsCollapsed({ ...sectionsCollapsed, joins: !sectionsCollapsed.joins })}
                    actionButton={
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setVqJoins([...vqJoins, { id: Date.now(), type: "INNER", leftTable: "", table: "", leftCol: "", rightCol: "" }]);
                        }}
                        style={{ fontSize: "12px" }}
                        title="Add a JOIN"
                      >
                        + Add JOIN
                      </button>
                    }
                  />
                  
                  {!sectionsCollapsed.joins && (
                  <div>
                  
                  {/* JOINs List */}
                  {vqJoins.length === 0 ? (
                    <div style={{ 
                      padding: "16px", 
                      background: "var(--bg-tertiary)", 
                      borderRadius: "var(--radius-md)", 
                      fontSize: "13px", 
                      color: "var(--text-tertiary)",
                      textAlign: "center",
                      border: "1px dashed var(--border-default)"
                    }}>
                      No joins defined. Click "+ Add JOIN" to create a join between two tables.
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                      {vqJoins.map((j, idx) => (
                        <div key={j.id} style={{ 
                          padding: "16px", 
                          background: "var(--bg-tertiary)", 
                          borderRadius: "var(--radius-md)",
                          border: "1px solid var(--border-default)"
                        }}>
                          {/* Join Header */}
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
                            {/* Left Table Selector */}
                            {isTrinoDataSource && allTrinoTables.length > 0 ? (
                              <select
                                className="form-select"
                                style={{ flex: 1, minWidth: "150px" }}
                                value={j.leftTable || ""}
                                onChange={(e) => {
                                  const tableName = e.target.value;
                                  const updated = vqJoins.map((x) => x.id === j.id ? { ...x, leftTable: tableName, leftCol: "" } : x);
                                  setVqJoins(updated);
                                  if (tableName && selectedDsId) {
                                    loadColumnsForJoinedTable(selectedDsId, tableName, j.id);
                                  }
                                }}
                              >
                                <option value="">Select left table...</option>
                                {vqTables.length > 0 && (
                                  <optgroup label="Tables in Query">
                                    {vqTables.map((vt) => (
                                      vt.table && (
                                        <option key={`vq_left_${vt.id}`} value={vt.table}>{vt.table}</option>
                                      )
                                    ))}
                                  </optgroup>
                                )}
                                {trinoCatalogs.map((catalog) => {
                                  const catalogTables = allTrinoTables.filter(t => 
                                    t.catalog === catalog.name && 
                                    !vqTables.some(vt => vt.table === t.fullName)
                                  );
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
                              <select
                                className="form-select"
                                style={{ flex: 1, minWidth: "150px" }}
                                value={j.leftTable || ""}
                                onChange={(e) => {
                                  const tableName = e.target.value;
                                  const updated = vqJoins.map((x) => x.id === j.id ? { ...x, leftTable: tableName, leftCol: "" } : x);
                                  setVqJoins(updated);
                                  if (tableName && selectedDsId) {
                                    loadColumnsForJoinedTable(selectedDsId, tableName, j.id);
                                  }
                                }}
                              >
                                <option value="">Select left table...</option>
                                {vqTables.length > 0 && (
                                  <optgroup label="Tables in Query">
                                    {vqTables.map((vt) => (
                                      vt.table && (
                                        <option key={`vq_left_${vt.id}`} value={vt.table}>{vt.table}</option>
                                      )
                                    ))}
                                  </optgroup>
                                )}
                                {tables.length > 0 && (
                                  <optgroup label={vqTables.length > 0 ? "Other Tables" : "Available Tables"}>
                                    {tables
                                      .filter((t) => !vqTables.some(vt => vt.table === t.table))
                                      .map((t) => (
                                        <option key={`${t.schema}.${t.table}`} value={t.table}>{t.table}</option>
                                      ))}
                                  </optgroup>
                                )}
                              </select>
                            )}
                            
                            <select
                              className="form-select"
                              style={{ width: "130px" }}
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
                            
                            {/* Right Table Selector */}
                            {isTrinoDataSource && allTrinoTables.length > 0 ? (
                              <select
                                className="form-select"
                                style={{ flex: 1, minWidth: "150px" }}
                                value={j.table || ""}
                                onChange={(e) => {
                                  const tableName = e.target.value;
                                  const updated = vqJoins.map((x) => x.id === j.id ? { ...x, table: tableName, rightCol: "" } : x);
                                  setVqJoins(updated);
                                  if (tableName && selectedDsId) {
                                    loadColumnsForJoinedTable(selectedDsId, tableName, j.id);
                                  }
                                }}
                              >
                                <option value="">Select right table...</option>
                                {vqTables.length > 0 && (
                                  <optgroup label="Tables in Query">
                                    {vqTables.map((vt) => (
                                      vt.table && (
                                        <option key={`vq_right_${vt.id}`} value={vt.table}>{vt.table}</option>
                                      )
                                    ))}
                                  </optgroup>
                                )}
                                {trinoCatalogs.map((catalog) => {
                                  const catalogTables = allTrinoTables.filter(t => 
                                    t.catalog === catalog.name && 
                                    !vqTables.some(vt => vt.table === t.fullName)
                                  );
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
                              <select
                                className="form-select"
                                style={{ flex: 1, minWidth: "150px" }}
                                value={j.table || ""}
                                onChange={(e) => {
                                  const tableName = e.target.value;
                                  const updated = vqJoins.map((x) => x.id === j.id ? { ...x, table: tableName, rightCol: "" } : x);
                                  setVqJoins(updated);
                                  if (tableName && selectedDsId) {
                                    loadColumnsForJoinedTable(selectedDsId, tableName, j.id);
                                  }
                                }}
                              >
                                <option value="">Select right table...</option>
                                {vqTables.length > 0 && (
                                  <optgroup label="Tables in Query">
                                    {vqTables.map((vt) => (
                                      vt.table && (
                                        <option key={`vq_right_${vt.id}`} value={vt.table}>{vt.table}</option>
                                      )
                                    ))}
                                  </optgroup>
                                )}
                                {tables.length > 0 && (
                                  <optgroup label={vqTables.length > 0 ? "Other Tables" : "Available Tables"}>
                                    {tables
                                      .filter((t) => !vqTables.some(vt => vt.table === t.table))
                                      .map((t) => (
                                        <option key={`${t.schema}.${t.table}`} value={t.table}>{t.table}</option>
                                      ))}
                                  </optgroup>
                                )}
                              </select>
                            )}
                            
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              style={{ color: "var(--accent-red)", padding: "4px 8px" }}
                              onClick={() => setVqJoins(vqJoins.filter((x) => x.id !== j.id))}
                              title="Remove this join"
                            >
                              ✕
                            </button>
                          </div>

                          {/* Join Condition */}
                          {j.leftTable && j.table && (
                            <div style={{ 
                              display: "flex", 
                              alignItems: "center", 
                              gap: "12px",
                              padding: "12px",
                              background: "var(--bg-primary)",
                              borderRadius: "var(--radius-md)",
                              border: "1px solid var(--border-subtle)"
                            }}>
                              <div style={{ flex: 1 }}>
                                <label style={{ fontSize: "11px", color: "var(--text-tertiary)", marginBottom: "4px", display: "block" }}>
                                  {j.leftTable} column:
                                </label>
                                <select
                                  className="form-select"
                                  style={{ width: "100%" }}
                                  value={j.leftCol}
                                  onChange={(e) => {
                                    const updated = vqJoins.map((x) => x.id === j.id ? { ...x, leftCol: e.target.value } : x);
                                    setVqJoins(updated);
                                  }}
                                >
                                  <option value="">Select column...</option>
                                  {j.leftTable && joinedTableColumns[j.leftTable] ? (
                                    joinedTableColumns[j.leftTable].map((col) => (
                                      <option key={col.name} value={col.name}>
                                        {col.name} {col.data_type && `(${col.data_type})`}
                                      </option>
                                    ))
                                  ) : j.leftTable && tableColumns.length > 0 ? (
                                    tableColumns.map((col) => (
                                      <option key={col.name} value={col.name}>
                                        {col.name} {col.data_type && `(${col.data_type})`}
                                      </option>
                                    ))
                                  ) : (
                                    <option value="" disabled>Select a table first</option>
                                  )}
                                </select>
                              </div>
                              <span style={{ color: "var(--text-tertiary)", fontSize: "18px", fontWeight: "bold", marginTop: "20px" }}>=</span>
                              <div style={{ flex: 1 }}>
                                <label style={{ fontSize: "11px", color: "var(--text-tertiary)", marginBottom: "4px", display: "block" }}>
                                  {j.table} column:
                                </label>
                                <select
                                  className="form-select"
                                  style={{ width: "100%" }}
                                  value={j.rightCol}
                                  onChange={(e) => {
                                    const updated = vqJoins.map((x) => x.id === j.id ? { ...x, rightCol: e.target.value } : x);
                                    setVqJoins(updated);
                                  }}
                                >
                                  <option value="">Select column...</option>
                                  {j.table && joinedTableColumns[j.table] ? (
                                    joinedTableColumns[j.table].map((col) => (
                                      <option key={col.name} value={col.name}>
                                        {col.name} {col.data_type && `(${col.data_type})`}
                                      </option>
                                    ))
                                  ) : (
                                    <option value="" disabled>Select a table first</option>
                                  )}
                                </select>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  </div>
                  )}
                </div>

                {/* Filters Section - Card Style */}
                <div style={{
                  background: "var(--bg-secondary)",
                  borderRadius: "var(--radius-lg)",
                  padding: "20px",
                  marginBottom: "20px",
                  border: "1px solid var(--border-default)"
                }}>
                  <CollapsibleHeader
                    icon={<span style={{ display: "flex", alignItems: "center", color: "var(--accent-orange)" }}>{VisualBuilderIcons.filter}</span>}
                    title="Filters (WHERE)"
                    count={vqFilters.length}
                    collapsed={sectionsCollapsed.filters}
                    onToggle={() => setSectionsCollapsed({ ...sectionsCollapsed, filters: !sectionsCollapsed.filters })}
                    actionButton={
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setVqFilters([...vqFilters, { id: Date.now(), column: "", operator: "=", value: "", logic: "AND" }]);
                        }}
                        style={{ fontSize: "12px" }}
                      >
                        + Add Filter
                      </button>
                    }
                  />
                  
                  {!sectionsCollapsed.filters && (
                  <div>
                  {vqFilters.length === 0 ? (
                    <div style={{ 
                      padding: "16px", 
                      background: "var(--bg-tertiary)", 
                      borderRadius: "var(--radius-md)", 
                      fontSize: "13px", 
                      color: "var(--text-tertiary)",
                      textAlign: "center",
                      border: "1px dashed var(--border-default)"
                    }}>
                      No filters configured. Click "+ Add Filter" to add WHERE conditions.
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
                  )}
                </div>

                {/* Aggregations Section - Card Style */}
                <div style={{
                  background: "var(--bg-secondary)",
                  borderRadius: "var(--radius-lg)",
                  padding: "20px",
                  marginBottom: "20px",
                  border: "1px solid var(--border-default)"
                }}>
                  <CollapsibleHeader
                    icon={<span style={{ display: "flex", alignItems: "center", color: "var(--accent-purple)" }}>{VisualBuilderIcons.aggregate}</span>}
                    title="Aggregations"
                    count={vqAggregations.length}
                    collapsed={sectionsCollapsed.aggregations}
                    onToggle={() => setSectionsCollapsed({ ...sectionsCollapsed, aggregations: !sectionsCollapsed.aggregations })}
                    actionButton={
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setVqAggregations([...vqAggregations, { id: Date.now(), func: "COUNT", column: "", alias: "" }]);
                        }}
                        style={{ fontSize: "12px" }}
                      >
                        + Add Aggregation
                      </button>
                    }
                  />
                  
                  {!sectionsCollapsed.aggregations && (
                  <div>
                  {vqAggregations.length === 0 ? (
                    // Empty state - show message to add aggregation
                    <div style={{ 
                      padding: "20px", 
                      textAlign: "center", 
                      color: "var(--text-tertiary)",
                      fontSize: "13px",
                      border: "1px dashed var(--border-default)",
                      borderRadius: "var(--radius-md)"
                    }}>
                      No aggregations added. Click "+ Add Aggregation" to create one.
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
                          {a.func && (
                            <>
                              <select
                                className="form-select"
                                style={{ flex: 1 }}
                                value={a.column}
                                onChange={(e) => {
                                  const updated = vqAggregations.map((x) => x.id === a.id ? { ...x, column: e.target.value } : x);
                                  setVqAggregations(updated);
                                }}
                                required={a.func && a.func.toUpperCase() !== "COUNT" && a.func.toUpperCase() !== "COUNT DISTINCT"}
                              >
                                <option value="">{a.func && (a.func.toUpperCase() === "COUNT" || a.func.toUpperCase() === "COUNT DISTINCT") ? "* (COUNT only)" : "Select column..."}</option>
                                {(() => {
                                  // Show columns from all tables when multiple tables are involved
                                  const allAvailableColumns = [];
                                  const hasMultipleTables = vqTables.length > 1 || Object.keys(joinedTableColumns).length > 0;
                                  
                                  // Add main table columns
                                  const mainTable = vqTables.length > 0 ? vqTables[0].table : null;
                                  if (mainTable) {
                                    const mainCols = joinedTableColumns[mainTable] || tableColumns;
                                    mainCols.forEach((col) => {
                                      const displayName = hasMultipleTables ? `${mainTable}.${col.name}` : col.name;
                                      const value = hasMultipleTables ? `${mainTable}.${col.name}` : col.name;
                                      allAvailableColumns.push({ value, label: displayName });
                                    });
                                  } else {
                                    tableColumns.forEach((col) => {
                                      allAvailableColumns.push({ value: col.name, label: col.name });
                                    });
                                  }
                                  
                                  // Add columns from joined tables
                                  Object.entries(joinedTableColumns).forEach(([tableName, cols]) => {
                                    if (tableName !== mainTable) {
                                      cols.forEach((col) => {
                                        const displayName = hasMultipleTables ? `${tableName}.${col.name}` : col.name;
                                        const value = hasMultipleTables ? `${tableName}.${col.name}` : col.name;
                                        allAvailableColumns.push({ value, label: displayName });
                                      });
                                    }
                                  });
                                  
                                  return allAvailableColumns.map((item) => (
                                    <option key={item.value} value={item.value}>{item.label}</option>
                                  ));
                                })()}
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
                            </>
                          )}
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
                  )}
                </div>

                {/* Group By Section - Card Style */}
                <div style={{
                  background: "var(--bg-secondary)",
                  borderRadius: "var(--radius-lg)",
                  padding: "20px",
                  marginBottom: "20px",
                  border: "1px solid var(--border-default)"
                }}>
                  <CollapsibleHeader
                    icon={<span style={{ display: "flex", alignItems: "center", color: "var(--accent-blue)" }}>{VisualBuilderIcons.group}</span>}
                    title="Group By"
                    collapsed={sectionsCollapsed.groupBy}
                    onToggle={() => setSectionsCollapsed({ ...sectionsCollapsed, groupBy: !sectionsCollapsed.groupBy })}
                    actionButton={
                      !vqGroupBy && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            // Show the dropdown
                            setShowGroupByDropdown(true);
                          }}
                          style={{ fontSize: "12px" }}
                        >
                          + Add Column
                        </button>
                      )
                    }
                  />
                  
                  {!sectionsCollapsed.groupBy && (
                  <div>
                  {!vqGroupBy && !showGroupByDropdown ? (
                    <div style={{ 
                      padding: "20px", 
                      textAlign: "center", 
                      color: "var(--text-tertiary)",
                      fontSize: "13px",
                      border: "1px dashed var(--border-default)",
                      borderRadius: "var(--radius-md)"
                    }}>
                      No GROUP BY columns added. Click "+ Add Column" to add one.
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                        <select
                          className="form-select"
                          value=""
                          onChange={(e) => {
                            const selected = e.target.value;
                            if (selected) {
                              const currentGroups = vqGroupBy ? vqGroupBy.split(",").map(g => g.trim()).filter(Boolean) : [];
                              if (!currentGroups.includes(selected)) {
                                setVqGroupBy([...currentGroups, selected].join(", "));
                                setShowGroupByDropdown(true); // Keep dropdown visible for adding more
                              }
                              // Reset dropdown
                              e.target.value = "";
                            }
                          }}
                          style={{ flex: 1 }}
                        >
                          <option value="">Select column to add...</option>
                      {(() => {
                        // Show columns from all tables when multiple tables are involved
                        const allAvailableColumns = [];
                        const hasMultipleTables = vqTables.length > 1 || Object.keys(joinedTableColumns).length > 0;
                        const currentGroups = vqGroupBy ? vqGroupBy.split(",").map(g => g.trim()).filter(Boolean) : [];
                        
                        // Add main table columns
                        const mainTable = vqTables.length > 0 ? vqTables[0].table : null;
                        if (mainTable) {
                          const mainCols = joinedTableColumns[mainTable] || tableColumns;
                          mainCols.forEach((col) => {
                            const displayName = hasMultipleTables ? `${mainTable}.${col.name}` : col.name;
                            const value = hasMultipleTables ? `${mainTable}.${col.name}` : col.name;
                            if (!currentGroups.includes(value)) {
                              allAvailableColumns.push({ value, label: displayName });
                            }
                          });
                        } else {
                          tableColumns.forEach((col) => {
                            if (!currentGroups.includes(col.name)) {
                              allAvailableColumns.push({ value: col.name, label: col.name });
                            }
                          });
                        }
                        
                        // Add columns from joined tables
                        Object.entries(joinedTableColumns).forEach(([tableName, cols]) => {
                          if (tableName !== mainTable) {
                            cols.forEach((col) => {
                              const displayName = hasMultipleTables ? `${tableName}.${col.name}` : col.name;
                              const value = hasMultipleTables ? `${tableName}.${col.name}` : col.name;
                              if (!currentGroups.includes(value)) {
                                allAvailableColumns.push({ value, label: displayName });
                              }
                            });
                          }
                        });
                        
                        return allAvailableColumns.map((item) => (
                          <option key={item.value} value={item.value}>{item.label}</option>
                        ));
                      })()}
                        </select>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setVqGroupBy("");
                            setShowGroupByDropdown(false);
                          }}
                          style={{ fontSize: "12px" }}
                          title="Clear all"
                        >
                          Clear
                        </button>
                      </div>
                      {vqGroupBy && (
                        <div style={{ display: "flex", flexDirection: "column", gap: "4px", marginTop: "4px" }}>
                          {vqGroupBy.split(",").map((g, idx) => {
                            const col = g.trim();
                            if (!col) return null;
                            return (
                              <div
                                key={idx}
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  padding: "6px 12px",
                                  background: "var(--bg-tertiary)",
                                  borderRadius: "var(--radius-sm)",
                                  fontSize: "13px"
                                }}
                              >
                                <span>{col}</span>
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-sm"
                                  style={{ padding: "2px 6px", color: "var(--accent-red)" }}
                                  onClick={() => {
                                    const currentGroups = vqGroupBy.split(",").map(gr => gr.trim()).filter(Boolean);
                                    const updated = currentGroups.filter((_, i) => i !== idx).join(", ");
                                    setVqGroupBy(updated || "");
                                    if (!updated) {
                                      setShowGroupByDropdown(false);
                                    }
                                  }}
                                  title="Remove"
                                >
                                  ✕
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                  </div>
                  )}
                </div>

                {/* HAVING Section - Card Style */}
                <div style={{
                  background: "var(--bg-secondary)",
                  borderRadius: "var(--radius-lg)",
                  padding: "20px",
                  marginBottom: "20px",
                  border: "1px solid var(--border-default)"
                }}>
                  <CollapsibleHeader
                    icon={<span style={{ display: "flex", alignItems: "center", color: "var(--accent-yellow)" }}>{VisualBuilderIcons.having}</span>}
                    title="HAVING (filter on aggregates)"
                    count={vqHaving.length}
                    collapsed={sectionsCollapsed.having}
                    onToggle={() => setSectionsCollapsed({ ...sectionsCollapsed, having: !sectionsCollapsed.having })}
                    actionButton={
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setVqHaving([...vqHaving, { id: Date.now(), column: "", operator: ">", value: "", logic: "AND" }]);
                        }}
                        style={{ fontSize: "12px" }}
                      >
                        + Add HAVING
                      </button>
                    }
                  />
                  
                  {!sectionsCollapsed.having && (
                  <div>
                  {vqHaving.length === 0 ? (
                    <div style={{ 
                      padding: "16px", 
                      background: "var(--bg-tertiary)", 
                      borderRadius: "var(--radius-md)", 
                      fontSize: "13px", 
                      color: "var(--text-tertiary)",
                      textAlign: "center",
                      border: "1px dashed var(--border-default)"
                    }}>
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
                  )}
                </div>

                {/* Order By Section - Card Style */}
                <div style={{
                  background: "var(--bg-secondary)",
                  borderRadius: "var(--radius-lg)",
                  padding: "20px",
                  marginBottom: "20px",
                  border: "1px solid var(--border-default)"
                }}>
                  <CollapsibleHeader
                    icon={<span style={{ display: "flex", alignItems: "center", color: "var(--accent-blue)" }}>{VisualBuilderIcons.sort}</span>}
                    title="Order By"
                    count={vqOrderBys.length}
                    collapsed={sectionsCollapsed.orderBy}
                    onToggle={() => setSectionsCollapsed({ ...sectionsCollapsed, orderBy: !sectionsCollapsed.orderBy })}
                    actionButton={
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setVqOrderBys([...vqOrderBys, { id: Date.now(), column: "", direction: "DESC" }]);
                        }}
                        style={{ fontSize: "12px" }}
                      >
                        + Add Sort
                      </button>
                    }
                  />
                  
                  {!sectionsCollapsed.orderBy && (
                  <div>
                  {vqOrderBys.length === 0 ? (
                    // Simple mode - single order by (legacy)
                    <div className="form-row" style={{ flexWrap: "wrap", gap: "12px" }}>
                      <div className="form-group" style={{ flex: "1 1 200px", minWidth: 0 }}>
                        <select
                          className="form-select"
                          value={vqOrderBy}
                          onChange={(e) => setVqOrderBy(e.target.value)}
                          style={{ width: "100%" }}
                        >
                          <option value="">No ordering</option>
                          {/* Regular columns */}
                          {vqColumns && vqColumns !== "*" && vqColumns.split(",").map((c) => c.trim()).filter(Boolean).map((col) => (
                            <option key={col} value={col}>{col}</option>
                          ))}
                          {tableColumns.map((col) => (
                            <option key={col.name} value={col.name}>{col.name}</option>
                          ))}
                          {/* Aggregates and aliases */}
                          {vqAggregations.length > 0 && (
                            <optgroup label="Aggregates">
                              {vqAggregations.map((agg) => {
                                const alias = agg.alias || `${agg.func.toLowerCase()}_${agg.column || "all"}`;
                                const displayName = agg.alias || `${agg.func}(${agg.column || "*"})`;
                                return (
                                  <option key={`agg_${agg.id}`} value={alias}>{displayName}</option>
                                );
                              })}
                            </optgroup>
                          )}
                        </select>
                      </div>
                      <div className="form-group" style={{ flex: "0 0 120px" }}>
                        <select
                          className="form-select"
                          value={vqOrderDir}
                          onChange={(e) => setVqOrderDir(e.target.value)}
                          style={{ width: "100%" }}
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
                            {/* Regular columns */}
                            {vqColumns && vqColumns !== "*" && vqColumns.split(",").map((c) => c.trim()).filter(Boolean).map((col) => (
                              <option key={col} value={col}>{col}</option>
                            ))}
                            {tableColumns.map((col) => (
                              <option key={col.name} value={col.name}>{col.name}</option>
                            ))}
                            {/* Aggregates and aliases */}
                            {vqAggregations.length > 0 && (
                              <optgroup label="Aggregates">
                                {vqAggregations.map((agg) => {
                                  const alias = agg.alias || `${agg.func.toLowerCase()}_${agg.column || "all"}`;
                                  const displayName = agg.alias || `${agg.func}(${agg.column || "*"})`;
                                  return (
                                    <option key={`agg_${agg.id}`} value={alias}>{displayName}</option>
                                  );
                                })}
                              </optgroup>
                            )}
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
                  <ErrorDisplay error={vqError} />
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
                    {canCreateQuery(user) && (
                      <button
                        className="btn btn-secondary"
                        onClick={() => setShowSaveQueryModal(true)}
                        style={{ marginLeft: "8px" }}
                      >
                        Save Query
                      </button>
                    )}
                </>
              )}
              {!editWidgetId && queryMode !== "visual" && canCreateQuery(user) && (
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

      {/* Error Display */}
      {jobError && (
        <div style={{ marginBottom: "20px" }}>
          <ErrorDisplay error={jobError} />
        </div>
      )}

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
          <Link href="/saved-queries" className="btn btn-ghost btn-sm">View All</Link>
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
