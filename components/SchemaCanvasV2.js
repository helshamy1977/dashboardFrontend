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
  BaseEdge,
  getBezierPath,
  EdgeProps,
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
  const hasAgg = currentState.aggregations?.some(a => a.column === colFullName || (a.expression && a.column === colFullName));
  const currentAgg = currentState.aggregations?.find(a => a.column === colFullName || (a.expression && a.column === colFullName));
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
              {hasAgg ? (
                currentAgg.expression 
                  ? `${currentAgg.func}(${currentAgg.name || currentAgg.expression.substring(0, 15)}...)`
                  : `${currentAgg.func}(${column.name})`
              ) : "Aggregate"}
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
                <div key={func} style={{ position: "relative", display: "flex", alignItems: "center" }}>
                  <button
                    onClick={() => onAction("aggregate", { column, func })}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      flex: 1,
                      padding: "8px 12px",
                      border: "none",
                      background: currentAgg?.func === func && !currentAgg?.expression ? "rgba(16, 185, 129, 0.15)" : "transparent",
                      color: currentAgg?.func === func && !currentAgg?.expression ? "var(--accent-green)" : "var(--text-secondary)",
                      fontSize: "12px",
                      cursor: "pointer",
                      borderRadius: "4px",
                      textAlign: "left",
                      transition: "all 0.15s ease",
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = "var(--bg-hover)"}
                    onMouseLeave={(e) => e.currentTarget.style.background = currentAgg?.func === func && !currentAgg?.expression ? "rgba(16, 185, 129, 0.15)" : "transparent"}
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
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onAction("aggregate_with_expression", { column, func });
                    }}
                    style={{
                      width: "24px",
                      height: "24px",
                      padding: 0,
                      marginLeft: "4px",
                      border: "none",
                      background: "transparent",
                      color: "var(--text-tertiary)",
                      cursor: "pointer",
                      fontSize: "12px",
                      borderRadius: "3px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = "var(--bg-hover)";
                      e.currentTarget.style.color = "var(--text-primary)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = "transparent";
                      e.currentTarget.style.color = "var(--text-tertiary)";
                    }}
                    title="Create expression"
                  >
                    🧮
                  </button>
                </div>
              ))}
              {currentState.savedExpressions && currentState.savedExpressions.length > 0 && (
                <>
                  <div style={{ height: "1px", background: "var(--border-subtle)", margin: "6px 0" }} />
                  <div style={{ padding: "4px 12px", fontSize: "10px", color: "var(--text-tertiary)", fontWeight: "500" }}>
                    Saved Expressions
                  </div>
                  {currentState.savedExpressions.map((expr, idx) => (
                    <button
                      key={idx}
                      onClick={() => onAction("aggregate_with_saved_expression", { expression: expr })}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        width: "100%",
                        padding: "8px 12px",
                        border: "none",
                        background: "transparent",
                        color: "var(--text-secondary)",
                        fontSize: "11px",
                        cursor: "pointer",
                        borderRadius: "4px",
                        textAlign: "left",
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.background = "var(--bg-hover)"}
                      onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
                    >
                      <span style={{ opacity: 0.7 }}>💾</span>
                      <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {expr.name || expr.expression}
                      </span>
                    </button>
                  ))}
                </>
              )}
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

        <div style={{ height: "1px", background: "var(--border-subtle)", margin: "6px 0" }} />

        {/* Create Calculated Column */}
        <button
          onClick={() => onAction("create_calculated", column)}
          className="context-menu-btn"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            width: "100%",
            padding: "10px 12px",
            border: "none",
            background: "transparent",
            color: "var(--text-secondary)",
            fontSize: "13px",
            cursor: "pointer",
            borderRadius: "6px",
            textAlign: "left",
            transition: "all 0.15s ease",
          }}
          onMouseEnter={(e) => e.currentTarget.style.background = "var(--bg-hover)"}
          onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
        >
          <span style={{ width: "20px", textAlign: "center" }}>🧮</span>
          Create Expression...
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
// AGGREGATION EXPRESSION DIALOG
// ============================================================================
function AggregationExpressionDialog({ baseColumn, column, tableName, func, onClose, onSave, existing, nodes = [], savedExpressions = [], savedExpression = null }) {
  const [selectedFunc, setSelectedFunc] = useState(func || "");
  const [expression, setExpression] = useState(savedExpression?.expression || existing?.expression || baseColumn);
  const [name, setName] = useState(savedExpression?.name || existing?.name || "");
  const [saveExpression, setSaveExpression] = useState(false);
  const [selectedTable, setSelectedTable] = useState("");
  const [selectedColumn, setSelectedColumn] = useState("");
  const [selectedOperator, setSelectedOperator] = useState("");
  const textareaRef = useRef(null);

  // Extract tables data
  const tablesData = useMemo(() => {
    const tables = [];
    
    // Use short aliases (industry standard: t1, t2, t3, etc.)
    nodes.forEach((node, index) => {
      const tableAlias = `t${index + 1}`;
      const tableId = node.id;
      const displayName = node.data?.tableName || tableId;
      const nodeColumns = node.data?.columns || [];
      
      tables.push({
        id: tableId,
        displayName,
        alias: tableAlias,
        columns: nodeColumns.map(col => {
          let label = col.name;
          if (col.type) label += ` (${col.type})`;
          if (col.is_primary_key) label += ' 🔑';
          else if (col.name.endsWith('_id') && col.name !== 'id') label += ' 🔗';
          return {
            value: `${tableAlias}.${col.name}`,
            label: label,
            columnName: col.name,
          };
        }),
      });
    });
    return tables;
  }, [nodes]);

  const selectedTableColumns = useMemo(() => {
    if (!selectedTable) return [];
    const table = tablesData.find(t => t.id === selectedTable);
    return table?.columns || [];
  }, [selectedTable, tablesData]);

  const operators = [
    { value: "+", label: "+ (Add)" },
    { value: "-", label: "- (Subtract)" },
    { value: "*", label: "* (Multiply)" },
    { value: "/", label: "/ (Divide)" },
  ];

  const insertAtCursor = (text) => {
    const textarea = textareaRef.current;
    if (textarea) {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const newExpression = expression.substring(0, start) + text + expression.substring(end);
      setExpression(newExpression);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + text.length, start + text.length);
      }, 0);
    } else {
      setExpression(prev => prev + text);
    }
  };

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
        minWidth: "500px",
        maxWidth: "700px",
        boxShadow: "0 16px 64px rgba(0,0,0,0.5)",
      }}>
        <h3 style={{ margin: "0 0 20px", fontSize: "16px", fontWeight: "600", color: "var(--text-primary)" }}>
          {func ? `${func} Expression` : "Create Aggregation Expression"}
        </h3>
        
        {!func && (
          <div className="form-group" style={{ marginBottom: "16px" }}>
            <label className="form-label">Aggregation Function</label>
            <select
              className="form-select"
              value={selectedFunc}
              onChange={(e) => setSelectedFunc(e.target.value)}
            >
              <option value="">Select function...</option>
              {["SUM", "AVG", "COUNT", "MIN", "MAX"].map(f => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </div>
        )}

        <div className="form-group" style={{ marginBottom: "16px" }}>
          <label className="form-label" style={{ marginBottom: "8px" }}>
            Expression (e.g., {baseColumn} * quantity)
          </label>
          
          <div style={{ 
            display: "grid", 
            gridTemplateColumns: "1fr 1fr", 
            gap: "8px", 
            marginBottom: "8px" 
          }}>
            <select
              className="form-select"
              value={selectedTable}
              onChange={(e) => {
                setSelectedTable(e.target.value);
                setSelectedColumn("");
              }}
            >
              <option value="">Select Table...</option>
              {tablesData.map((table) => (
                <option key={table.id} value={table.id}>
                  {table.displayName} ({table.alias})
                </option>
              ))}
            </select>

            <select
              className="form-select"
              value={selectedColumn}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedColumn("");
                if (val) insertAtCursor(val);
              }}
              disabled={!selectedTable}
            >
              <option value="">{selectedTable ? "Select Column..." : "Select table first..."}</option>
              {selectedTableColumns.map((col, idx) => (
                <option key={idx} value={col.value}>{col.label}</option>
              ))}
            </select>
          </div>

          <div style={{ display: "flex", gap: "8px", marginBottom: "8px" }}>
            <select
              className="form-select"
              value={selectedOperator}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedOperator("");
                if (val) insertAtCursor(` ${val} `);
              }}
              style={{ flex: 1 }}
            >
              <option value="">Select Operator...</option>
              {operators.map((op, idx) => (
                <option key={idx} value={op.value}>{op.label}</option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => insertAtCursor("(")}
              style={{ padding: "4px 8px" }}
            >
              (
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => insertAtCursor(")")}
              style={{ padding: "4px 8px" }}
            >
              )
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => insertAtCursor(baseColumn)}
              style={{ padding: "4px 8px" }}
            >
              {baseColumn.split('.').pop()}
            </button>
          </div>

          <textarea
            ref={textareaRef}
            className="form-textarea"
            value={expression}
            onChange={(e) => setExpression(e.target.value)}
            placeholder={`Example: ${baseColumn} * quantity\nor: price + tax`}
            style={{
              minHeight: "80px",
              fontFamily: "var(--font-mono)",
              fontSize: "13px",
            }}
            autoFocus
          />
        </div>

        <div className="form-group" style={{ marginBottom: "16px" }}>
          <label className="form-label">Name (optional - for display)</label>
          <input
            type="text"
            className="form-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Total Price, Revenue, etc."
          />
        </div>

        <div style={{ marginBottom: "16px", display: "flex", alignItems: "center", gap: "8px" }}>
          <input
            type="checkbox"
            id="save-expr"
            checked={saveExpression}
            onChange={(e) => setSaveExpression(e.target.checked)}
            style={{ cursor: "pointer" }}
          />
          <label htmlFor="save-expr" style={{ fontSize: "12px", color: "var(--text-secondary)", cursor: "pointer" }}>
            Save expression for reuse
          </label>
        </div>

        <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
          <button className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          {existing && (
            <button
              className="btn btn-danger"
              onClick={() => onSave(null)}
            >
              Remove
            </button>
          )}
          <button
            className="btn btn-primary"
            onClick={() => {
              if (!expression.trim()) {
                alert("Please enter an expression");
                return;
              }
              if (!func && !selectedFunc) {
                alert("Please select an aggregation function");
                return;
              }
              const finalFunc = func || selectedFunc;
              onSave({
                func: finalFunc,
                expression: expression.trim(),
                name: name.trim() || undefined,
                saveExpression: saveExpression,
              });
            }}
          >
            {existing ? "Update" : "Create"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// CALCULATED COLUMN DIALOG
// ============================================================================
function CalculatedColumnDialog({ baseColumn, column, tableName, onClose, onSave, existing, nodes = [] }) {
  const [expression, setExpression] = useState(existing?.expression || `${baseColumn}`);
  const [alias, setAlias] = useState(existing?.alias || "");
  const [selectedTable, setSelectedTable] = useState("");
  const [selectedColumn, setSelectedColumn] = useState("");
  const [selectedOperator, setSelectedOperator] = useState("");
  const [selectedValue, setSelectedValue] = useState("");
  const textareaRef = useRef(null);

  // Extract all available tables with their aliases and columns - dynamically updates
  const tablesData = useMemo(() => {
    const tables = [];
    const aliasCounts = {};
    
    // Helper to create clean alias from table name
    const createAlias = (tableName) => {
      const parts = tableName.split('.');
      const name = parts[parts.length - 1];
      let alias = name.toLowerCase()
        .replace(/[^a-z0-9_]/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_|_$/g, '');
      if (/^[0-9]/.test(alias)) alias = 't_' + alias;
      if (aliasCounts[alias]) {
        aliasCounts[alias]++;
        alias = `${alias}_${aliasCounts[alias]}`;
      } else {
        aliasCounts[alias] = 1;
      }
      return alias;
    };
    
    nodes.forEach((node) => {
      const tableName = node.data?.tableName || node.id.split('.').pop();
      const tableAlias = createAlias(tableName);
      const tableId = node.id;
      const displayName = node.data?.tableName || tableId;
      const nodeColumns = node.data?.columns || [];
      
      tables.push({
        id: tableId,
        displayName,
        alias: tableAlias,
        columns: nodeColumns.map(col => {
          // Build dynamic label with type and key indicators
          let label = col.name;
          if (col.type) {
            label += ` (${col.type})`;
          }
          if (col.is_primary_key) {
            label += ' 🔑';
          } else if (col.name.endsWith('_id') && col.name !== 'id') {
            label += ' 🔗';
          }
          return {
            value: `${tableAlias}.${col.name}`,
            label: label,
            columnName: col.name,
            type: col.type,
            isPrimaryKey: col.is_primary_key,
          };
        }),
      });
    });
    return tables;
  }, [nodes]);

  // Get columns for selected table
  const selectedTableColumns = useMemo(() => {
    if (!selectedTable) return [];
    const table = tablesData.find(t => t.id === selectedTable);
    return table?.columns || [];
  }, [selectedTable, tablesData]);

  const operators = [
    { value: "+", label: "+ (Add)" },
    { value: "-", label: "- (Subtract)" },
    { value: "*", label: "* (Multiply)" },
    { value: "/", label: "/ (Divide)" },
    { value: "%", label: "% (Modulo)" },
    { value: "||", label: "|| (Concatenate)" },
  ];

  const functions = [
    { value: "ROUND", label: "ROUND()" },
    { value: "ABS", label: "ABS()" },
    { value: "CEIL", label: "CEIL()" },
    { value: "FLOOR", label: "FLOOR()" },
    { value: "SQRT", label: "SQRT()" },
    { value: "POWER", label: "POWER()" },
    { value: "COALESCE", label: "COALESCE()" },
    { value: "NULLIF", label: "NULLIF()" },
  ];

  const insertAtCursor = (text) => {
    const textarea = textareaRef.current;
    if (textarea) {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const newExpression = expression.substring(0, start) + text + expression.substring(end);
      setExpression(newExpression);
      // Set cursor position after inserted text
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + text.length, start + text.length);
      }, 0);
    } else {
      setExpression(prev => prev + text);
    }
  };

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
        minWidth: "500px",
        maxWidth: "700px",
        boxShadow: "0 16px 64px rgba(0,0,0,0.5)",
      }}>
        <h3 style={{ margin: "0 0 20px", fontSize: "16px", fontWeight: "600", color: "var(--text-primary)" }}>
          Create Calculated Column
        </h3>
        
        <div style={{ marginBottom: "16px" }}>
          <label className="form-label" style={{ marginBottom: "8px" }}>
            Expression
          </label>
          
          {/* Quick Insert Toolbar */}
          <div style={{ 
            display: "grid", 
            gridTemplateColumns: "1fr 1fr 1fr", 
            gap: "8px", 
            marginBottom: "12px" 
          }}>
            {/* Table Dropdown - Select Table First */}
            <select
              className="form-select"
              value={selectedTable}
              onChange={(e) => {
                setSelectedTable(e.target.value);
                setSelectedColumn(""); // Reset column when table changes
              }}
            >
              <option value="">Select Table...</option>
              {tablesData.map((table) => (
                <option key={table.id} value={table.id}>
                  {table.displayName} ({table.alias})
                </option>
              ))}
            </select>

            {/* Column Dropdown - Shows columns from selected table */}
            <select
              className="form-select"
              value={selectedColumn}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedColumn("");
                if (val) insertAtCursor(val);
              }}
              disabled={!selectedTable}
            >
              <option value="">
                {selectedTable ? "Select Column..." : "Select table first..."}
              </option>
              {selectedTableColumns.map((col, idx) => (
                <option key={idx} value={col.value}>
                  {col.label}
                </option>
              ))}
            </select>

            {/* Operator Dropdown */}
            <select
              className="form-select"
              value={selectedOperator}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedOperator("");
                if (val) insertAtCursor(` ${val} `);
              }}
            >
              <option value="">Select Operator...</option>
              {operators.map((op, idx) => (
                <option key={idx} value={op.value}>{op.label}</option>
              ))}
            </select>

            {/* Functions Dropdown */}
            <select
              className="form-select"
              value={selectedValue}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedValue("");
                if (val) {
                  // Insert function with placeholder
                  if (val === "ROUND" || val === "POWER") {
                    insertAtCursor(`${val}(, 2)`);
                  } else {
                    insertAtCursor(`${val}()`);
                  }
                }
              }}
            >
              <option value="">Select Function...</option>
              {functions.map((fn, idx) => (
                <option key={idx} value={fn.value}>{fn.label}</option>
              ))}
            </select>
          </div>

          {/* Expression Textarea */}
          <textarea
            ref={textareaRef}
            className="form-textarea"
            value={expression}
            onChange={(e) => setExpression(e.target.value)}
            placeholder={`Example: ${baseColumn} * 2\nor: ${baseColumn} + products.price\nor: (${baseColumn} - orders.discount) * 1.1`}
            style={{
              minHeight: "120px",
              fontFamily: "var(--font-mono)",
              fontSize: "13px",
            }}
            autoFocus
          />
          
          {/* Quick Insert Buttons */}
          <div style={{ 
            display: "flex", 
            gap: "6px", 
            marginTop: "10px", 
            flexWrap: "wrap",
            alignItems: "center"
          }}>
            <span style={{ fontSize: "11px", color: "var(--text-tertiary)", marginRight: "4px" }}>Quick insert:</span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => insertAtCursor("(")}
              style={{ padding: "4px 8px", fontSize: "12px" }}
            >
              (
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => insertAtCursor(")")}
              style={{ padding: "4px 8px", fontSize: "12px" }}
            >
              )
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => insertAtCursor(baseColumn)}
              style={{ padding: "4px 8px", fontSize: "12px" }}
              title={`Insert ${baseColumn}`}
            >
              {baseColumn.split('.').pop()}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => insertAtCursor(" * ")}
              style={{ padding: "4px 8px", fontSize: "12px" }}
            >
              ×
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => insertAtCursor(" + ")}
              style={{ padding: "4px 8px", fontSize: "12px" }}
            >
              +
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => insertAtCursor(" - ")}
              style={{ padding: "4px 8px", fontSize: "12px" }}
            >
              −
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => insertAtCursor(" / ")}
              style={{ padding: "4px 8px", fontSize: "12px" }}
            >
              ÷
            </button>
          </div>
          
          <div style={{ marginTop: "8px", fontSize: "11px", color: "var(--text-tertiary)", lineHeight: "1.4" }}>
            💡 Tip: Select a table first, then choose a column. The table name is automatically included as an alias. You can also type directly in the expression field.
          </div>
        </div>

        <div className="form-group" style={{ marginBottom: "20px" }}>
          <label className="form-label">
            Alias (optional)
          </label>
          <input
            type="text"
            className="form-input"
            value={alias}
            onChange={(e) => setAlias(e.target.value)}
            placeholder="e.g., total_price, revenue, etc."
          />
        </div>

        <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
          <button
            className="btn btn-secondary"
            onClick={onClose}
          >
            Cancel
          </button>
          {existing && (
            <button
              className="btn btn-danger"
              onClick={() => onSave(null)}
            >
              Remove
            </button>
          )}
          <button
            className="btn btn-primary"
            onClick={() => {
              if (!expression.trim()) {
                alert("Please enter an expression");
                return;
              }
              onSave({ expression: expression.trim(), alias: alias.trim() || undefined });
            }}
          >
            {existing ? "Update" : "Create"}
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
// CUSTOM EDGE WITH DELETE BUTTON (SIMPLIFIED)
// ============================================================================
function CustomEdgeWithDelete({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, style = {}, markerEnd, label, labelStyle, labelBgStyle, data }) {
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });
  const [isHovered, setIsHovered] = useState(false);

  const handleDelete = useCallback((e) => {
    e.stopPropagation();
    e.preventDefault();
    console.log("Delete button clicked for edge:", id);
    if (data?.onDelete) {
      console.log("Calling onDelete callback");
      data.onDelete(id);
    } else {
      console.warn("No onDelete callback found in data:", data);
    }
  }, [id, data]);

  // Calculate position for delete button (above the label)
  const deleteButtonX = labelX;
  const deleteButtonY = labelY - 25;

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        style={{ ...style, pointerEvents: "stroke" }}
        markerEnd={markerEnd}
      />
      {/* Label */}
      {label && (
        <g>
          <rect
            x={labelX - (label.length * 3.5)}
            y={labelY - 8}
            width={label.length * 7}
            height={16}
            fill={labelBgStyle?.fill || "var(--bg-secondary)"}
            fillOpacity={labelBgStyle?.fillOpacity || 0.9}
            rx={4}
          />
          <text
            x={labelX}
            y={labelY}
            textAnchor="middle"
            dominantBaseline="middle"
            fill={labelStyle?.fill || "var(--text-secondary)"}
            fontSize={labelStyle?.fontSize || 11}
            fontWeight={labelStyle?.fontWeight || 500}
          >
            {label}
          </text>
        </g>
      )}
      {/* Delete Button - Always Visible, Simple and Clickable */}
      <g
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          console.log("Delete button clicked for edge:", id);
          if (data?.onDelete) {
            console.log("Calling onDelete with id:", id);
            data.onDelete(id);
          } else {
            console.error("No onDelete callback!", data);
          }
        }}
        style={{ cursor: "pointer" }}
      >
        <circle
          cx={deleteButtonX}
          cy={deleteButtonY}
          r={16}
          fill={isHovered ? "var(--accent-red)" : "var(--bg-secondary)"}
          stroke={isHovered ? "var(--accent-red)" : "var(--border-default)"}
          strokeWidth={2}
          onClick={(e) => {
            e.stopPropagation();
            e.preventDefault();
            console.log("Circle clicked - deleting edge:", id);
            if (data?.onDelete) {
              data.onDelete(id);
            }
          }}
          style={{ pointerEvents: "all", cursor: "pointer" }}
        />
        <text
          x={deleteButtonX}
          y={deleteButtonY}
          textAnchor="middle"
          dominantBaseline="middle"
          fill={isHovered ? "white" : "var(--accent-red)"}
          fontSize={20}
          fontWeight="bold"
          style={{ pointerEvents: "none", userSelect: "none" }}
        >
          ×
        </text>
      </g>
    </>
  );
}

// ============================================================================
// ENHANCED TABLE NODE - VISUAL QUERY BUILDING
// ============================================================================
function TableNodeV2({ data, selected, id }) {
  const {
    tableName,
    catalog,
    schema,
    columns,
    queryState,
    onColumnClick,
    onColumnRightClick,
    onDeleteTable,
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
          position: "relative",
        }}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" width="18" height="18">
          <rect x="3" y="3" width="18" height="18" rx="2"/>
          <line x1="3" y1="9" x2="21" y2="9"/>
          <line x1="9" y1="3" x2="9" y2="21"/>
        </svg>
        <span style={{ color: "white", fontWeight: "600", fontSize: "14px", flex: 1 }}>{tableName}</span>
        <span style={{ color: "rgba(255,255,255,0.7)", fontSize: "11px" }}>({alias})</span>
        {onDeleteTable && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDeleteTable(id);
            }}
            style={{
              background: "rgba(255, 255, 255, 0.2)",
              border: "none",
              borderRadius: "4px",
              width: "24px",
              height: "24px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              padding: 0,
              color: "white",
              fontSize: "16px",
              fontWeight: "bold",
              transition: "all 0.15s ease",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "rgba(255, 255, 255, 0.3)";
              e.currentTarget.style.transform = "scale(1.1)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "rgba(255, 255, 255, 0.2)";
              e.currentTarget.style.transform = "scale(1)";
            }}
            title="Remove table from canvas"
          >
            ×
          </button>
        )}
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
                    Σ {(() => {
                      const agg = queryState.aggregations.find(a => a.column === colFullName || (a.expression && a.column === colFullName));
                      if (agg?.expression) {
                        return `${agg.func}(${agg.name || 'expr'})`;
                      }
                      return agg?.func || '';
                    })()}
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
    calculatedColumns: [], // Array of { id, expression, alias }
    savedExpressions: [], // Array of { name, expression }
  });

  // Context menu state
  const [contextMenu, setContextMenu] = useState(null);
  
  // Dialog states
  const [filterDialog, setFilterDialog] = useState(null);
  const [orderByDialog, setOrderByDialog] = useState(null);
  const [calculatedColumnDialog, setCalculatedColumnDialog] = useState(null);
  const [aggregationExpressionDialog, setAggregationExpressionDialog] = useState(null);
  
  // Saved expressions (could be moved to localStorage or backend later)
  const [savedExpressions, setSavedExpressions] = useState([]);
  
  // Available tables - MUST be defined before useEffects that use it
  const [availableTables, setAvailableTables] = useState([]);
  
  // State persistence flag to avoid saving during initial load
  const [isInitialized, setIsInitialized] = useState(false);
  
  // Storage key for this data source
  const storageKey = `schema-canvas-state-${dataSourceId || 'default'}`;
  
  // Generated SQL
  const [generatedSQL, setGeneratedSQL] = useState("");

  const nodeTypes = useMemo(() => ({ tableNode: TableNodeV2 }), []);
  
  // Handle edge delete
  const handleEdgeDelete = useCallback((edgeId) => {
    console.log("Deleting edge:", edgeId);
    console.log("Current edges:", edges.map(e => e.id));
    setEdges((eds) => {
      const filtered = eds.filter(e => e.id !== edgeId);
      console.log("Filtered edges:", filtered.map(e => e.id));
      return filtered;
    });
  }, [edges, setEdges]);

  // Edge types with delete functionality
  const edgeTypes = useMemo(() => ({
    deletable: (props) => {
      return (
        <CustomEdgeWithDelete
          {...props}
          data={{
            ...props.data,
            onDelete: handleEdgeDelete,
          }}
        />
      );
    },
  }), [handleEdgeDelete]);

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
            // Ensure all edges have the deletable type
            const edgesWithType = state.edges.map(edge => ({
              ...edge,
              type: edge.type || "deletable",
            }));
            setEdges(edgesWithType);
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

  // Remove table from canvas
  const removeTableFromCanvas = useCallback((nodeId) => {
    // Find the node to get table info
    const removedNode = nodes.find((n) => n.id === nodeId);
    const fullTableName = removedNode?.data?.tableName || nodeId;
    
    // Remove the node
    setNodes((nds) => nds.filter((n) => n.id !== nodeId));
    
    // Remove all edges connected to this node
    setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
    
    // Add table back to available tables
    if (removedNode && removedNode.data) {
      const tableData = {
        fullName: nodeId,
        table: removedNode.data.tableName,
        catalog: removedNode.data.catalog,
        schema: removedNode.data.schema,
        columns: removedNode.data.columns,
      };
      setAvailableTables((prev) => {
        // Check if table is already in available tables
        const exists = prev.some(t => (t.fullName || t.table || t.name) === nodeId);
        if (!exists) {
          return [...prev, tableData];
        }
        return prev;
      });
    }
    
    // Clean up query state - remove columns, filters, aggregations, etc. for this table
    const tablePrefix = `${fullTableName}.`;
    setQueryState((prev) => {
      return {
        ...prev,
        selectedColumns: (prev.selectedColumns || []).filter(col => !col.startsWith(tablePrefix)),
        filters: (prev.filters || []).filter(f => !f.column.startsWith(tablePrefix)),
        aggregations: (prev.aggregations || []).filter(a => !a.column.startsWith(tablePrefix)),
        groupBy: (prev.groupBy || []).filter(g => !g.startsWith(tablePrefix)),
        orderBy: prev.orderBy?.column?.startsWith(tablePrefix) ? null : prev.orderBy,
        calculatedColumns: (prev.calculatedColumns || []).filter(calc => {
          // Remove calculated columns that reference this table
          const expr = calc.expression || "";
          return !expr.includes(tablePrefix);
        }),
      };
    });
  }, [nodes, setNodes, setEdges]);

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
            ...prev.aggregations.filter(a => a.column !== colFullName && !(a.expression && a.column === colFullName)),
            { column: colFullName, func: data.func },
          ],
        }));
        break;
      
      case "aggregate_with_expression":
        setAggregationExpressionDialog({
          baseColumn: colFullName,
          column: contextMenu.column,
          tableName: contextMenu.tableName,
          func: data.func,
          nodes: nodes,
          savedExpressions: savedExpressions,
        });
        break;
        
      case "aggregate_with_saved_expression":
        // Apply saved expression with a function (user needs to select function)
        setAggregationExpressionDialog({
          baseColumn: colFullName,
          column: contextMenu.column,
          tableName: contextMenu.tableName,
          func: null, // User will select
          savedExpression: data.expression,
          nodes: nodes,
          savedExpressions: savedExpressions,
        });
        break;
      
      case "remove_aggregate":
        setQueryState(prev => ({
          ...prev,
          aggregations: prev.aggregations.filter(a => a.column !== colFullName && a.expression !== data.expression),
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
        
      case "create_calculated":
        setCalculatedColumnDialog({
          baseColumn: colFullName,
          column: contextMenu.column,
          tableName: contextMenu.tableName,
          nodes: nodes, // Pass nodes so dialog can show available columns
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

  // Handle aggregation expression save
  const handleAggregationExpressionSave = useCallback((aggData) => {
    if (aggData === null) {
      // Remove aggregation
      if (aggregationExpressionDialog?.existing) {
        setQueryState(prev => ({
          ...prev,
          aggregations: (prev.aggregations || []).filter(a => 
            a.expression !== aggregationExpressionDialog.existing.expression
          ),
        }));
      }
    } else {
      const colFullName = `${aggregationExpressionDialog.tableName}.${aggregationExpressionDialog.column.name}`;
      const newAgg = {
        column: colFullName, // Keep for compatibility
        func: aggData.func,
        expression: aggData.expression,
        alias: aggData.name || `${aggData.func.toLowerCase()}_expr`,
      };
      
      // Save expression if requested
      if (aggData.saveExpression && aggData.name) {
        setSavedExpressions(prev => [
          ...prev.filter(e => e.name !== aggData.name),
          { name: aggData.name, expression: aggData.expression },
        ]);
      }
      
      setQueryState(prev => ({
        ...prev,
        aggregations: [
          ...(prev.aggregations || []).filter(a => 
            !(a.expression && a.column === colFullName && a.func === aggData.func)
          ),
          newAgg,
        ],
      }));
    }
    setAggregationExpressionDialog(null);
  }, [aggregationExpressionDialog]);

  // Handle calculated column save
  const handleCalculatedColumnSave = useCallback((calculatedColumn) => {
    if (calculatedColumn === null) {
      // Remove calculated column (if editing)
      if (calculatedColumnDialog?.existing) {
        setQueryState(prev => ({
          ...prev,
          calculatedColumns: (prev.calculatedColumns || []).filter(c => c.id !== calculatedColumnDialog.existing.id),
        }));
      }
    } else {
      // Add/update calculated column
      const newCalc = {
        id: calculatedColumnDialog?.existing?.id || Date.now().toString(),
        expression: calculatedColumn.expression,
        alias: calculatedColumn.alias || `calc_${Date.now()}`,
      };
      setQueryState(prev => ({
        ...prev,
        calculatedColumns: [
          ...(prev.calculatedColumns || []).filter(c => c.id !== newCalc.id),
          newCalc,
        ],
      }));
    }
    setCalculatedColumnDialog(null);
  }, [calculatedColumnDialog]);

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

    // Check if table is already on canvas to prevent duplicates
    const tableName = table.table || table.name;
    const isAlreadyOnCanvas = nodes.some(n => {
      const nodeTableName = n.data?.tableName || n.id.split('.').pop();
      return nodeTableName === tableName || n.id === fullName;
    });
    
    if (isAlreadyOnCanvas) {
      console.warn(`Table "${tableName}" is already on the canvas`);
      return;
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
        onDeleteTable: removeTableFromCanvas,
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
        onDeleteTable: removeTableFromCanvas,
      },
    })));
  }, [queryState, handleColumnClick, handleColumnRightClick, setNodes]);

  // Handle edge connection (JOIN)
  const onConnect = useCallback((params) => {
    const newEdge = {
      ...params,
      type: "deletable", // Use custom edge type with delete button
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

    const { selectedColumns, filters, aggregations, groupBy, orderBy, limit, calculatedColumns = [] } = queryState;
    
    // Build SELECT
    // Helper to find node ID and alias from full column name
    const getColumnAlias = (fullColName) => {
      // fullColName format: "tableName.columnName" or "catalog.schema.tableName.columnName"
      const parts = fullColName.split(".");
      const colName = parts.pop(); // Last part is always the column name
      const tablePath = parts.join("."); // Everything before the column name
      
      // Try multiple matching strategies
      // 1. Try exact match with node ID (for full paths like "catalog.schema.table")
      const exactMatch = nodes.find(n => {
        // Check if column path starts with node ID
        return fullColName.startsWith(n.id + ".") || tablePath === n.id;
      });
      if (exactMatch) {
        // Return the actual table name (node.id) instead of alias
        return { alias: exactMatch.id, colName, tableName: exactMatch.id };
      }
      
      // 2. Try matching by table name from node.data.tableName
      // Extract the actual table name (last part of the path)
      const tableName = parts.length > 0 ? parts[parts.length - 1] : null;
      
      if (tableName) {
        // Try to find node by matching tableName with node.data.tableName
        const matchByTableName = nodes.find(n => {
          const nodeTableName = n.data?.tableName;
          if (!nodeTableName) return false;
          
          // Direct match
          if (nodeTableName === tableName) return true;
          
          // Check if node ID ends with the table name
          if (n.id.endsWith(`.${tableName}`) || n.id === tableName) return true;
          
          // Check if table name is in the node ID path
          const nodeIdParts = n.id.split(".");
          if (nodeIdParts.includes(tableName)) return true;
          
          return false;
        });
        
        if (matchByTableName) {
          // Return the actual table name (node.id) instead of alias
          return { alias: matchByTableName.id, colName, tableName: matchByTableName.id };
        }
        
        // Try matching by node ID ending with table name
        const matchById = nodes.find(n => {
          const nodeIdParts = n.id.split(".");
          const nodeTableName = nodeIdParts[nodeIdParts.length - 1];
          return nodeTableName === tableName;
        });
        
        if (matchById) {
          // Return the actual table name (node.id) instead of alias
          return { alias: matchById.id, colName, tableName: matchById.id };
        }
      }
      
      // 3. If we still can't match, this column is from a table not in the query
      // Don't use fallback - return null to indicate error
      console.error(`Could not match column "${fullColName}" to any table in query.`, {
        tablePath,
        tableName,
        availableNodes: nodes.map(n => ({ id: n.id, tableName: n.data?.tableName }))
      });
      
      // Return null to indicate this column should be skipped
      return null;
    };

    const selectParts = [];
    
    // Get columns that are being aggregated (should not be added as plain columns)
    const aggregatedColumnsSet = new Set(aggregations.map(a => a.column));
    
    // Add selected columns (but skip if they're aggregated)
    selectedColumns.forEach(col => {
      // Skip if this column is being aggregated
      if (aggregatedColumnsSet.has(col)) return;
      
      // Extract table name from column to verify it's in the query
      const parts = col.split(".");
      const colName = parts.pop();
      const tablePath = parts.join(".");
      
      // Check if this column's table is in the query
      const tableInQuery = nodes.some(n => {
        // Check if column path matches node ID or table name
        return col.startsWith(n.id + ".") || 
               (n.data?.tableName && col.startsWith(n.data.tableName + ".")) ||
               (tablePath && (n.id === tablePath || n.id.endsWith(`.${tablePath}`) || n.data?.tableName === tablePath));
      });
      
      if (!tableInQuery) {
        console.warn(`Column "${col}" is from a table not in the query, skipping`);
        return;
      }
      
      const columnInfo = getColumnAlias(col);
      if (!columnInfo) {
        // getColumnAlias returned null, meaning column couldn't be matched to a table
        console.warn(`Column "${col}" could not be matched to a table in the query, skipping`);
        return;
      }
      
      const { alias, colName: validatedColName } = columnInfo;
      // alias now contains the table name (node.id), not t1/t2
      selectParts.push(`${alias}.${validatedColName}`);
    });
    
    // Add aggregations
    aggregations.forEach(agg => {
      if (agg.expression) {
        // Custom expression aggregation: SUM(price * quantity)
        const aliasName = agg.alias || agg.name || `${agg.func.toLowerCase()}_expr`;
        selectParts.push(`${agg.func}(${agg.expression}) AS ${aliasName}`);
      } else {
        // Standard column aggregation: SUM(column)
        const columnInfo = getColumnAlias(agg.column);
        if (columnInfo) {
          const { alias, colName } = columnInfo;
          // alias now contains the table name (node.id), not t1/t2
          selectParts.push(`${agg.func}(${alias}.${colName}) AS ${agg.func.toLowerCase()}_${colName}`);
        }
      }
    });

    // Add calculated columns
    calculatedColumns.forEach(calc => {
      // The expression can contain column references like "orders.price" or "table.column"
      // We'll use the expression as-is since it's user-defined SQL
      const aliasName = calc.alias || `calc_${calc.id}`;
      selectParts.push(`(${calc.expression}) AS ${aliasName}`);
    });

    if (selectParts.length === 0) {
      selectParts.push(`${nodes[0].id}.*`);
    }

    // Identify tables that have selected columns
    const tablesWithSelectedColumns = new Set();
    selectedColumns.forEach(col => {
      const parts = col.split(".");
      const colName = parts.pop();
      const tablePath = parts.join(".");
      
      // Find which node this column belongs to
      const matchingNode = nodes.find(n => {
        return col.startsWith(n.id + ".") || 
               (n.data?.tableName && col.startsWith(n.data.tableName + ".")) ||
               (tablePath && (n.id === tablePath || n.id.endsWith(`.${tablePath}`) || n.data?.tableName === tablePath));
      });
      
      if (matchingNode) {
        tablesWithSelectedColumns.add(matchingNode.id);
      }
    });
    
    // Build FROM clause
    const firstNode = nodes[0];
    
    // Build JOINs from edges (explicit connections only)
    const joinClauses = [];
    const joinedTables = new Set([firstNode.id]);
    
    // Add JOINs from edges (explicit connections)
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
      
      // Use table names instead of aliases in JOIN clauses
      // Determine which table to JOIN (the one not yet in FROM)
      if (!joinedTables.has(targetNode.id)) {
        joinClauses.push(`INNER JOIN ${targetNode.id} ON ${sourceNode.id}.${sourceCol} = ${targetNode.id}.${targetCol}`);
        joinedTables.add(targetNode.id);
      } else if (!joinedTables.has(sourceNode.id)) {
        joinClauses.push(`INNER JOIN ${sourceNode.id} ON ${targetNode.id}.${targetCol} = ${sourceNode.id}.${sourceCol}`);
        joinedTables.add(sourceNode.id);
      }
    });
    
    // Build FROM clause: include all tables with selected columns
    // If there are explicit JOINs, use JOIN syntax; otherwise use comma-separated FROM
    let fromClause;
    if (joinClauses.length > 0) {
      // Use JOIN syntax when explicit joins exist
      // Use table name directly, no alias
      fromClause = `FROM ${firstNode.id}`;
      // JOIN clauses are added separately in joinClauses array (already use table names)
    } else {
      // No explicit JOINs: use comma-separated FROM clause for all tables with selected columns
      // Use table names directly, no aliases
      const fromTables = Array.from(tablesWithSelectedColumns).map(tableId => {
        const tableNode = nodes.find(n => n.id === tableId);
        if (!tableNode) return null;
        return tableNode.id;
      }).filter(Boolean);
      
      if (fromTables.length > 0) {
        fromClause = `FROM ${fromTables.join(", ")}`;
      } else {
        fromClause = `FROM ${firstNode.id}`;
      }
    }

    // Build WHERE - use table names instead of aliases
    const whereParts = filters.map(f => {
      const columnInfo = getColumnAlias(f.column);
      if (!columnInfo) return null;
      const { alias, colName } = columnInfo;
      // alias now contains the table name (node.id), not t1/t2
      
      if (["IS NOT NULL", "IS NULL"].includes(f.operator)) {
        return `${alias}.${colName} ${f.operator}`;
      }
      const isNumeric = !isNaN(f.value) && !isNaN(parseFloat(f.value));
      return `${alias}.${colName} ${f.operator} ${isNumeric ? f.value : `'${f.value}'`}`;
    }).filter(Boolean);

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
          const columnInfo = getColumnAlias(col);
          if (!columnInfo) return null;
          const { alias, colName } = columnInfo;
          // alias now contains the table name (node.id), not t1/t2
          return `${alias}.${colName}`;
        }).filter(Boolean);
        if (groupByParts.length > 0) {
          groupByClause = `GROUP BY ${groupByParts.join(", ")}`;
        }
      }
    }

    // Build ORDER BY - use table names instead of aliases
    let orderByClause = "";
    if (orderBy) {
      const columnInfo = getColumnAlias(orderBy.column);
      if (columnInfo) {
        const { alias, colName } = columnInfo;
        // alias now contains the table name (node.id), not t1/t2
        orderByClause = `ORDER BY ${alias}.${colName} ${orderBy.direction}`;
      }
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
          edgeTypes={edgeTypes}
          fitView
          snapToGrid
          snapGrid={[20, 20]}
          defaultEdgeOptions={{ selectable: true }}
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
                {availableTables.map((table, index) => {
                  // Create unique key using table identifier and index
                  const tableId = table.fullName || table.table || table.name || `table-${index}`;
                  return (
                    <div
                      key={`available-table-${tableId}-${index}`}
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
                  );
                })}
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

        {/* Calculated Column Dialog */}
        {calculatedColumnDialog && (
          <CalculatedColumnDialog
            baseColumn={calculatedColumnDialog.baseColumn}
            column={calculatedColumnDialog.column}
            tableName={calculatedColumnDialog.tableName}
            existing={calculatedColumnDialog.existing}
            nodes={calculatedColumnDialog.nodes || nodes}
            onClose={() => setCalculatedColumnDialog(null)}
            onSave={handleCalculatedColumnSave}
          />
        )}

        {/* Aggregation Expression Dialog */}
        {aggregationExpressionDialog && (
          <AggregationExpressionDialog
            baseColumn={aggregationExpressionDialog.baseColumn}
            column={aggregationExpressionDialog.column}
            tableName={aggregationExpressionDialog.tableName}
            func={aggregationExpressionDialog.func}
            existing={aggregationExpressionDialog.existing}
            savedExpression={aggregationExpressionDialog.savedExpression}
            nodes={aggregationExpressionDialog.nodes || nodes}
            savedExpressions={aggregationExpressionDialog.savedExpressions || savedExpressions}
            onClose={() => setAggregationExpressionDialog(null)}
            onSave={handleAggregationExpressionSave}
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

