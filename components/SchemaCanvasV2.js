"use client";

import React, { useState, useCallback, useMemo, useEffect, useRef } from "react";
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
  Panel,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

// ============================================================================
// CONTEXT MENU COMPONENT
// ============================================================================
function ContextMenu({ x, y, column, tableName, onClose, onAction, currentState }) {
  const menuRef = useRef(null);
  const [showAggSubmenu, setShowAggSubmenu] = useState(false);

  useEffect(() => {
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        onClose();
      }
    }
    function handleEscape(e) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [onClose]);

  const colFullName = `${tableName}.${column.name}`;
  const isSelected = currentState.selectedColumns?.includes(colFullName);
  const isGroupBy = currentState.groupBy?.includes(colFullName);
  const hasFilter = currentState.filters?.some(f => f.column === colFullName);
  const hasAgg = currentState.aggregations?.some(a => a.column === colFullName);
  const currentAgg = currentState.aggregations?.find(a => a.column === colFullName);
  const isOrderBy = currentState.orderBy?.column === colFullName;

  // Adjust position to stay within viewport
  const adjustedX = Math.min(x, window.innerWidth - 220);
  const adjustedY = Math.min(y, window.innerHeight - 350);

  return (
    <div
      ref={menuRef}
      style={{
        position: "fixed",
        left: adjustedX,
        top: adjustedY,
        background: "var(--bg-secondary)",
        border: "1px solid var(--border-default)",
        borderRadius: "10px",
        boxShadow: "0 12px 40px rgba(0,0,0,0.5)",
        zIndex: 9999,
        minWidth: "200px",
        overflow: "visible",
      }}
    >
      {/* Header with close button */}
      <div style={{
        padding: "10px 12px",
        borderBottom: "1px solid var(--border-subtle)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        background: "var(--bg-tertiary)",
        borderRadius: "10px 10px 0 0",
      }}>
        <span style={{
          fontSize: "12px",
          color: "var(--text-primary)",
          fontWeight: "600",
        }}>
          {column.name}
        </span>
        <button
          onClick={onClose}
          style={{
            width: "22px",
            height: "22px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            border: "none",
            background: "transparent",
            color: "var(--text-tertiary)",
            cursor: "pointer",
            borderRadius: "4px",
            fontSize: "16px",
            lineHeight: 1,
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = "var(--bg-hover)";
            e.currentTarget.style.color = "var(--text-primary)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = "transparent";
            e.currentTarget.style.color = "var(--text-tertiary)";
          }}
        >
          ×
        </button>
      </div>
      
      <div style={{ padding: "6px" }}>
        {/* Select/Deselect */}
        <button
          onClick={() => onAction("toggle_select", column)}
          className="context-menu-btn"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            width: "100%",
            padding: "10px 12px",
            border: "none",
            background: isSelected ? "rgba(59, 130, 246, 0.15)" : "transparent",
            color: isSelected ? "var(--accent-blue)" : "var(--text-secondary)",
            fontSize: "13px",
            cursor: "pointer",
            borderRadius: "6px",
            textAlign: "left",
            transition: "all 0.15s ease",
          }}
          onMouseEnter={(e) => !isSelected && (e.currentTarget.style.background = "var(--bg-hover)")}
          onMouseLeave={(e) => !isSelected && (e.currentTarget.style.background = "transparent")}
        >
          <span style={{ width: "20px", textAlign: "center" }}>{isSelected ? "✓" : "○"}</span>
          {isSelected ? "Deselect Column" : "Select Column"}
        </button>

        <div style={{ height: "1px", background: "var(--border-subtle)", margin: "6px 0" }} />

        {/* Aggregation - with expandable submenu */}
        <div 
          style={{ position: "relative" }}
          onMouseEnter={() => setShowAggSubmenu(true)}
          onMouseLeave={() => setShowAggSubmenu(false)}
        >
          <button
            onClick={() => setShowAggSubmenu(!showAggSubmenu)}
            className="context-menu-btn"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              width: "100%",
              padding: "10px 12px",
              border: "none",
              background: hasAgg ? "rgba(16, 185, 129, 0.15)" : "transparent",
              color: hasAgg ? "var(--accent-green)" : "var(--text-secondary)",
              fontSize: "13px",
              cursor: "pointer",
              borderRadius: "6px",
              textAlign: "left",
              transition: "all 0.15s ease",
            }}
            onMouseEnter={(e) => !hasAgg && (e.currentTarget.style.background = "var(--bg-hover)")}
            onMouseLeave={(e) => !hasAgg && (e.currentTarget.style.background = "transparent")}
          >
            <span style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ width: "20px", textAlign: "center" }}>Σ</span>
              {hasAgg ? `${currentAgg.func}(${column.name})` : "Aggregate"}
            </span>
            <span style={{ fontSize: "10px" }}>▸</span>
          </button>
          
          {/* Aggregate submenu */}
          {showAggSubmenu && (
            <div style={{
              position: "absolute",
              left: "calc(100% + 4px)",
              top: 0,
              background: "var(--bg-secondary)",
              border: "1px solid var(--border-default)",
              borderRadius: "8px",
              boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
              minWidth: "140px",
              padding: "6px",
              zIndex: 10000,
            }}>
              {["COUNT", "SUM", "AVG", "MIN", "MAX"].map(func => (
                <button
                  key={func}
                  onClick={() => onAction("aggregate", { column, func })}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    width: "100%",
                    padding: "8px 12px",
                    border: "none",
                    background: currentAgg?.func === func ? "rgba(16, 185, 129, 0.15)" : "transparent",
                    color: currentAgg?.func === func ? "var(--accent-green)" : "var(--text-secondary)",
                    fontSize: "12px",
                    cursor: "pointer",
                    borderRadius: "4px",
                    textAlign: "left",
                    transition: "all 0.15s ease",
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = "var(--bg-hover)"}
                  onMouseLeave={(e) => e.currentTarget.style.background = currentAgg?.func === func ? "rgba(16, 185, 129, 0.15)" : "transparent"}
                >
                  <span style={{ 
                    fontFamily: "var(--font-mono)", 
                    fontSize: "11px",
                    background: "var(--bg-tertiary)",
                    padding: "2px 6px",
                    borderRadius: "4px",
                  }}>{func}</span>
                  <span style={{ opacity: 0.7 }}>({column.name})</span>
                </button>
              ))}
              {hasAgg && (
                <>
                  <div style={{ height: "1px", background: "var(--border-subtle)", margin: "6px 0" }} />
                  <button
                    onClick={() => onAction("remove_aggregate", column)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      width: "100%",
                      padding: "8px 12px",
                      border: "none",
                      background: "transparent",
                      color: "var(--accent-red)",
                      fontSize: "12px",
                      cursor: "pointer",
                      borderRadius: "4px",
                      textAlign: "left",
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = "rgba(239, 68, 68, 0.1)"}
                    onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
                  >
                    Remove Aggregation
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* Filter */}
        <button
          onClick={() => onAction("filter", column)}
          className="context-menu-btn"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            width: "100%",
            padding: "10px 12px",
            border: "none",
            background: hasFilter ? "rgba(245, 158, 11, 0.15)" : "transparent",
            color: hasFilter ? "var(--accent-amber)" : "var(--text-secondary)",
            fontSize: "13px",
            cursor: "pointer",
            borderRadius: "6px",
            textAlign: "left",
            transition: "all 0.15s ease",
          }}
          onMouseEnter={(e) => !hasFilter && (e.currentTarget.style.background = "var(--bg-hover)")}
          onMouseLeave={(e) => !hasFilter && (e.currentTarget.style.background = "transparent")}
        >
          <span style={{ width: "20px", textAlign: "center" }}>🔍</span>
          {hasFilter ? "Edit Filter..." : "Add Filter..."}
        </button>

        {/* Group By */}
        <button
          onClick={() => onAction("toggle_groupby", column)}
          className="context-menu-btn"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            width: "100%",
            padding: "10px 12px",
            border: "none",
            background: isGroupBy ? "rgba(139, 92, 246, 0.15)" : "transparent",
            color: isGroupBy ? "var(--accent-purple)" : "var(--text-secondary)",
            fontSize: "13px",
            cursor: "pointer",
            borderRadius: "6px",
            textAlign: "left",
            transition: "all 0.15s ease",
          }}
          onMouseEnter={(e) => !isGroupBy && (e.currentTarget.style.background = "var(--bg-hover)")}
          onMouseLeave={(e) => !isGroupBy && (e.currentTarget.style.background = "transparent")}
        >
          <span style={{ width: "20px", textAlign: "center" }}>⊞</span>
          {isGroupBy ? "Remove from Group By" : "Group By"}
        </button>

        {/* Order By */}
        <button
          onClick={() => onAction("orderby", column)}
          className="context-menu-btn"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            width: "100%",
            padding: "10px 12px",
            border: "none",
            background: isOrderBy ? "rgba(236, 72, 153, 0.15)" : "transparent",
            color: isOrderBy ? "#ec4899" : "var(--text-secondary)",
            fontSize: "13px",
            cursor: "pointer",
            borderRadius: "6px",
            textAlign: "left",
            transition: "all 0.15s ease",
          }}
          onMouseEnter={(e) => !isOrderBy && (e.currentTarget.style.background = "var(--bg-hover)")}
          onMouseLeave={(e) => !isOrderBy && (e.currentTarget.style.background = "transparent")}
        >
          <span style={{ width: "20px", textAlign: "center" }}>↕</span>
          {isOrderBy ? `Order By ${currentState.orderBy?.direction === "ASC" ? "↑" : "↓"}` : "Order By..."}
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// FILTER DIALOG
// ============================================================================
function FilterDialog({ column, tableName, onClose, onSave, existingFilter }) {
  const [operator, setOperator] = useState(existingFilter?.operator || "=");
  const [value, setValue] = useState(existingFilter?.value || "");

  return (
    <div style={{
      position: "fixed",
      inset: 0,
      background: "rgba(0,0,0,0.5)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 10000,
    }}>
      <div style={{
        background: "var(--bg-secondary)",
        borderRadius: "12px",
        padding: "20px",
        minWidth: "300px",
        boxShadow: "0 16px 64px rgba(0,0,0,0.5)",
      }}>
        <h3 style={{ margin: "0 0 16px", fontSize: "16px", fontWeight: "600" }}>
          Filter: {column.name}
        </h3>
        <div style={{ display: "flex", gap: "8px", marginBottom: "16px" }}>
          <select
            value={operator}
            onChange={(e) => setOperator(e.target.value)}
            style={{
              padding: "8px 12px",
              background: "var(--bg-tertiary)",
              border: "1px solid var(--border-default)",
              borderRadius: "6px",
              color: "var(--text-primary)",
              fontSize: "14px",
            }}
          >
            <option value="=">=</option>
            <option value="!=">≠</option>
            <option value=">">&gt;</option>
            <option value="<">&lt;</option>
            <option value=">=">≥</option>
            <option value="<=">≤</option>
            <option value="LIKE">LIKE</option>
            <option value="IS NOT NULL">IS NOT NULL</option>
            <option value="IS NULL">IS NULL</option>
          </select>
          {!["IS NOT NULL", "IS NULL"].includes(operator) && (
            <input
              type="text"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="Enter value..."
              style={{
                flex: 1,
                padding: "8px 12px",
                background: "var(--bg-tertiary)",
                border: "1px solid var(--border-default)",
                borderRadius: "6px",
                color: "var(--text-primary)",
                fontSize: "14px",
              }}
              autoFocus
            />
          )}
        </div>
        <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
          <button
            onClick={onClose}
            style={{
              padding: "8px 16px",
              background: "var(--bg-tertiary)",
              border: "1px solid var(--border-default)",
              borderRadius: "6px",
              color: "var(--text-secondary)",
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          {existingFilter && (
            <button
              onClick={() => onSave(null)}
              style={{
                padding: "8px 16px",
                background: "rgba(239, 68, 68, 0.1)",
                border: "1px solid var(--accent-red)",
                borderRadius: "6px",
                color: "var(--accent-red)",
                cursor: "pointer",
              }}
            >
              Remove
            </button>
          )}
          <button
            onClick={() => onSave({ column: `${tableName}.${column.name}`, operator, value })}
            style={{
              padding: "8px 16px",
              background: "var(--accent-blue)",
              border: "none",
              borderRadius: "6px",
              color: "white",
              cursor: "pointer",
              fontWeight: "500",
            }}
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// ORDER BY DIALOG
// ============================================================================
function OrderByDialog({ column, tableName, onClose, onSave }) {
  const [direction, setDirection] = useState("DESC");

  return (
    <div style={{
      position: "fixed",
      inset: 0,
      background: "rgba(0,0,0,0.5)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 10000,
    }}>
      <div style={{
        background: "var(--bg-secondary)",
        borderRadius: "12px",
        padding: "20px",
        minWidth: "280px",
        boxShadow: "0 16px 64px rgba(0,0,0,0.5)",
      }}>
        <h3 style={{ margin: "0 0 16px", fontSize: "16px", fontWeight: "600" }}>
          Order By: {column.name}
        </h3>
        <div style={{ display: "flex", gap: "8px", marginBottom: "16px" }}>
          <button
            onClick={() => setDirection("ASC")}
            style={{
              flex: 1,
              padding: "12px",
              background: direction === "ASC" ? "var(--accent-blue)" : "var(--bg-tertiary)",
              border: direction === "ASC" ? "none" : "1px solid var(--border-default)",
              borderRadius: "6px",
              color: direction === "ASC" ? "white" : "var(--text-secondary)",
              cursor: "pointer",
              fontSize: "14px",
            }}
          >
            ↑ Ascending
          </button>
          <button
            onClick={() => setDirection("DESC")}
            style={{
              flex: 1,
              padding: "12px",
              background: direction === "DESC" ? "var(--accent-blue)" : "var(--bg-tertiary)",
              border: direction === "DESC" ? "none" : "1px solid var(--border-default)",
              borderRadius: "6px",
              color: direction === "DESC" ? "white" : "var(--text-secondary)",
              cursor: "pointer",
              fontSize: "14px",
            }}
          >
            ↓ Descending
          </button>
        </div>
        <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
          <button
            onClick={onClose}
            style={{
              padding: "8px 16px",
              background: "var(--bg-tertiary)",
              border: "1px solid var(--border-default)",
              borderRadius: "6px",
              color: "var(--text-secondary)",
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <button
            onClick={() => onSave(null)}
            style={{
              padding: "8px 16px",
              background: "rgba(239, 68, 68, 0.1)",
              border: "1px solid var(--accent-red)",
              borderRadius: "6px",
              color: "var(--accent-red)",
              cursor: "pointer",
            }}
          >
            Clear
          </button>
          <button
            onClick={() => onSave({ column: `${tableName}.${column.name}`, direction })}
            style={{
              padding: "8px 16px",
              background: "var(--accent-blue)",
              border: "none",
              borderRadius: "6px",
              color: "white",
              cursor: "pointer",
              fontWeight: "500",
            }}
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// ENHANCED TABLE NODE - VISUAL QUERY BUILDING
// ============================================================================
function TableNodeV2({ data, selected }) {
  const {
    tableName,
    catalog,
    schema,
    columns,
    queryState,
    onColumnClick,
    onColumnRightClick,
  } = data;

  const fullTableName = catalog ? `${catalog}.${schema || "public"}.${tableName}` : tableName;
  const alias = tableName.charAt(0).toLowerCase();

  return (
    <div
      className={`schema-table-node ${selected ? "selected" : ""}`}
      style={{
        background: "var(--bg-secondary)",
        border: selected ? "2px solid var(--accent-blue)" : "1px solid var(--border-default)",
        borderRadius: "10px",
        minWidth: "280px",
        boxShadow: selected ? "0 8px 32px rgba(59, 130, 246, 0.3)" : "var(--shadow-lg)",
        overflow: "visible", // Changed from hidden to allow handles to show outside
      }}
    >
      {/* Table Header */}
      <div
        style={{
          background: "linear-gradient(135deg, var(--accent-blue), var(--accent-purple))",
          padding: "12px 16px",
          display: "flex",
          alignItems: "center",
          gap: "10px",
        }}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" width="18" height="18">
          <rect x="3" y="3" width="18" height="18" rx="2"/>
          <line x1="3" y1="9" x2="21" y2="9"/>
          <line x1="9" y1="3" x2="9" y2="21"/>
        </svg>
        <span style={{ color: "white", fontWeight: "600", fontSize: "14px", flex: 1 }}>{tableName}</span>
        <span style={{ color: "rgba(255,255,255,0.7)", fontSize: "11px" }}>({alias})</span>
      </div>

      {/* Columns */}
      <div style={{ maxHeight: "350px", overflowY: "auto", paddingLeft: "10px", paddingRight: "10px" }}>
        {columns && columns.map((col) => {
          const colFullName = `${fullTableName}.${col.name}`;
          const isSelected = queryState.selectedColumns?.includes(colFullName);
          const isGroupBy = queryState.groupBy?.includes(colFullName);
          const hasFilter = queryState.filters?.some(f => f.column === colFullName);
          const hasAgg = queryState.aggregations?.some(a => a.column === colFullName);
          const isOrderBy = queryState.orderBy?.column === colFullName;
          const isPrimaryKey = col.is_primary_key || col.name === "id";
          const isForeignKey = col.name.endsWith("_id") && col.name !== "id";

          return (
            <div
              key={col.name}
              onClick={(e) => {
                e.stopPropagation();
                onColumnClick(fullTableName, col);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onColumnRightClick(e, fullTableName, col);
              }}
              style={{
                display: "flex",
                alignItems: "center",
                padding: "10px 16px",
                gap: "10px",
                cursor: "pointer",
                background: isSelected ? "rgba(59, 130, 246, 0.15)" : "transparent",
                borderLeft: isSelected ? "3px solid var(--accent-blue)" : "3px solid transparent",
                transition: "all 0.15s ease",
                position: "relative",
              }}
            >
              {/* Left Handle - Inline visible circle */}
              <Handle
                type="source"
                position={Position.Left}
                id={`${col.name}-source`}
                style={{
                  position: "static",
                  transform: "none",
                  background: isForeignKey ? "#f59e0b" : "#a855f7",
                  width: "14px",
                  height: "14px",
                  minWidth: "14px",
                  border: "2px solid white",
                  borderRadius: "50%",
                  cursor: "crosshair",
                  boxShadow: "0 1px 4px rgba(0,0,0,0.3)",
                  marginRight: "6px",
                  flexShrink: 0,
                }}
              />

              {/* Selection indicator */}
              <div style={{
                width: "20px",
                height: "20px",
                borderRadius: "4px",
                border: isSelected ? "none" : "2px solid var(--border-default)",
                background: isSelected ? "var(--accent-blue)" : "transparent",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}>
                {isSelected && (
                  <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" width="12" height="12">
                    <polyline points="20,6 9,17 4,12" />
                  </svg>
                )}
              </div>

              {/* Key icons */}
              <div style={{ width: "16px", display: "flex", justifyContent: "center" }}>
                {isPrimaryKey && (
                  <svg viewBox="0 0 24 24" fill="var(--accent-amber)" width="14" height="14">
                    <path d="M12.65 10C11.83 7.67 9.61 6 7 6c-3.31 0-6 2.69-6 6s2.69 6 6 6c2.61 0 4.83-1.67 5.65-4H17v4h4v-4h2v-4H12.65zM7 14c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z"/>
                  </svg>
                )}
                {isForeignKey && !isPrimaryKey && (
                  <svg viewBox="0 0 24 24" fill="var(--accent-purple)" width="14" height="14">
                    <path d="M17 7h-4v2h4c1.65 0 3 1.35 3 3s-1.35 3-3 3h-4v2h4c2.76 0 5-2.24 5-5s-2.24-5-5-5zm-6 8H7c-1.65 0-3-1.35-3-3s1.35-3 3-3h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-2zm-3-4h8v2H8z"/>
                  </svg>
                )}
              </div>

              {/* Column name */}
              <span style={{
                flex: 1,
                fontSize: "13px",
                color: isSelected ? "var(--text-primary)" : "var(--text-secondary)",
                fontWeight: isSelected ? "500" : "400",
              }}>
                {col.name}
              </span>

              {/* Visual badges for query operations */}
              <div style={{ display: "flex", gap: "4px", flexShrink: 0 }}>
                {hasAgg && (
                  <span style={{
                    padding: "2px 6px",
                    background: "rgba(16, 185, 129, 0.2)",
                    color: "var(--accent-green)",
                    borderRadius: "4px",
                    fontSize: "9px",
                    fontWeight: "600",
                  }}>
                    Σ {queryState.aggregations.find(a => a.column === colFullName)?.func}
                  </span>
                )}
                {hasFilter && (
                  <span style={{
                    padding: "2px 6px",
                    background: "rgba(245, 158, 11, 0.2)",
                    color: "var(--accent-amber)",
                    borderRadius: "4px",
                    fontSize: "9px",
                    fontWeight: "600",
                  }}>
                    🔍
                  </span>
                )}
                {isGroupBy && (
                  <span style={{
                    padding: "2px 6px",
                    background: "rgba(139, 92, 246, 0.2)",
                    color: "var(--accent-purple)",
                    borderRadius: "4px",
                    fontSize: "9px",
                    fontWeight: "600",
                  }}>
                    ⊞
                  </span>
                )}
                {isOrderBy && (
                  <span style={{
                    padding: "2px 6px",
                    background: "rgba(236, 72, 153, 0.2)",
                    color: "#ec4899",
                    borderRadius: "4px",
                    fontSize: "9px",
                    fontWeight: "600",
                  }}>
                    {queryState.orderBy.direction === "ASC" ? "↑" : "↓"}
                  </span>
                )}
              </div>

              {/* Data type */}
              <span style={{
                fontSize: "10px",
                color: "var(--text-tertiary)",
                background: "var(--bg-tertiary)",
                padding: "3px 8px",
                borderRadius: "4px",
                fontFamily: "var(--font-mono)",
                flexShrink: 0,
              }}>
                {col.data_type?.split("(")[0]?.toUpperCase()?.slice(0, 7) || "?"}
              </span>

              {/* Right Handle - Inline visible circle */}
              <Handle
                type="target"
                position={Position.Right}
                id={`${col.name}-target`}
                style={{
                  position: "static",
                  transform: "none",
                  background: isPrimaryKey ? "#10b981" : "#a855f7",
                  width: "14px",
                  height: "14px",
                  minWidth: "14px",
                  border: "2px solid white",
                  borderRadius: "50%",
                  cursor: "crosshair",
                  boxShadow: "0 1px 4px rgba(0,0,0,0.3)",
                  marginLeft: "6px",
                  flexShrink: 0,
                }}
              />
            </div>
          );
        })}
      </div>

      {/* Footer hint */}
      <div style={{
        padding: "8px 16px",
        background: "var(--bg-tertiary)",
        borderTop: "1px solid var(--border-subtle)",
        fontSize: "10px",
        color: "var(--text-tertiary)",
        textAlign: "center",
      }}>
        Click to select • Right-click for options • <span style={{ color: "var(--accent-green)" }}>Drag ● to ● for JOINs</span>
      </div>
    </div>
  );
}

// ============================================================================
// MAIN SCHEMA CANVAS V2
// ============================================================================
export default function SchemaCanvasV2({
  tables = [],
  catalog = null,
  onQueryChange,
  onRunQuery,
  dataSourceId,
}) {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  
  // Query state - all in one object
  const [queryState, setQueryState] = useState({
    selectedColumns: [],
    filters: [],
    aggregations: [],
    groupBy: [],
    orderBy: null,
    limit: 100,
  });

  // Context menu state
  const [contextMenu, setContextMenu] = useState(null);
  
  // Dialog states
  const [filterDialog, setFilterDialog] = useState(null);
  const [orderByDialog, setOrderByDialog] = useState(null);
  
  // Available tables - MUST be defined before useEffects that use it
  const [availableTables, setAvailableTables] = useState([]);
  
  // State persistence flag to avoid saving during initial load
  const [isInitialized, setIsInitialized] = useState(false);
  
  // Storage key for this data source
  const storageKey = `schema-canvas-state-${dataSourceId || 'default'}`;
  
  // Generated SQL
  const [generatedSQL, setGeneratedSQL] = useState("");

  const nodeTypes = useMemo(() => ({ tableNode: TableNodeV2 }), []);

  // Track previous data source to detect changes
  const prevDataSourceIdRef = useRef(dataSourceId);
  
  // Reset canvas when data source changes
  useEffect(() => {
    if (prevDataSourceIdRef.current !== dataSourceId) {
      // Data source changed - reset everything
      setNodes([]);
      setEdges([]);
      setQueryState({
        selectedColumns: [],
        filters: [],
        aggregations: [],
        groupBy: [],
        orderBy: null,
        limit: 100,
      });
      setIsInitialized(false);
      prevDataSourceIdRef.current = dataSourceId;
    }
  }, [dataSourceId, setNodes, setEdges]);

  // Set available tables from props
  useEffect(() => {
    if (tables && tables.length > 0) {
      setAvailableTables(tables);
    }
  }, [tables]);

  // LOAD state from localStorage on mount (only if we have saved state for THIS data source)
  useEffect(() => {
    if (!dataSourceId || isInitialized) return;
    
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const state = JSON.parse(saved);
        
        // Only restore if we have valid data
        if (state.nodes && state.nodes.length > 0) {
          setNodes(state.nodes);
          
          if (state.edges) {
            setEdges(state.edges);
          }
          
          if (state.queryState) {
            setQueryState(state.queryState);
          }
          
          // Calculate available tables (all tables minus those on canvas)
          const nodesOnCanvas = new Set(state.nodes.map(n => n.id));
          const remaining = tables.filter(t => !nodesOnCanvas.has(t.fullName || t.table || t.name));
          setAvailableTables(remaining);
          
          console.log("Schema Designer: Restored canvas state");
        }
      }
    } catch (err) {
      console.warn("Schema Designer: Could not restore state:", err);
    }
    
    setIsInitialized(true);
  }, [dataSourceId, storageKey, tables, isInitialized, setNodes, setEdges]);
  
  // SAVE state to localStorage when it changes
  useEffect(() => {
    if (!isInitialized || !dataSourceId) return;
    if (nodes.length === 0) {
      // Clear storage if canvas is empty
      localStorage.removeItem(storageKey);
      return;
    }
    
    // Debounce save
    const timeout = setTimeout(() => {
      try {
        const state = {
          nodes: nodes.map(n => ({
            ...n,
            data: {
              tableName: n.data.tableName,
              catalog: n.data.catalog,
              schema: n.data.schema,
              columns: n.data.columns,
            }
          })),
          edges,
          queryState,
          dataSourceId, // Save the data source ID to verify on load
          savedAt: new Date().toISOString(),
        };
        localStorage.setItem(storageKey, JSON.stringify(state));
      } catch (err) {
        console.warn("Schema Designer: Could not save state:", err);
      }
    }, 500);
    
    return () => clearTimeout(timeout);
  }, [nodes, edges, queryState, isInitialized, dataSourceId, storageKey]);
  
  // Clear canvas and storage
  const clearCanvas = useCallback(() => {
    setNodes([]);
    setEdges([]);
    setQueryState({
      selectedColumns: [],
      filters: [],
      aggregations: [],
      groupBy: [],
      orderBy: null,
      limit: 100,
    });
    setAvailableTables(tables);
    localStorage.removeItem(storageKey);
  }, [storageKey, tables, setNodes, setEdges]);

  // Handle column click (toggle select)
  const handleColumnClick = useCallback((tableName, column) => {
    const colFullName = `${tableName}.${column.name}`;
    setQueryState(prev => ({
      ...prev,
      selectedColumns: prev.selectedColumns.includes(colFullName)
        ? prev.selectedColumns.filter(c => c !== colFullName)
        : [...prev.selectedColumns, colFullName],
    }));
  }, []);

  // Handle column right-click (context menu)
  const handleColumnRightClick = useCallback((event, tableName, column) => {
    setContextMenu({
      x: event.clientX,
      y: event.clientY,
      column,
      tableName,
    });
  }, []);

  // Handle context menu actions
  const handleContextAction = useCallback((action, data) => {
    const colFullName = `${contextMenu.tableName}.${contextMenu.column.name}`;
    
    switch (action) {
      case "toggle_select":
        setQueryState(prev => ({
          ...prev,
          selectedColumns: prev.selectedColumns.includes(colFullName)
            ? prev.selectedColumns.filter(c => c !== colFullName)
            : [...prev.selectedColumns, colFullName],
        }));
        break;
        
      case "aggregate":
        setQueryState(prev => ({
          ...prev,
          aggregations: [
            ...prev.aggregations.filter(a => a.column !== colFullName),
            { column: colFullName, func: data.func },
          ],
        }));
        break;
      
      case "remove_aggregate":
        setQueryState(prev => ({
          ...prev,
          aggregations: prev.aggregations.filter(a => a.column !== colFullName),
        }));
        break;
        
      case "filter":
        const existingFilter = queryState.filters.find(f => f.column === colFullName);
        setFilterDialog({
          column: contextMenu.column,
          tableName: contextMenu.tableName,
          existingFilter,
        });
        break;
        
      case "toggle_groupby":
        setQueryState(prev => ({
          ...prev,
          groupBy: prev.groupBy.includes(colFullName)
            ? prev.groupBy.filter(c => c !== colFullName)
            : [...prev.groupBy, colFullName],
        }));
        break;
        
      case "orderby":
        setOrderByDialog({
          column: contextMenu.column,
          tableName: contextMenu.tableName,
        });
        break;
    }
    
    setContextMenu(null);
  }, [contextMenu, queryState.filters]);

  // Handle filter save
  const handleFilterSave = useCallback((filter) => {
    if (filter === null) {
      // Remove filter
      setQueryState(prev => ({
        ...prev,
        filters: prev.filters.filter(f => f.column !== `${filterDialog.tableName}.${filterDialog.column.name}`),
      }));
    } else {
      // Add/update filter
      setQueryState(prev => ({
        ...prev,
        filters: [
          ...prev.filters.filter(f => f.column !== filter.column),
          filter,
        ],
      }));
    }
    setFilterDialog(null);
  }, [filterDialog]);

  // Handle order by save
  const handleOrderBySave = useCallback((orderBy) => {
    setQueryState(prev => ({
      ...prev,
      orderBy: orderBy,
    }));
    setOrderByDialog(null);
  }, []);

  // Add table to canvas
  const addTableToCanvas = useCallback(async (table) => {
    const existingNodes = nodes.length;
    const xOffset = (existingNodes % 3) * 320 + 80;
    const yOffset = Math.floor(existingNodes / 3) * 400 + 80;

    const fullName = table.fullName || table.table || table.name;
    let columns = table.columns || [];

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
        columns,
        queryState,
        onColumnClick: handleColumnClick,
        onColumnRightClick: handleColumnRightClick,
      },
    };

    setNodes(nds => [...nds, newNode]);
    setAvailableTables(prev => prev.filter(t => (t.fullName || t.table || t.name) !== fullName));
  }, [nodes, dataSourceId, queryState, handleColumnClick, handleColumnRightClick, setNodes]);

  // Update nodes when query state changes
  useEffect(() => {
    setNodes(nds => nds.map(node => ({
      ...node,
      data: {
        ...node.data,
        queryState,
        onColumnClick: handleColumnClick,
        onColumnRightClick: handleColumnRightClick,
      },
    })));
  }, [queryState, handleColumnClick, handleColumnRightClick, setNodes]);

  // Handle edge connection (JOIN)
  const onConnect = useCallback((params) => {
    const newEdge = {
      ...params,
      type: "smoothstep",
      animated: true,
      style: { stroke: "var(--accent-green)", strokeWidth: 2 },
      markerEnd: { type: MarkerType.ArrowClosed, color: "var(--accent-green)" },
      label: "JOIN",
      labelStyle: { fill: "var(--text-secondary)", fontSize: 11, fontWeight: 500 },
      labelBgStyle: { fill: "var(--bg-secondary)", fillOpacity: 0.9 },
    };
    setEdges(eds => addEdge(newEdge, eds));
  }, [setEdges]);

  // Generate SQL
  useEffect(() => {
    if (nodes.length === 0) {
      setGeneratedSQL("");
      return;
    }

    const { selectedColumns, filters, aggregations, groupBy, orderBy, limit } = queryState;
    
    // Build SELECT
    // Build unique table aliases FIRST (t1, t2, t3...) to avoid collisions
    const tableAliases = {};
    nodes.forEach((node, idx) => {
      tableAliases[node.id] = `t${idx + 1}`;
    });

    // Helper to get alias for a table by node ID
    const getAlias = (nodeId) => tableAliases[nodeId] || "t1";
    
    // Helper to find node ID and alias from full column name
    const getColumnAlias = (fullColName) => {
      // fullColName format: "tableName.columnName" or "catalog.schema.tableName.columnName"
      const parts = fullColName.split(".");
      const colName = parts.pop();
      // Find matching node by checking if column starts with node ID
      const matchingNode = nodes.find(n => fullColName.startsWith(n.id));
      if (matchingNode) {
        return { alias: tableAliases[matchingNode.id], colName };
      }
      // Fallback: use last part before column as table name
      const tableName = parts.pop() || parts[0];
      const matchByName = nodes.find(n => n.data.tableName === tableName || n.id.endsWith(tableName));
      return { 
        alias: matchByName ? tableAliases[matchByName.id] : "t1", 
        colName 
      };
    };

    const selectParts = [];
    
    // Get columns that are being aggregated (should not be added as plain columns)
    const aggregatedColumnsSet = new Set(aggregations.map(a => a.column));
    
    // Add selected columns (but skip if they're aggregated)
    selectedColumns.forEach(col => {
      // Skip if this column is being aggregated
      if (aggregatedColumnsSet.has(col)) return;
      
      const { alias, colName } = getColumnAlias(col);
      selectParts.push(`${alias}.${colName}`);
    });
    
    // Add aggregations
    aggregations.forEach(agg => {
      const { alias, colName } = getColumnAlias(agg.column);
      selectParts.push(`${agg.func}(${alias}.${colName}) AS ${agg.func.toLowerCase()}_${colName}`);
    });

    if (selectParts.length === 0) {
      selectParts.push(`${getAlias(nodes[0].id)}.*`);
    }

    // Build FROM
    const firstNode = nodes[0];
    const firstAlias = getAlias(firstNode.id);
    let fromClause = `FROM ${firstNode.id} ${firstAlias}`;

    // Build JOINs
    const joinClauses = [];
    const joinedTables = new Set([firstNode.id]);
    
    edges.forEach(edge => {
      const sourceNode = nodes.find(n => n.id === edge.source);
      const targetNode = nodes.find(n => n.id === edge.target);
      
      if (!sourceNode || !targetNode) return;
      
      // Clean up handle IDs to get column names
      const sourceCol = (edge.sourceHandle || "id")
        .replace("-source", "")
        .replace("-target", "")
        .replace("-left", "")
        .replace("-right", "");
      const targetCol = (edge.targetHandle || "id")
        .replace("-source", "")
        .replace("-target", "")
        .replace("-left", "")
        .replace("-right", "");
      
      const sourceAlias = getAlias(sourceNode.id);
      const targetAlias = getAlias(targetNode.id);
      
      // Determine which table to JOIN (the one not yet in FROM)
      if (!joinedTables.has(targetNode.id)) {
        joinClauses.push(`INNER JOIN ${targetNode.id} ${targetAlias} ON ${sourceAlias}.${sourceCol} = ${targetAlias}.${targetCol}`);
        joinedTables.add(targetNode.id);
      } else if (!joinedTables.has(sourceNode.id)) {
        joinClauses.push(`INNER JOIN ${sourceNode.id} ${sourceAlias} ON ${targetAlias}.${targetCol} = ${sourceAlias}.${sourceCol}`);
        joinedTables.add(sourceNode.id);
      }
    });

    // Build WHERE
    const whereParts = filters.map(f => {
      const { alias, colName } = getColumnAlias(f.column);
      
      if (["IS NOT NULL", "IS NULL"].includes(f.operator)) {
        return `${alias}.${colName} ${f.operator}`;
      }
      const isNumeric = !isNaN(f.value) && !isNaN(parseFloat(f.value));
      return `${alias}.${colName} ${f.operator} ${isNumeric ? f.value : `'${f.value}'`}`;
    });

    // Build GROUP BY
    let groupByClause = "";
    if (aggregations.length > 0) {
      // Get columns that are being aggregated (should NOT be in GROUP BY)
      const aggregatedColumns = new Set(aggregations.map(a => a.column));
      
      // Combine explicit GROUP BY columns with selected columns, 
      // but EXCLUDE columns that are being aggregated
      const allGroupBy = [...new Set([...groupBy, ...selectedColumns])]
        .filter(col => !aggregatedColumns.has(col));
      
      if (allGroupBy.length > 0) {
        const groupByParts = allGroupBy.map(col => {
          const { alias, colName } = getColumnAlias(col);
          return `${alias}.${colName}`;
        });
        groupByClause = `GROUP BY ${groupByParts.join(", ")}`;
      }
    }

    // Build ORDER BY
    let orderByClause = "";
    if (orderBy) {
      const { alias, colName } = getColumnAlias(orderBy.column);
      orderByClause = `ORDER BY ${alias}.${colName} ${orderBy.direction}`;
    }

    // Assemble SQL
    const sql = [
      `SELECT`,
      `    ${selectParts.join(",\n    ")}`,
      fromClause,
      ...joinClauses,
      whereParts.length > 0 ? `WHERE ${whereParts.join("\n  AND ")}` : "",
      groupByClause,
      orderByClause,
      limit ? `LIMIT ${limit}` : "",
    ].filter(Boolean).join("\n");

    setGeneratedSQL(sql);
    onQueryChange?.(sql);
  }, [nodes, edges, queryState, onQueryChange]);

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column" }}>
      {/* Canvas */}
      <div style={{ flex: 1, position: "relative" }}>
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
          style={{ background: "var(--bg-primary)" }}
        >
          <Background color="var(--border-subtle)" gap={20} />
          <Controls style={{ background: "var(--bg-secondary)", borderRadius: "8px", border: "1px solid var(--border-default)" }} />
          <MiniMap style={{ background: "var(--bg-secondary)", borderRadius: "8px", border: "1px solid var(--border-default)" }} />
          
          {/* Floating Tables Panel */}
          <Panel position="top-left" style={{ margin: "10px" }}>
            <div style={{
              background: "var(--bg-secondary)",
              borderRadius: "10px",
              border: "1px solid var(--border-default)",
              boxShadow: "var(--shadow-lg)",
              maxWidth: "220px",
              maxHeight: "350px",
              overflow: "auto",
            }}>
              <div style={{ 
                padding: "10px 14px", 
                borderBottom: "1px solid var(--border-subtle)", 
                fontSize: "12px", 
                fontWeight: "600",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}>
                <span>Tables</span>
                {nodes.length > 0 && (
                  <button
                    onClick={clearCanvas}
                    style={{
                      padding: "4px 8px",
                      fontSize: "10px",
                      background: "rgba(239, 68, 68, 0.1)",
                      border: "1px solid rgba(239, 68, 68, 0.3)",
                      borderRadius: "4px",
                      color: "#ef4444",
                      cursor: "pointer",
                    }}
                    title="Clear canvas and start fresh"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div style={{ padding: "6px" }}>
                {availableTables.map((table, index) => (
                  <div
                    key={`${table.fullName || table.table || table.name}-${index}`}
                    onClick={() => addTableToCanvas(table)}
                    style={{
                      padding: "8px 10px",
                      borderRadius: "6px",
                      cursor: "pointer",
                      fontSize: "12px",
                      color: "var(--text-secondary)",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      transition: "all 0.15s",
                    }}
                    className="schema-table-item"
                  >
                    <span style={{ color: "var(--accent-blue)" }}>+</span>
                    {table.table || table.name}
                  </div>
                ))}
                {availableTables.length === 0 && (
                  <div style={{ padding: "10px", fontSize: "11px", color: "var(--text-tertiary)", textAlign: "center" }}>
                    All tables added
                  </div>
                )}
              </div>
            </div>
          </Panel>

          {/* Empty state */}
          {nodes.length === 0 && (
            <div style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              color: "var(--text-tertiary)",
              gap: "16px",
              pointerEvents: "none",
            }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" width="64" height="64" opacity="0.5">
                <rect x="3" y="3" width="7" height="7" rx="1"/>
                <rect x="14" y="3" width="7" height="7" rx="1"/>
                <rect x="3" y="14" width="7" height="7" rx="1"/>
                <rect x="14" y="14" width="7" height="7" rx="1"/>
                <path d="M10 6.5h4M6.5 10v4M17.5 10v4M10 17.5h4" strokeDasharray="2 2"/>
              </svg>
              <div style={{ fontSize: "16px" }}>Click a table from the panel to add it</div>
              <div style={{ fontSize: "13px", opacity: 0.7 }}>Then click columns to select, right-click for more options</div>
            </div>
          )}
        </ReactFlow>

        {/* Context Menu */}
        {contextMenu && (
          <ContextMenu
            x={contextMenu.x}
            y={contextMenu.y}
            column={contextMenu.column}
            tableName={contextMenu.tableName}
            onClose={() => setContextMenu(null)}
            onAction={handleContextAction}
            currentState={queryState}
          />
        )}

        {/* Filter Dialog */}
        {filterDialog && (
          <FilterDialog
            column={filterDialog.column}
            tableName={filterDialog.tableName}
            existingFilter={filterDialog.existingFilter}
            onClose={() => setFilterDialog(null)}
            onSave={handleFilterSave}
          />
        )}

        {/* Order By Dialog */}
        {orderByDialog && (
          <OrderByDialog
            column={orderByDialog.column}
            tableName={orderByDialog.tableName}
            onClose={() => setOrderByDialog(null)}
            onSave={handleOrderBySave}
          />
        )}
      </div>

      {/* SQL Preview Bar */}
      <div style={{
        background: "var(--bg-secondary)",
        borderTop: "1px solid var(--border-subtle)",
        padding: "12px 16px",
        display: "flex",
        alignItems: "flex-start",
        gap: "16px",
      }}>
        <pre style={{
          flex: 1,
          margin: 0,
          padding: "10px 14px",
          background: "var(--bg-tertiary)",
          borderRadius: "8px",
          fontSize: "12px",
          fontFamily: "var(--font-mono)",
          color: "var(--text-secondary)",
          maxHeight: "100px",
          overflow: "auto",
          whiteSpace: "pre-wrap",
        }}>
          {generatedSQL || "-- Click columns to build your query"}
        </pre>
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <button
            onClick={() => onRunQuery?.(generatedSQL)}
            disabled={!generatedSQL}
            className="btn btn-primary"
            style={{ padding: "10px 20px" }}
          >
            ▶ Run Query
          </button>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "11px", color: "var(--text-tertiary)" }}>
            <span>Limit:</span>
            <input
              type="number"
              value={queryState.limit}
              onChange={(e) => setQueryState(prev => ({ ...prev, limit: parseInt(e.target.value) || 100 }))}
              style={{
                width: "60px",
                padding: "4px 8px",
                background: "var(--bg-tertiary)",
                border: "1px solid var(--border-default)",
                borderRadius: "4px",
                fontSize: "11px",
                color: "var(--text-primary)",
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

