"use client";

import React, { useState, useCallback, useMemo, useEffect } from "react";
import {
  ReactFlow,
  MiniMap,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  addEdge,
  Handle,
  Position,
  MarkerType,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

// ============================================================================
// TABLE NODE COMPONENT
// ============================================================================
function TableNode({ data, selected }) {
  const {
    tableName,
    catalog,
    schema,
    columns,
    selectedColumns,
    onColumnToggle,
    onPreviewData,
    sampleData,
    showingSample,
  } = data;

  const fullTableName = catalog ? `${catalog}.${schema || "public"}.${tableName}` : tableName;

  return (
    <div
      className={`schema-table-node ${selected ? "selected" : ""}`}
      style={{
        background: "var(--bg-secondary)",
        border: selected ? "2px solid var(--accent-blue)" : "1px solid var(--border-default)",
        borderRadius: "8px",
        minWidth: "220px",
        boxShadow: selected ? "0 4px 20px rgba(59, 130, 246, 0.3)" : "var(--shadow-md)",
        overflow: "hidden",
      }}
    >
      {/* Table Header */}
      <div
        style={{
          background: "linear-gradient(135deg, var(--accent-blue), var(--accent-purple))",
          padding: "10px 14px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "8px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" width="16" height="16">
            <rect x="3" y="3" width="18" height="18" rx="2"/>
            <line x1="3" y1="9" x2="21" y2="9"/>
            <line x1="9" y1="3" x2="9" y2="21"/>
          </svg>
          <span style={{ color: "white", fontWeight: "600", fontSize: "13px" }}>{tableName}</span>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onPreviewData && onPreviewData(fullTableName);
          }}
          style={{
            background: "rgba(255,255,255,0.2)",
            border: "none",
            borderRadius: "4px",
            padding: "4px 8px",
            color: "white",
            fontSize: "10px",
            cursor: "pointer",
          }}
          title="Preview sample data"
        >
          Preview
        </button>
      </div>

      {/* Catalog/Schema indicator */}
      {catalog && (
        <div style={{
          padding: "4px 14px",
          fontSize: "10px",
          color: "var(--text-tertiary)",
          background: "var(--bg-tertiary)",
          borderBottom: "1px solid var(--border-subtle)",
        }}>
          {catalog}.{schema || "public"}
        </div>
      )}

      {/* Columns */}
      <div style={{ padding: "8px 0", maxHeight: "300px", overflowY: "auto" }}>
        {columns && columns.map((col, idx) => {
          const isSelected = selectedColumns?.includes(col.name);
          const isPrimaryKey = col.is_primary_key || col.name === "id";
          const isForeignKey = col.name.endsWith("_id") && col.name !== "id";

          return (
            <div
              key={col.name}
              style={{
                display: "flex",
                alignItems: "center",
                padding: "6px 14px",
                gap: "8px",
                cursor: "pointer",
                background: isSelected ? "rgba(59, 130, 246, 0.1)" : "transparent",
                borderLeft: isSelected ? "3px solid var(--accent-blue)" : "3px solid transparent",
                transition: "all 0.15s ease",
              }}
              onClick={(e) => {
                e.stopPropagation();
                onColumnToggle && onColumnToggle(fullTableName, col.name);
              }}
            >
              {/* Handle for connections (left side for foreign keys) */}
              {isForeignKey && (
                <Handle
                  type="source"
                  position={Position.Left}
                  id={`${col.name}-left`}
                  style={{
                    background: "var(--accent-amber)",
                    width: "10px",
                    height: "10px",
                    left: "-5px",
                  }}
                />
              )}

              {/* Checkbox */}
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => {}}
                style={{ accentColor: "var(--accent-blue)", cursor: "pointer" }}
              />

              {/* Key indicator */}
              {isPrimaryKey && (
                <svg viewBox="0 0 24 24" fill="var(--accent-amber)" width="12" height="12">
                  <path d="M7 14l5-5 5 5z"/>
                  <circle cx="12" cy="8" r="3"/>
                </svg>
              )}
              {isForeignKey && !isPrimaryKey && (
                <svg viewBox="0 0 24 24" fill="var(--accent-purple)" width="12" height="12">
                  <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
                </svg>
              )}

              {/* Column name */}
              <span style={{
                flex: 1,
                fontSize: "12px",
                color: isSelected ? "var(--text-primary)" : "var(--text-secondary)",
                fontWeight: isSelected ? "500" : "400",
              }}>
                {col.name}
              </span>

              {/* Data type */}
              <span style={{
                fontSize: "10px",
                color: "var(--text-tertiary)",
                background: "var(--bg-tertiary)",
                padding: "2px 6px",
                borderRadius: "4px",
                fontFamily: "var(--font-mono)",
              }}>
                {col.data_type?.split("(")[0]?.toUpperCase()?.slice(0, 6) || "?"}
              </span>

              {/* Handle for connections (right side for primary keys) */}
              {(isPrimaryKey || col.name === "id") && (
                <Handle
                  type="target"
                  position={Position.Right}
                  id={`${col.name}-right`}
                  style={{
                    background: "var(--accent-green)",
                    width: "10px",
                    height: "10px",
                    right: "-5px",
                  }}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Sample Data Preview */}
      {showingSample && sampleData && sampleData.length > 0 && (
        <div style={{
          borderTop: "1px solid var(--border-subtle)",
          padding: "8px",
          background: "var(--bg-tertiary)",
          maxHeight: "150px",
          overflowY: "auto",
        }}>
          <div style={{ fontSize: "10px", color: "var(--text-tertiary)", marginBottom: "6px", fontWeight: "600" }}>
            Sample Data ({sampleData.length} rows)
          </div>
          <table style={{ width: "100%", fontSize: "10px", borderCollapse: "collapse" }}>
            <tbody>
              {sampleData.slice(0, 3).map((row, rowIdx) => (
                <tr key={rowIdx} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                  {Object.entries(row).slice(0, 3).map(([key, val], colIdx) => (
                    <td key={colIdx} style={{ padding: "4px", color: "var(--text-secondary)" }}>
                      {String(val)?.slice(0, 15) || "null"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// MAIN SCHEMA CANVAS COMPONENT
// ============================================================================
export default function SchemaCanvas({
  tables = [],
  catalog = null,
  onQueryChange,
  onRunQuery,
  dataSourceId,
}) {
  // Nodes = tables on canvas
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  // Edges = JOIN connections
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  // Selected columns per table
  const [selectedColumns, setSelectedColumns] = useState({});
  // Sample data cache
  const [sampleDataCache, setSampleDataCache] = useState({});
  const [showingSampleFor, setShowingSampleFor] = useState(null);
  // Available tables (not yet on canvas)
  const [availableTables, setAvailableTables] = useState([]);
  // Generated SQL
  const [generatedSQL, setGeneratedSQL] = useState("");
  // Filters
  const [filters, setFilters] = useState([]);
  // Aggregations
  const [aggregations, setAggregations] = useState([]);
  // Group By
  const [groupBy, setGroupBy] = useState([]);
  // Order By
  const [orderBy, setOrderBy] = useState({ column: "", direction: "DESC" });
  // Limit
  const [limit, setLimit] = useState(100);

  // Node types
  const nodeTypes = useMemo(() => ({ tableNode: TableNode }), []);

  // Initialize available tables when tables prop changes
  useEffect(() => {
    setAvailableTables(tables);
  }, [tables]);

  // Handle column toggle
  const handleColumnToggle = useCallback((tableName, columnName) => {
    setSelectedColumns((prev) => {
      const tableColumns = prev[tableName] || [];
      const newColumns = tableColumns.includes(columnName)
        ? tableColumns.filter((c) => c !== columnName)
        : [...tableColumns, columnName];
      return { ...prev, [tableName]: newColumns };
    });
  }, []);

  // Handle preview data
  const handlePreviewData = useCallback(async (tableName) => {
    if (sampleDataCache[tableName]) {
      setShowingSampleFor(showingSampleFor === tableName ? null : tableName);
      return;
    }

    try {
      // Fetch sample data
      const res = await fetch("http://127.0.0.1:8000/api/visual-query/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          data_source_id: dataSourceId,
          visual: {
            table: tableName,
            columns: ["*"],
            limit: 5,
          },
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const rows = data.rows || [];
        const columns = data.columns || [];
        const formatted = rows.map((row) => {
          const obj = {};
          columns.forEach((col, idx) => {
            obj[col] = row[idx];
          });
          return obj;
        });
        setSampleDataCache((prev) => ({ ...prev, [tableName]: formatted }));
        setShowingSampleFor(tableName);
      }
    } catch (err) {
      console.error("Failed to fetch sample data:", err);
    }
  }, [dataSourceId, sampleDataCache, showingSampleFor]);

  // Add table to canvas
  const addTableToCanvas = useCallback(async (table) => {
    const existingNodes = nodes.length;
    const xOffset = (existingNodes % 3) * 280 + 50;
    const yOffset = Math.floor(existingNodes / 3) * 350 + 50;

    const fullName = table.fullName || table.table || table.name;
    let columns = table.columns || [];

    // If no columns, try to fetch them
    if (columns.length === 0 && dataSourceId) {
      try {
        const tableName = table.table || table.name;
        const res = await fetch(`http://127.0.0.1:8000/api/data-sources/${dataSourceId}/tables/${tableName}/columns`);
        if (res.ok) {
          columns = await res.json();
        }
      } catch (err) {
        console.log("Could not fetch columns for", fullName);
      }
    }

    const newNode = {
      id: fullName,
      type: "tableNode",
      position: { x: xOffset, y: yOffset },
      data: {
        tableName: table.table || table.name,
        catalog: table.catalog,
        schema: table.schema || "public",
        columns: columns,
        selectedColumns: selectedColumns[fullName] || [],
        onColumnToggle: handleColumnToggle,
        onPreviewData: handlePreviewData,
        sampleData: sampleDataCache[fullName],
        showingSample: showingSampleFor === fullName,
      },
    };

    setNodes((nds) => [...nds, newNode]);
    setAvailableTables((prev) => prev.filter((t) => (t.fullName || t.table || t.name) !== fullName));
  }, [nodes, selectedColumns, handleColumnToggle, handlePreviewData, sampleDataCache, showingSampleFor, setNodes, dataSourceId]);

  // Remove table from canvas
  const removeTableFromCanvas = useCallback((tableId) => {
    setNodes((nds) => nds.filter((n) => n.id !== tableId));
    setEdges((eds) => eds.filter((e) => e.source !== tableId && e.target !== tableId));
    
    // Find the table data and add back to available
    const removedNode = nodes.find((n) => n.id === tableId);
    if (removedNode) {
      setAvailableTables((prev) => [...prev, {
        fullName: tableId,
        table: removedNode.data.tableName,
        catalog: removedNode.data.catalog,
        schema: removedNode.data.schema,
        columns: removedNode.data.columns,
      }]);
    }
    
    // Clear selected columns for this table
    setSelectedColumns((prev) => {
      const { [tableId]: _, ...rest } = prev;
      return rest;
    });
  }, [nodes, setNodes, setEdges]);

  // Handle new edge connection (JOIN)
  const onConnect = useCallback((params) => {
    const newEdge = {
      ...params,
      type: "smoothstep",
      animated: true,
      style: { stroke: "var(--accent-green)", strokeWidth: 2 },
      markerEnd: { type: MarkerType.ArrowClosed, color: "var(--accent-green)" },
      label: "JOIN",
      labelStyle: { fill: "var(--text-secondary)", fontSize: 10 },
      labelBgStyle: { fill: "var(--bg-secondary)" },
    };
    setEdges((eds) => addEdge(newEdge, eds));
  }, [setEdges]);

  // Update nodes when selected columns change
  useEffect(() => {
    setNodes((nds) =>
      nds.map((node) => ({
        ...node,
        data: {
          ...node.data,
          selectedColumns: selectedColumns[node.id] || [],
          sampleData: sampleDataCache[node.id],
          showingSample: showingSampleFor === node.id,
        },
      }))
    );
  }, [selectedColumns, sampleDataCache, showingSampleFor, setNodes]);

  // Generate SQL from visual state
  useEffect(() => {
    if (nodes.length === 0) {
      setGeneratedSQL("");
      return;
    }

    // Build SELECT clause
    const selectParts = [];
    const firstNode = nodes[0];
    const firstAlias = firstNode.data.tableName.charAt(0).toLowerCase();

    // If we have aggregations, we need to be more careful about what goes in SELECT
    const hasAggregations = aggregations.length > 0;

    // Add selected columns (these should be in GROUP BY if we have aggregations)
    nodes.forEach((node) => {
      const tableName = node.id;
      const alias = node.data.tableName.charAt(0).toLowerCase();
      const cols = selectedColumns[tableName] || [];
      
      if (cols.length > 0) {
        cols.forEach((col) => {
          selectParts.push(`${alias}.${col}`);
        });
      } else if (!hasAggregations) {
        // Only select all if no aggregations
        selectParts.push(`${alias}.*`);
      }
    });

    // Add aggregation functions
    if (hasAggregations) {
      aggregations.forEach((agg) => {
        if (agg.func) {
          const col = agg.column === "*" ? "*" : agg.column;
          const aliasName = agg.column === "*" 
            ? `${agg.func.toLowerCase()}_all`
            : `${agg.func.toLowerCase()}_${agg.column.split('.').pop()}`;
          selectParts.push(`${agg.func}(${col}) AS ${aliasName}`);
        }
      });
    }

    // Build FROM clause
    let fromClause = `FROM ${firstNode.id} ${firstAlias}`;

    // Build JOIN clauses from edges
    const joinClauses = [];
    const processedNodes = new Set([firstNode.id]);
    
    edges.forEach((edge) => {
      const sourceNode = nodes.find((n) => n.id === edge.source);
      const targetNode = nodes.find((n) => n.id === edge.target);
      if (sourceNode && targetNode) {
        const sourceAlias = sourceNode.data.tableName.charAt(0).toLowerCase();
        const targetAlias = targetNode.data.tableName.charAt(0).toLowerCase();
        const sourceCol = edge.sourceHandle?.replace("-left", "").replace("-right", "") || "id";
        const targetCol = edge.targetHandle?.replace("-left", "").replace("-right", "") || "id";
        
        // Determine which table to join
        if (!processedNodes.has(targetNode.id)) {
          joinClauses.push(`INNER JOIN ${targetNode.id} ${targetAlias} ON ${sourceAlias}.${sourceCol} = ${targetAlias}.${targetCol}`);
          processedNodes.add(targetNode.id);
        } else if (!processedNodes.has(sourceNode.id)) {
          joinClauses.push(`INNER JOIN ${sourceNode.id} ${sourceAlias} ON ${targetAlias}.${targetCol} = ${sourceAlias}.${sourceCol}`);
          processedNodes.add(sourceNode.id);
        }
      }
    });

    // Build WHERE clause from filters
    const whereParts = [];
    filters.forEach((f) => {
      if (f.column && f.operator) {
        if (f.operator === "IS NOT NULL" || f.operator === "IS NULL") {
          whereParts.push(`${f.column} ${f.operator}`);
        } else if (f.value !== undefined && f.value !== "") {
          // Check if value is numeric
          const isNumeric = !isNaN(f.value) && !isNaN(parseFloat(f.value));
          const formattedValue = isNumeric ? f.value : `'${f.value}'`;
          whereParts.push(`${f.column} ${f.operator} ${formattedValue}`);
        }
      }
    });

    // Build GROUP BY clause - use selected columns if aggregations exist
    let groupByClause = "";
    if (hasAggregations) {
      const groupByCols = groupBy.filter(Boolean);
      // Auto-add selected columns to GROUP BY if not already there
      selectParts.forEach((part) => {
        if (!part.includes("(") && !groupByCols.includes(part)) {
          // It's a regular column, not an aggregation
          const cleanCol = part.trim();
          if (cleanCol && !cleanCol.includes("*") && !groupByCols.includes(cleanCol)) {
            groupByCols.push(cleanCol);
          }
        }
      });
      if (groupByCols.length > 0) {
        groupByClause = `GROUP BY ${groupByCols.join(", ")}`;
      }
    }

    // Build ORDER BY clause
    let orderByClause = "";
    if (orderBy.column) {
      // Handle aggregation result ordering
      if (orderBy.column.endsWith("_result")) {
        const aggFunc = orderBy.column.replace("_result", "").toUpperCase();
        const matchingAgg = aggregations.find(a => a.func === aggFunc);
        if (matchingAgg) {
          const col = matchingAgg.column === "*" ? "*" : matchingAgg.column;
          orderByClause = `ORDER BY ${aggFunc}(${col}) ${orderBy.direction}`;
        }
      } else {
        orderByClause = `ORDER BY ${orderBy.column} ${orderBy.direction}`;
      }
    }

    // Build LIMIT clause
    const limitClause = limit ? `LIMIT ${limit}` : "";

    // Assemble full SQL with proper formatting
    const sqlParts = [
      `SELECT`,
      `    ${selectParts.length > 0 ? selectParts.join(",\n    ") : "*"}`,
      fromClause,
      ...joinClauses,
      whereParts.length > 0 ? `WHERE ${whereParts.join("\n  AND ")}` : "",
      groupByClause,
      orderByClause,
      limitClause,
    ].filter(Boolean);

    const sql = sqlParts.join("\n");

    setGeneratedSQL(sql);
    onQueryChange && onQueryChange(sql);
  }, [nodes, edges, selectedColumns, filters, aggregations, groupBy, orderBy, limit, onQueryChange]);

  // Add filter
  const addFilter = () => {
    setFilters([...filters, { id: Date.now(), column: "", operator: "=", value: "" }]);
  };

  // Update filter
  const updateFilter = (id, field, value) => {
    setFilters(filters.map((f) => (f.id === id ? { ...f, [field]: value } : f)));
  };

  // Remove filter
  const removeFilter = (id) => {
    setFilters(filters.filter((f) => f.id !== id));
  };

  // Get all columns from nodes for dropdowns
  const allColumns = useMemo(() => {
    const cols = [];
    nodes.forEach((node) => {
      const alias = node.data.tableName.charAt(0).toLowerCase();
      (node.data.columns || []).forEach((col) => {
        cols.push({ value: `${alias}.${col.name}`, label: `${node.data.tableName}.${col.name}` });
      });
    });
    return cols;
  }, [nodes]);

  return (
    <div style={{ display: "flex", height: "100%", gap: "16px" }}>
      {/* Left Panel - Available Tables & Query Options */}
      <div style={{
        width: "280px",
        minWidth: "280px",
        background: "var(--bg-secondary)",
        borderRadius: "var(--radius-lg)",
        border: "1px solid var(--border-subtle)",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}>
        <div style={{
          padding: "12px 16px",
          borderBottom: "1px solid var(--border-subtle)",
          fontSize: "13px",
          fontWeight: "600",
          flexShrink: 0,
        }}>
          Available Tables
        </div>
        <div style={{ maxHeight: "200px", overflow: "auto", padding: "8px", flexShrink: 0 }}>
          {availableTables.length === 0 ? (
            <div style={{ padding: "16px", textAlign: "center", color: "var(--text-tertiary)", fontSize: "12px" }}>
              All tables are on canvas
            </div>
          ) : (
            availableTables.map((table) => {
              const name = table.table || table.name;
              const fullName = table.fullName || name;
              return (
                <div
                  key={fullName}
                  onClick={() => addTableToCanvas(table)}
                  style={{
                    padding: "10px 12px",
                    background: "var(--bg-tertiary)",
                    borderRadius: "var(--radius-md)",
                    marginBottom: "6px",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    fontSize: "12px",
                    transition: "all 0.15s ease",
                  }}
                  className="schema-table-item"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-blue)" strokeWidth="2" width="14" height="14">
                    <rect x="3" y="3" width="18" height="18" rx="2"/>
                    <line x1="3" y1="9" x2="21" y2="9"/>
                  </svg>
                  <span style={{ flex: 1, color: "var(--text-secondary)" }}>{name}</span>
                  <svg viewBox="0 0 24 24" fill="none" stroke="var(--text-tertiary)" strokeWidth="2" width="12" height="12">
                    <line x1="12" y1="5" x2="12" y2="19"/>
                    <line x1="5" y1="12" x2="19" y2="12"/>
                  </svg>
                </div>
              );
            })
          )}
        </div>

        {/* Query Options - Scrollable Container */}
        <div style={{ 
          flex: 1, 
          overflow: "auto", 
          borderTop: "1px solid var(--border-subtle)",
        }}>

        {/* Aggregations Panel */}
        <div style={{
          padding: "12px",
          borderBottom: "1px solid var(--border-subtle)",
        }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
            <span style={{ fontSize: "12px", fontWeight: "600" }}>Aggregations</span>
            <button
              onClick={() => setAggregations([...aggregations, { id: Date.now(), func: "COUNT", column: "*", alias: "" }])}
              style={{
                background: "var(--bg-tertiary)",
                border: "1px solid var(--border-default)",
                borderRadius: "4px",
                padding: "2px 6px",
                fontSize: "10px",
                cursor: "pointer",
                color: "var(--text-secondary)",
              }}
            >
              + Add
            </button>
          </div>
          {aggregations.map((agg) => (
            <div key={agg.id} style={{ display: "flex", gap: "4px", marginBottom: "6px", fontSize: "11px", flexWrap: "wrap" }}>
              <select
                value={agg.func}
                onChange={(e) => setAggregations(aggregations.map(a => a.id === agg.id ? { ...a, func: e.target.value } : a))}
                style={{ width: "70px", padding: "6px 4px", fontSize: "11px", background: "var(--bg-tertiary)", border: "1px solid var(--border-default)", borderRadius: "4px", color: "var(--accent-blue)", fontWeight: "600" }}
              >
                <option value="COUNT">COUNT</option>
                <option value="SUM">SUM</option>
                <option value="AVG">AVG</option>
                <option value="MIN">MIN</option>
                <option value="MAX">MAX</option>
              </select>
              <select
                value={agg.column}
                onChange={(e) => setAggregations(aggregations.map(a => a.id === agg.id ? { ...a, column: e.target.value } : a))}
                style={{ flex: 1, minWidth: "120px", padding: "6px 4px", fontSize: "11px", background: "var(--bg-tertiary)", border: "1px solid var(--border-default)", borderRadius: "4px", color: "var(--text-secondary)" }}
                title={agg.column}
              >
                <option value="*">* (all rows)</option>
                {allColumns.map((c) => (
                  <option key={c.value} value={c.value}>{c.label.split('.').pop()}</option>
                ))}
              </select>
              <button
                onClick={() => setAggregations(aggregations.filter(a => a.id !== agg.id))}
                style={{ padding: "4px 8px", background: "none", border: "none", color: "var(--accent-red)", cursor: "pointer", fontSize: "14px", fontWeight: "bold" }}
              >
                ×
              </button>
            </div>
          ))}
          {aggregations.length === 0 && (
            <div style={{ fontSize: "10px", color: "var(--text-tertiary)", padding: "4px 0" }}>
              Add COUNT, SUM, AVG...
            </div>
          )}
        </div>

        {/* GROUP BY Panel */}
        <div style={{
          borderTop: "1px solid var(--border-subtle)",
          padding: "12px",
        }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
            <span style={{ fontSize: "12px", fontWeight: "600" }}>Group By</span>
            <button
              onClick={() => setGroupBy([...groupBy, ""])}
              style={{
                background: "var(--bg-tertiary)",
                border: "1px solid var(--border-default)",
                borderRadius: "4px",
                padding: "2px 6px",
                fontSize: "10px",
                cursor: "pointer",
                color: "var(--text-secondary)",
              }}
            >
              + Add
            </button>
          </div>
          {groupBy.map((col, idx) => (
            <div key={idx} style={{ display: "flex", gap: "4px", marginBottom: "6px", fontSize: "11px" }}>
              <select
                value={col}
                onChange={(e) => {
                  const newGroupBy = [...groupBy];
                  newGroupBy[idx] = e.target.value;
                  setGroupBy(newGroupBy);
                }}
                style={{ flex: 1, padding: "6px 4px", fontSize: "11px", background: "var(--bg-tertiary)", border: "1px solid var(--border-default)", borderRadius: "4px", color: "var(--text-secondary)" }}
                title={col}
              >
                <option value="">Select column...</option>
                {allColumns.map((c) => (
                  <option key={c.value} value={c.value}>{c.label.split('.').pop()}</option>
                ))}
              </select>
              <button
                onClick={() => setGroupBy(groupBy.filter((_, i) => i !== idx))}
                style={{ padding: "4px 8px", background: "none", border: "none", color: "var(--accent-red)", cursor: "pointer", fontSize: "14px", fontWeight: "bold" }}
              >
                ×
              </button>
            </div>
          ))}
          {groupBy.length === 0 && (
            <div style={{ fontSize: "10px", color: "var(--text-tertiary)", padding: "4px 0" }}>
              Required with aggregations
            </div>
          )}
        </div>

        {/* Filters Panel */}
        <div style={{
          borderTop: "1px solid var(--border-subtle)",
          padding: "12px",
        }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
            <span style={{ fontSize: "12px", fontWeight: "600" }}>Filters (WHERE)</span>
            <button
              onClick={addFilter}
              style={{
                background: "var(--bg-tertiary)",
                border: "1px solid var(--border-default)",
                borderRadius: "4px",
                padding: "2px 6px",
                fontSize: "10px",
                cursor: "pointer",
                color: "var(--text-secondary)",
              }}
            >
              + Add
            </button>
          </div>
          {filters.map((f) => (
            <div key={f.id} style={{ display: "flex", gap: "4px", marginBottom: "8px", fontSize: "11px", flexWrap: "wrap" }}>
              <select
                value={f.column}
                onChange={(e) => updateFilter(f.id, "column", e.target.value)}
                style={{ flex: "1 1 100%", padding: "6px 4px", fontSize: "11px", background: "var(--bg-tertiary)", border: "1px solid var(--border-default)", borderRadius: "4px", color: "var(--text-secondary)", marginBottom: "4px" }}
                title={f.column}
              >
                <option value="">Select column...</option>
                {allColumns.map((c) => (
                  <option key={c.value} value={c.value}>{c.label.split('.').pop()}</option>
                ))}
              </select>
              <select
                value={f.operator}
                onChange={(e) => updateFilter(f.id, "operator", e.target.value)}
                style={{ width: "90px", padding: "6px 4px", fontSize: "11px", background: "var(--bg-tertiary)", border: "1px solid var(--border-default)", borderRadius: "4px", color: "var(--accent-blue)", fontWeight: "500" }}
              >
                <option value="=">=</option>
                <option value="!=">≠</option>
                <option value=">">&gt;</option>
                <option value="<">&lt;</option>
                <option value=">=">≥</option>
                <option value="<=">≤</option>
                <option value="LIKE">LIKE</option>
                <option value="IS NOT NULL">NOT NULL</option>
                <option value="IS NULL">IS NULL</option>
              </select>
              {!["IS NOT NULL", "IS NULL"].includes(f.operator) && (
                <input
                  type="text"
                  value={f.value}
                  onChange={(e) => updateFilter(f.id, "value", e.target.value)}
                  placeholder="value"
                  style={{ flex: 1, minWidth: "80px", padding: "6px 4px", fontSize: "11px", background: "var(--bg-tertiary)", border: "1px solid var(--border-default)", borderRadius: "4px", color: "var(--text-primary)" }}
                />
              )}
              <button
                onClick={() => removeFilter(f.id)}
                style={{ padding: "4px 8px", background: "none", border: "none", color: "var(--accent-red)", cursor: "pointer", fontSize: "14px", fontWeight: "bold" }}
              >
                ×
              </button>
            </div>
          ))}
        </div>

        {/* ORDER BY Panel */}
        <div style={{
          padding: "12px",
          borderBottom: "1px solid var(--border-subtle)",
        }}>
          <div style={{ fontSize: "12px", fontWeight: "600", marginBottom: "8px" }}>Order By</div>
          <div style={{ display: "flex", gap: "4px", fontSize: "11px", flexWrap: "wrap" }}>
            <select
              value={orderBy.column}
              onChange={(e) => setOrderBy({ ...orderBy, column: e.target.value })}
              style={{ flex: "1 1 100%", padding: "6px 4px", fontSize: "11px", background: "var(--bg-tertiary)", border: "1px solid var(--border-default)", borderRadius: "4px", color: "var(--text-secondary)", marginBottom: "4px" }}
            >
              <option value="">None</option>
              <optgroup label="Columns">
                {allColumns.map((c) => (
                  <option key={c.value} value={c.value}>{c.label.split('.').pop()}</option>
                ))}
              </optgroup>
              {aggregations.length > 0 && (
                <optgroup label="Aggregations">
                  {aggregations.map((agg) => (
                    <option key={`agg-${agg.id}`} value={`${agg.func.toLowerCase()}_result`}>
                      {agg.func}({agg.column === "*" ? "*" : agg.column.split('.').pop()})
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            <select
              value={orderBy.direction}
              onChange={(e) => setOrderBy({ ...orderBy, direction: e.target.value })}
              style={{ width: "80px", padding: "6px 4px", fontSize: "11px", background: "var(--bg-tertiary)", border: "1px solid var(--border-default)", borderRadius: "4px", color: "var(--accent-purple)", fontWeight: "500" }}
            >
              <option value="DESC">DESC ↓</option>
              <option value="ASC">ASC ↑</option>
            </select>
          </div>
        </div>

        {/* Limit */}
        <div style={{ padding: "12px", display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{ fontSize: "11px", color: "var(--text-secondary)" }}>Limit:</span>
          <input
            type="number"
            value={limit}
            onChange={(e) => setLimit(parseInt(e.target.value) || 100)}
            style={{
              width: "70px",
              padding: "4px 8px",
              fontSize: "11px",
              background: "var(--bg-tertiary)",
              border: "1px solid var(--border-default)",
              borderRadius: "4px",
              color: "var(--text-primary)",
            }}
          />
        </div>

        </div>{/* End Query Options Scrollable Container */}
      </div>

      {/* Center - Canvas */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "12px" }}>
        {/* Canvas Area */}
        <div style={{
          flex: 1,
          background: "var(--bg-tertiary)",
          borderRadius: "var(--radius-lg)",
          border: "1px solid var(--border-subtle)",
          overflow: "hidden",
          position: "relative",
        }}>
          {nodes.length === 0 ? (
            <div style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              color: "var(--text-tertiary)",
              gap: "12px",
            }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="48" height="48">
                <rect x="3" y="3" width="7" height="7" rx="1"/>
                <rect x="14" y="3" width="7" height="7" rx="1"/>
                <rect x="3" y="14" width="7" height="7" rx="1"/>
                <rect x="14" y="14" width="7" height="7" rx="1"/>
                <path d="M10 6.5h4M6.5 10v4M17.5 10v4M10 17.5h4" strokeDasharray="2 2"/>
              </svg>
              <div style={{ fontSize: "14px" }}>Click tables on the left to add them to the canvas</div>
              <div style={{ fontSize: "12px", opacity: 0.7 }}>Drag lines between columns to create JOINs</div>
            </div>
          ) : (
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              nodeTypes={nodeTypes}
              fitView
              snapToGrid
              snapGrid={[20, 20]}
              defaultEdgeOptions={{
                type: "smoothstep",
                animated: true,
              }}
              style={{ background: "var(--bg-tertiary)" }}
            >
              <Background color="var(--border-subtle)" gap={20} />
              <Controls
                style={{
                  background: "var(--bg-secondary)",
                  borderRadius: "var(--radius-md)",
                  border: "1px solid var(--border-default)",
                }}
              />
              <MiniMap
                style={{
                  background: "var(--bg-secondary)",
                  borderRadius: "var(--radius-md)",
                  border: "1px solid var(--border-default)",
                }}
                nodeColor={(n) => n.selected ? "var(--accent-blue)" : "var(--accent-purple)"}
              />
            </ReactFlow>
          )}
        </div>

        {/* SQL Preview */}
        <div style={{
          background: "var(--bg-secondary)",
          borderRadius: "var(--radius-lg)",
          border: "1px solid var(--border-subtle)",
          overflow: "hidden",
        }}>
          <div style={{
            padding: "10px 16px",
            borderBottom: "1px solid var(--border-subtle)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}>
            <span style={{ fontSize: "12px", fontWeight: "600" }}>Generated SQL</span>
            <button
              onClick={() => onRunQuery && onRunQuery(generatedSQL)}
              disabled={!generatedSQL}
              className="btn btn-primary btn-sm"
              style={{ padding: "6px 16px" }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                <polygon points="5,3 19,12 5,21" fill="currentColor"/>
              </svg>
              Run Query
            </button>
          </div>
          <pre style={{
            margin: 0,
            padding: "12px 16px",
            fontSize: "12px",
            fontFamily: "var(--font-mono)",
            color: "var(--text-secondary)",
            background: "var(--bg-tertiary)",
            maxHeight: "150px",
            overflow: "auto",
            whiteSpace: "pre-wrap",
          }}>
            {generatedSQL || "-- Select tables and columns to generate SQL"}
          </pre>
        </div>
      </div>
    </div>
  );
}

