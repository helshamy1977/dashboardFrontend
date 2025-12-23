"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { buildChartOption } from "../../lib/charting";

// Dynamic import for ECharts to avoid SSR issues
const ReactECharts = dynamic(() => import("echarts-for-react"), { ssr: false });

const API_BASE = "http://127.0.0.1:8000";

// Chart type options for switcher
const CHART_TYPES = [
  { id: "bar", label: "Bar", icon: "📊" },
  { id: "pie", label: "Pie", icon: "🥧" },
  { id: "line", label: "Line", icon: "📈" },
  { id: "donut", label: "Donut", icon: "🍩" },
  { id: "area", label: "Area", icon: "📉" },
];

// Response format options
const FORMAT_OPTIONS = [
  { id: "formatted", label: "Formatted", icon: "✦" },
  { id: "compact", label: "Compact", icon: "≡" },
  { id: "raw", label: "Raw", icon: "{ }" },
];

// Simple markdown renderer (converts markdown to JSX)
function renderMarkdown(text, isCompact = false) {
  if (!text) return null;
  
  // Split into lines for processing
  const lines = text.split('\n');
  const elements = [];
  let listItems = [];
  let listType = null; // 'ul' or 'ol'
  let currentParagraph = [];
  
  const flushParagraph = () => {
    if (currentParagraph.length > 0) {
      elements.push(
        <p key={`p-${elements.length}`} style={{ margin: isCompact ? '4px 0' : '8px 0', lineHeight: '1.6' }}>
          {currentParagraph}
        </p>
      );
      currentParagraph = [];
    }
  };
  
  const flushList = () => {
    if (listItems.length > 0) {
      const ListTag = listType === 'ol' ? 'ol' : 'ul';
      elements.push(
        <ListTag key={`list-${elements.length}`} style={{ margin: isCompact ? '4px 0' : '12px 0', paddingLeft: '20px' }}>
          {listItems}
        </ListTag>
      );
      listItems = [];
      listType = null;
    }
  };
  
  // Process inline formatting
  const processInline = (line) => {
    const parts = [];
    let remaining = line;
    let keyIdx = 0;
    
    // Process **bold**
    while (remaining.includes('**')) {
      const start = remaining.indexOf('**');
      const end = remaining.indexOf('**', start + 2);
      if (end === -1) break;
      
      if (start > 0) {
        parts.push(remaining.substring(0, start));
      }
      parts.push(
        <strong key={`b-${keyIdx++}`} style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
          {remaining.substring(start + 2, end)}
        </strong>
      );
      remaining = remaining.substring(end + 2);
    }
    
    // Process *italic*
    if (remaining.includes('*') && !remaining.includes('**')) {
      const processedParts = [];
      let tempRemaining = remaining;
      while (tempRemaining.includes('*')) {
        const start = tempRemaining.indexOf('*');
        const end = tempRemaining.indexOf('*', start + 1);
        if (end === -1) break;
        
        if (start > 0) {
          processedParts.push(tempRemaining.substring(0, start));
        }
        processedParts.push(
          <em key={`i-${keyIdx++}`}>{tempRemaining.substring(start + 1, end)}</em>
        );
        tempRemaining = tempRemaining.substring(end + 1);
      }
      if (processedParts.length > 0) {
        processedParts.push(tempRemaining);
        parts.push(...processedParts);
        remaining = '';
      }
    }
    
    if (remaining) {
      parts.push(remaining);
    }
    
    return parts.length > 0 ? parts : line;
  };
  
  lines.forEach((line, lineIdx) => {
    const trimmedLine = line.trim();
    
    // Headers
    if (trimmedLine.startsWith('## ')) {
      flushParagraph();
      flushList();
      elements.push(
        <h3 key={`h3-${lineIdx}`} style={{ 
          fontSize: isCompact ? '13px' : '15px', 
          fontWeight: 600, 
          margin: isCompact ? '8px 0 4px' : '16px 0 8px',
          color: 'var(--accent-blue)',
          borderBottom: isCompact ? 'none' : '1px solid var(--border-subtle)',
          paddingBottom: isCompact ? 0 : '4px',
        }}>
          {processInline(trimmedLine.substring(3))}
        </h3>
      );
    } 
    else if (trimmedLine.startsWith('# ')) {
      flushParagraph();
      flushList();
      elements.push(
        <h2 key={`h2-${lineIdx}`} style={{ 
          fontSize: isCompact ? '14px' : '17px', 
          fontWeight: 700, 
          margin: isCompact ? '8px 0 4px' : '16px 0 8px',
          color: 'var(--text-primary)',
        }}>
          {processInline(trimmedLine.substring(2))}
        </h2>
      );
    }
    // Unordered list
    else if (trimmedLine.startsWith('- ') || trimmedLine.startsWith('• ')) {
      flushParagraph();
      if (listType !== 'ul') {
        flushList();
        listType = 'ul';
      }
      listItems.push(
        <li key={`li-${lineIdx}`} style={{ margin: isCompact ? '2px 0' : '4px 0', lineHeight: '1.5' }}>
          {processInline(trimmedLine.substring(2))}
        </li>
      );
    }
    // Numbered list
    else if (/^\d+\.\s/.test(trimmedLine)) {
      flushParagraph();
      if (listType !== 'ol') {
        flushList();
        listType = 'ol';
      }
      listItems.push(
        <li key={`li-${lineIdx}`} style={{ margin: isCompact ? '2px 0' : '4px 0', lineHeight: '1.5' }}>
          {processInline(trimmedLine.replace(/^\d+\.\s/, ''))}
        </li>
      );
    }
    // Empty line
    else if (trimmedLine === '') {
      flushParagraph();
      flushList();
    }
    // Regular text
    else {
      if (listType) {
        flushList();
      }
      currentParagraph.push(processInline(trimmedLine));
      currentParagraph.push(' ');
    }
  });
  
  flushParagraph();
  flushList();
  
  return elements;
}

// AI Panel Icons
const AIIcons = {
  sparkle: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
      <path d="M12 3l1.912 5.813a2 2 0 001.275 1.275L21 12l-5.813 1.912a2 2 0 00-1.275 1.275L12 21l-1.912-5.813a2 2 0 00-1.275-1.275L3 12l5.813-1.912a2 2 0 001.275-1.275L12 3z" />
    </svg>
  ),
  close: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
      <path d="M18 6L6 18M6 6l12 12" />
    </svg>
  ),
  send: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
      <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
    </svg>
  ),
  copy: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
    </svg>
  ),
  check: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
      <path d="M20 6L9 17l-5-5" />
    </svg>
  ),
  chart: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
      <path d="M18 20V10M12 20V4M6 20v-6" />
    </svg>
  ),
  database: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
      <ellipse cx="12" cy="5" rx="9" ry="3" />
      <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
      <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
    </svg>
  ),
  lightbulb: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
      <path d="M9 18h6M10 22h4M12 2v1M4.22 4.22l.71.71M1 12h2M4.22 19.78l.71-.71M12 17a5 5 0 100-10 5 5 0 000 10z" />
    </svg>
  ),
  message: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
      <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
    </svg>
  ),
  refresh: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
      <path d="M23 4v6h-6M1 20v-6h6" />
      <path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15" />
    </svg>
  ),
};

export default function AIPanel({
  isOpen,
  onClose,
  selectedDataSourceId,
  selectedWidgetId,
  dashboardId,  // NEW: Dashboard context for AI
  dataSources = [],
  onOpenInVisualBuilder,
}) {
  const router = useRouter();
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  // Panel state
  const [mode, setMode] = useState("chat"); // chat, build-chart, text-to-sql, explain
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  // Config state
  const [config, setConfig] = useState(null);
  const [configLoading, setConfigLoading] = useState(true);

  // Chat state
  const [messages, setMessages] = useState([]);
  const [conversationId, setConversationId] = useState(null);
  const [inputValue, setInputValue] = useState("");

  // Data source selection (for modes that need it)
  const [currentDataSourceId, setCurrentDataSourceId] = useState(selectedDataSourceId);

  // Build Chart response
  const [chartResponse, setChartResponse] = useState(null);
  const [selectedChartType, setSelectedChartType] = useState(null); // For chart type switcher
  const [addingToDashboard, setAddingToDashboard] = useState(false);
  const [addedSuccess, setAddedSuccess] = useState(false);

  // Text to SQL response
  const [sqlResponse, setSqlResponse] = useState(null);
  const [copiedSql, setCopiedSql] = useState(false);
  
  // Response format preference
  const [responseFormat, setResponseFormat] = useState("formatted"); // formatted, compact, raw

  // Explain response
  const [explainResponse, setExplainResponse] = useState(null);

  // Load AI config on mount
  useEffect(() => {
    loadConfig();
  }, []);

  // Update current data source when prop changes
  useEffect(() => {
    if (selectedDataSourceId) {
      setCurrentDataSourceId(selectedDataSourceId);
    }
  }, [selectedDataSourceId]);

  // Auto-scroll to bottom of messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Focus input when panel opens
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  // Keyboard shortcuts
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  async function loadConfig() {
    setConfigLoading(true);
    try {
      const resp = await fetch(`${API_BASE}/api/ai/config`, {
        credentials: "include",
      });
      if (resp.ok) {
        const data = await resp.json();
        setConfig(data);
      } else {
        setConfig({ configured: false });
      }
    } catch (err) {
      setConfig({ configured: false });
    } finally {
      setConfigLoading(false);
    }
  }

  async function sendChat() {
    if (!inputValue.trim() || isLoading) return;

    const userMessage = { role: "user", content: inputValue.trim() };
    setMessages((prev) => [...prev, userMessage]);
    setInputValue("");
    setIsLoading(true);
    setError(null);

    try {
      const resp = await fetch(`${API_BASE}/api/ai/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          conversation_id: conversationId,
          dashboard_id: dashboardId,  // Dashboard context for AI
          data_source_id: currentDataSourceId,
          widget_id: selectedWidgetId,
          messages: [...messages, userMessage],
        }),
      });

      const data = await resp.json();

      if (!resp.ok || !data.message) {
        throw new Error(data.error || "Failed to get response");
      }

      setConversationId(data.conversation_id);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.message.content,
          maybe_chart: data.maybe_chart,
        },
      ]);
    } catch (err) {
      setError(err.message);
      setMessages((prev) => [
        ...prev,
        { role: "system", content: `Error: ${err.message}` },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  async function buildChart() {
    if (!inputValue.trim() || isLoading || !currentDataSourceId) return;

    setIsLoading(true);
    setError(null);
    setChartResponse(null);

    try {
      const resp = await fetch(`${API_BASE}/api/ai/build-chart`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          data_source_id: currentDataSourceId,
          question: inputValue.trim(),
          retry_limit: 2,
        }),
      });

      const data = await resp.json();

      if (!data.success) {
        throw new Error(data.error || "Failed to build chart");
      }

      setChartResponse(data);
      setInputValue("");
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }

  async function textToSql() {
    if (!inputValue.trim() || isLoading || !currentDataSourceId) return;

    setIsLoading(true);
    setError(null);
    setSqlResponse(null);

    try {
      const resp = await fetch(`${API_BASE}/api/ai/text-to-sql`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          data_source_id: currentDataSourceId,
          question: inputValue.trim(),
        }),
      });

      const data = await resp.json();

      if (!data.success) {
        throw new Error(data.error || "Failed to generate SQL");
      }

      setSqlResponse(data);
      setInputValue("");
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }

  async function explainChart() {
    if (!selectedWidgetId) {
      setError("Please select a widget to explain");
      return;
    }

    setIsLoading(true);
    setError(null);
    setExplainResponse(null);

    try {
      const resp = await fetch(`${API_BASE}/api/ai/explain-chart`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          widget_id: selectedWidgetId,
          question: inputValue.trim() || undefined,
        }),
      });

      const data = await resp.json();

      if (!data.explanation) {
        throw new Error(data.error || "Failed to explain chart");
      }

      setExplainResponse(data);
      setInputValue("");
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    switch (mode) {
      case "chat":
        sendChat();
        break;
      case "build-chart":
        buildChart();
        break;
      case "text-to-sql":
        textToSql();
        break;
      case "explain":
        explainChart();
        break;
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  }

  function copyToClipboard(text) {
    navigator.clipboard.writeText(text);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2000);
  }

  function clearConversation() {
    setMessages([]);
    setConversationId(null);
    setChartResponse(null);
    setSelectedChartType(null);
    setSqlResponse(null);
    setExplainResponse(null);
    setError(null);
    setAddedSuccess(false);
  }

  // Add chart directly to dashboard
  async function addChartToDashboard() {
    if (!chartResponse || !dashboardId) {
      setError("No dashboard context available. Open a dashboard first.");
      return;
    }

    setAddingToDashboard(true);
    setError(null);

    try {
      const chartType = selectedChartType || chartResponse.chart_type || "bar";
      
      const resp = await fetch(`${API_BASE}/api/dashboards/${dashboardId}/widgets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: chartResponse.visual_json?.title || "AI Generated Chart",
          chart_type: chartType,
          sql_query: chartResponse.sql,
          data_source_id: currentDataSourceId,
          visual_config: {
            ...chartResponse.visual_json,
            chartType: chartType,
          },
          config_json: {
            mode: "sql",
            raw_sql: chartResponse.sql,
          },
          width: 4,
          height: 3,
        }),
      });

      if (!resp.ok) {
        const errData = await resp.json();
        throw new Error(errData.error || "Failed to add widget");
      }

      setAddedSuccess(true);
      setTimeout(() => setAddedSuccess(false), 3000);
      
      // Optionally refresh the dashboard
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("dashboard-refresh"));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setAddingToDashboard(false);
    }
  }

  // Build chart option for preview
  function getPreviewChartOption() {
    if (!chartResponse?.data_sample) return null;
    
    const chartType = selectedChartType || chartResponse.chart_type || "bar";
    const data = chartResponse.data_sample;
    
    // Convert data_sample to the format buildChartOption expects
    const result = {
      columns: data.columns?.map(c => c.name) || [],
      rows: data.rows?.map(row => 
        data.columns?.map(c => row[c.name]) || []
      ) || [],
    };
    
    return buildChartOption(result, chartType);
  }

  function openChartInBuilder(chartData) {
    if (onOpenInVisualBuilder) {
      onOpenInVisualBuilder(chartData);
    } else {
      // Navigate to visual builder with chart data in URL
      const params = new URLSearchParams({
        aiChart: JSON.stringify(chartData),
      });
      router.push(`/?${params.toString()}`);
    }
    onClose();
  }

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: "rgba(0,0,0,0.3)",
          zIndex: 999,
        }}
        onClick={onClose}
      />

      {/* Panel */}
      <div
        style={{
          position: "fixed",
          top: 0,
          right: 0,
          bottom: 0,
          width: "450px",
          maxWidth: "100vw",
          background: "var(--bg-secondary)",
          borderLeft: "1px solid var(--border-subtle)",
          display: "flex",
          flexDirection: "column",
          zIndex: 1000,
          animation: "slideInRight 0.2s ease",
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: "16px 20px",
            borderBottom: "1px solid var(--border-subtle)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            background: "var(--bg-tertiary)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div
              style={{
                width: "32px",
                height: "32px",
                borderRadius: "8px",
                background: "linear-gradient(135deg, var(--accent-purple), var(--accent-blue))",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "white",
              }}
            >
              {AIIcons.sparkle}
            </div>
            <span style={{ fontWeight: "600", fontSize: "15px" }}>AI Assistant</span>
          </div>
          <button
            onClick={onClose}
            style={{
              background: "none",
              border: "none",
              color: "var(--text-secondary)",
              cursor: "pointer",
              padding: "4px",
              display: "flex",
            }}
          >
            {AIIcons.close}
          </button>
        </div>

        {/* Mode Tabs */}
        <div
          style={{
            display: "flex",
            gap: "4px",
            padding: "12px 16px",
            borderBottom: "1px solid var(--border-subtle)",
            background: "var(--bg-secondary)",
          }}
        >
          {[
            { id: "chat", label: "Chat", icon: AIIcons.message },
            { id: "build-chart", label: "Build Chart", icon: AIIcons.chart },
            { id: "text-to-sql", label: "Text → SQL", icon: AIIcons.database },
            ...(selectedWidgetId ? [{ id: "explain", label: "Explain", icon: AIIcons.lightbulb }] : []),
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setMode(tab.id)}
              style={{
                flex: 1,
                padding: "8px 12px",
                borderRadius: "6px",
                border: "none",
                background: mode === tab.id ? "var(--bg-elevated)" : "transparent",
                color: mode === tab.id ? "var(--text-primary)" : "var(--text-secondary)",
                cursor: "pointer",
                fontSize: "12px",
                fontWeight: "500",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px",
                transition: "all 0.15s ease",
              }}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Config Loading / Not Configured */}
        {configLoading ? (
          <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-tertiary)" }}>
            Loading AI configuration...
          </div>
        ) : !config?.configured ? (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "40px", textAlign: "center" }}>
            <div
              style={{
                width: "64px",
                height: "64px",
                borderRadius: "16px",
                background: "rgba(245, 158, 11, 0.1)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: "16px",
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-amber)" strokeWidth="2" width="32" height="32">
                <path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h3 style={{ fontSize: "16px", fontWeight: "600", marginBottom: "8px" }}>AI Not Configured</h3>
            <p style={{ color: "var(--text-secondary)", fontSize: "13px", marginBottom: "16px" }}>
              AI features require configuration. Ask your admin to set up the AI provider in Settings.
            </p>
            <button
              className="btn btn-secondary"
              onClick={() => {
                router.push("/admin/ai-settings");
                onClose();
              }}
            >
              Go to AI Settings
            </button>
          </div>
        ) : (
          <>
            {/* Data Source Selector (for all modes that need context) */}
            {(mode === "chat" || mode === "build-chart" || mode === "text-to-sql") && (
              <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--border-subtle)" }}>
                <label style={{ fontSize: "11px", fontWeight: "600", color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: "0.5px", display: "block", marginBottom: "6px" }}>
                  Data Source {mode === "chat" && currentDataSourceId && "(Auto-detected)"}
                </label>
                <select
                  className="form-select"
                  value={currentDataSourceId || ""}
                  onChange={(e) => setCurrentDataSourceId(Number(e.target.value))}
                  style={{ fontSize: "13px" }}
                >
                  <option value="">Select a data source...</option>
                  {dataSources.map((ds) => (
                    <option key={ds.id} value={ds.id}>{ds.name}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Body */}
            <div style={{ flex: 1, overflow: "auto", padding: "16px" }}>
              {/* Chat Mode */}
              {mode === "chat" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {/* Format Toggle - shown when messages exist */}
                  {messages.length > 0 && (
                    <div style={{ 
                      display: "flex", 
                      justifyContent: "space-between", 
                      alignItems: "center",
                      padding: "8px 12px",
                      background: "var(--bg-secondary)",
                      borderRadius: "8px",
                      marginBottom: "4px",
                    }}>
                      <span style={{ fontSize: "10px", fontWeight: "600", color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                        Format
                      </span>
                      <div style={{ display: "flex", gap: "4px" }}>
                        {FORMAT_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            onClick={() => setResponseFormat(opt.id)}
                            title={opt.label}
                            style={{
                              padding: "4px 8px",
                              borderRadius: "4px",
                              border: "none",
                              background: responseFormat === opt.id ? "var(--accent-blue)" : "transparent",
                              color: responseFormat === opt.id ? "white" : "var(--text-tertiary)",
                              cursor: "pointer",
                              fontSize: "10px",
                              fontWeight: "500",
                              transition: "all 0.15s ease",
                            }}
                          >
                            {opt.icon}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  {messages.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "40px 20px", color: "var(--text-tertiary)" }}>
                      <div style={{ fontSize: "32px", marginBottom: "12px" }}>💬</div>
                      <p style={{ fontSize: "14px", marginBottom: "8px" }}>Start a conversation</p>
                      <p style={{ fontSize: "12px" }}>Ask questions about your data, request insights, or get help with analysis.</p>
                      
                      {/* Format Options */}
                      <div style={{ marginTop: "20px" }}>
                        <span style={{ fontSize: "10px", fontWeight: "600", color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                          Response Format
                        </span>
                        <div style={{ display: "flex", gap: "6px", justifyContent: "center", marginTop: "8px" }}>
                          {FORMAT_OPTIONS.map((opt) => (
                            <button
                              key={opt.id}
                              onClick={() => setResponseFormat(opt.id)}
                              style={{
                                padding: "6px 12px",
                                borderRadius: "6px",
                                border: "1px solid",
                                borderColor: responseFormat === opt.id ? "var(--accent-blue)" : "var(--border-default)",
                                background: responseFormat === opt.id ? "rgba(59, 130, 246, 0.15)" : "var(--bg-tertiary)",
                                color: responseFormat === opt.id ? "var(--accent-blue)" : "var(--text-secondary)",
                                cursor: "pointer",
                                fontSize: "11px",
                                fontWeight: "500",
                                display: "flex",
                                alignItems: "center",
                                gap: "4px",
                              }}
                            >
                              <span style={{ fontSize: "10px" }}>{opt.icon}</span>
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    messages.map((msg, idx) => (
                      <div
                        key={idx}
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          alignItems: msg.role === "user" ? "flex-end" : "flex-start",
                        }}
                      >
                        <div
                          style={{
                            maxWidth: msg.role === "user" ? "85%" : "100%",
                            padding: msg.role === "user" ? "10px 14px" : (responseFormat === "compact" ? "10px 14px" : "14px 18px"),
                            borderRadius: msg.role === "user" ? "14px 14px 4px 14px" : "14px 14px 14px 4px",
                            background:
                              msg.role === "user"
                                ? "var(--accent-blue)"
                                : msg.role === "system"
                                ? "rgba(245, 158, 11, 0.1)"
                                : "var(--bg-tertiary)",
                            color: msg.role === "user" ? "white" : msg.role === "system" ? "var(--accent-amber)" : "var(--text-primary)",
                            fontSize: responseFormat === "compact" ? "12px" : "13px",
                            lineHeight: "1.5",
                          }}
                        >
                          {/* Render based on format preference */}
                          {msg.role === "user" ? (
                            msg.content
                          ) : responseFormat === "raw" ? (
                            <pre style={{ 
                              margin: 0, 
                              whiteSpace: "pre-wrap", 
                              wordBreak: "break-word",
                              fontFamily: "var(--font-mono)",
                              fontSize: "11px",
                            }}>
                              {msg.content}
                            </pre>
                          ) : (
                            <div className="ai-formatted-response">
                              {renderMarkdown(msg.content, responseFormat === "compact")}
                            </div>
                          )}
                        </div>

                        {/* Maybe Chart */}
                        {msg.maybe_chart && (
                          <div
                            style={{
                              marginTop: "8px",
                              padding: "12px",
                              background: "var(--bg-tertiary)",
                              borderRadius: "8px",
                              border: "1px solid var(--border-default)",
                              maxWidth: "85%",
                            }}
                          >
                            <div style={{ fontSize: "12px", fontWeight: "600", marginBottom: "8px", display: "flex", alignItems: "center", gap: "6px" }}>
                              {AIIcons.chart}
                              {msg.maybe_chart.visual_json?.title || "Chart Suggestion"}
                            </div>
                            {msg.maybe_chart.data_sample?.rows && (
                              <div style={{ fontSize: "11px", color: "var(--text-tertiary)", marginBottom: "8px" }}>
                                {msg.maybe_chart.data_sample.rows.length} rows
                              </div>
                            )}
                            <button
                              className="btn btn-primary btn-sm"
                              style={{ width: "100%" }}
                              onClick={() => openChartInBuilder(msg.maybe_chart)}
                            >
                              Open in Visual Builder
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                  <div ref={messagesEndRef} />
                </div>
              )}

              {/* Build Chart Mode */}
              {mode === "build-chart" && (
                <div>
                  {!chartResponse ? (
                    <div style={{ textAlign: "center", padding: "40px 20px", color: "var(--text-tertiary)" }}>
                      <div style={{ fontSize: "32px", marginBottom: "12px" }}>📊</div>
                      <p style={{ fontSize: "14px", marginBottom: "8px" }}>Build a chart with AI</p>
                      <p style={{ fontSize: "12px" }}>Describe what you want to visualize in natural language.</p>
                      <div style={{ marginTop: "16px", textAlign: "left", background: "var(--bg-tertiary)", padding: "12px", borderRadius: "8px" }}>
                        <p style={{ fontSize: "11px", fontWeight: "600", marginBottom: "8px" }}>Examples:</p>
                        <ul style={{ fontSize: "12px", margin: 0, paddingLeft: "16px", lineHeight: "1.8" }}>
                          <li>"Show me total sales by region as a bar chart"</li>
                          <li>"Monthly revenue trend for 2024"</li>
                          <li>"Top 10 customers by order count"</li>
                        </ul>
                      </div>
                    </div>
                  ) : (
                    <div>
                      {/* Chart Title */}
                      <div style={{ marginBottom: "12px" }}>
                        <div style={{ fontSize: "15px", fontWeight: "600", color: "var(--text-primary)" }}>
                          {chartResponse.visual_json?.title || "Generated Chart"}
                        </div>
                        {chartResponse.visual_json?.description && (
                          <div style={{ fontSize: "12px", color: "var(--text-secondary)", marginTop: "4px" }}>
                            {chartResponse.visual_json.description}
                          </div>
                        )}
                      </div>

                      {/* Chart Type Switcher */}
                      <div style={{ marginBottom: "12px" }}>
                        <span style={{ fontSize: "10px", fontWeight: "600", color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: "0.5px", display: "block", marginBottom: "8px" }}>
                          Chart Type
                        </span>
                        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                          {CHART_TYPES.map((ct) => (
                            <button
                              key={ct.id}
                              onClick={() => setSelectedChartType(ct.id)}
                              style={{
                                padding: "6px 12px",
                                borderRadius: "6px",
                                border: "1px solid",
                                borderColor: (selectedChartType || chartResponse.chart_type) === ct.id 
                                  ? "var(--accent-blue)" 
                                  : "var(--border-default)",
                                background: (selectedChartType || chartResponse.chart_type) === ct.id 
                                  ? "rgba(59, 130, 246, 0.15)" 
                                  : "var(--bg-tertiary)",
                                color: (selectedChartType || chartResponse.chart_type) === ct.id 
                                  ? "var(--accent-blue)" 
                                  : "var(--text-secondary)",
                                cursor: "pointer",
                                fontSize: "12px",
                                fontWeight: "500",
                                display: "flex",
                                alignItems: "center",
                                gap: "4px",
                                transition: "all 0.15s ease",
                              }}
                            >
                              <span>{ct.icon}</span>
                              {ct.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Live Chart Preview */}
                      {chartResponse.data_sample?.rows && getPreviewChartOption() && (
                        <div style={{ marginBottom: "16px" }}>
                          <span style={{ fontSize: "10px", fontWeight: "600", color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: "0.5px", display: "block", marginBottom: "8px" }}>
                            Chart Preview
                          </span>
                          <div style={{ 
                            background: "var(--bg-tertiary)", 
                            borderRadius: "10px", 
                            padding: "12px",
                            border: "1px solid var(--border-default)",
                          }}>
                            <ReactECharts
                              option={{
                                ...getPreviewChartOption(),
                                backgroundColor: "transparent",
                              }}
                              style={{ height: "220px", width: "100%" }}
                              opts={{ renderer: "canvas" }}
                            />
                          </div>
                        </div>
                      )}

                      {/* SQL (Collapsible) */}
                      <details style={{ marginBottom: "12px" }}>
                        <summary style={{ 
                          fontSize: "11px", 
                          fontWeight: "600", 
                          color: "var(--text-tertiary)", 
                          textTransform: "uppercase",
                          cursor: "pointer",
                          padding: "8px 0",
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                        }}>
                          Generated SQL
                          <button
                            style={{ background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px", fontSize: "10px", marginLeft: "auto" }}
                            onClick={(e) => { e.stopPropagation(); copyToClipboard(chartResponse.sql); }}
                          >
                            {copiedSql ? AIIcons.check : AIIcons.copy}
                            {copiedSql ? "Copied" : "Copy"}
                          </button>
                        </summary>
                        <pre
                          style={{
                            background: "var(--bg-primary)",
                            padding: "10px",
                            borderRadius: "6px",
                            fontSize: "10px",
                            fontFamily: "var(--font-mono)",
                            overflow: "auto",
                            margin: "8px 0 0 0",
                            whiteSpace: "pre-wrap",
                            wordBreak: "break-word",
                            maxHeight: "120px",
                          }}
                        >
                          {chartResponse.sql}
                        </pre>
                      </details>

                      {/* Data Preview (Collapsible) */}
                      {chartResponse.data_sample?.rows && (
                        <details style={{ marginBottom: "16px" }}>
                          <summary style={{ 
                            fontSize: "11px", 
                            fontWeight: "600", 
                            color: "var(--text-tertiary)", 
                            textTransform: "uppercase",
                            cursor: "pointer",
                            padding: "8px 0",
                          }}>
                            Data Preview ({chartResponse.data_sample.rows.length} rows)
                          </summary>
                          <div style={{ overflow: "auto", maxHeight: "150px", borderRadius: "6px", border: "1px solid var(--border-default)", marginTop: "8px" }}>
                            <table className="data-table" style={{ fontSize: "10px" }}>
                              <thead>
                                <tr>
                                  {chartResponse.data_sample.columns.map((col) => (
                                    <th key={col.name}>{col.name}</th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {chartResponse.data_sample.rows.slice(0, 10).map((row, idx) => (
                                  <tr key={idx}>
                                    {chartResponse.data_sample.columns.map((col) => (
                                      <td key={col.name}>{row[col.name]}</td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </details>
                      )}

                      {/* Success Message */}
                      {addedSuccess && (
                        <div style={{ 
                          marginBottom: "12px", 
                          padding: "12px", 
                          background: "rgba(34, 197, 94, 0.15)", 
                          borderRadius: "8px", 
                          border: "1px solid rgba(34, 197, 94, 0.3)",
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                        }}>
                          <span style={{ fontSize: "16px" }}>✓</span>
                          <span style={{ fontSize: "13px", color: "var(--accent-green)", fontWeight: "500" }}>
                            Chart added to dashboard!
                          </span>
                        </div>
                      )}

                      {/* Actions */}
                      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                        {/* Primary Action: Add to Dashboard */}
                        {dashboardId && (
                          <button
                            className="btn btn-primary"
                            style={{ 
                              width: "100%",
                              padding: "12px",
                              fontSize: "14px",
                              fontWeight: "600",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: "8px",
                            }}
                            onClick={addChartToDashboard}
                            disabled={addingToDashboard}
                          >
                            {addingToDashboard ? (
                              <>Adding...</>
                            ) : (
                              <>
                                <span style={{ fontSize: "16px" }}>+</span>
                                Add to Dashboard
                              </>
                            )}
                          </button>
                        )}
                        
                        {/* Secondary Actions */}
                        <div style={{ display: "flex", gap: "8px" }}>
                          <button
                            className="btn btn-secondary"
                            style={{ flex: 1 }}
                            onClick={() => openChartInBuilder(chartResponse)}
                          >
                            Open in Builder
                          </button>
                          <button
                            className="btn btn-secondary"
                            onClick={() => {
                              setChartResponse(null);
                              setSelectedChartType(null);
                              setAddedSuccess(false);
                            }}
                          >
                            New Chart
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Text to SQL Mode */}
              {mode === "text-to-sql" && (
                <div>
                  {!sqlResponse ? (
                    <div style={{ textAlign: "center", padding: "40px 20px", color: "var(--text-tertiary)" }}>
                      <div style={{ fontSize: "32px", marginBottom: "12px" }}>🔍</div>
                      <p style={{ fontSize: "14px", marginBottom: "8px" }}>Convert text to SQL</p>
                      <p style={{ fontSize: "12px" }}>Ask a question in plain English and get the SQL query.</p>
                      <div style={{ marginTop: "16px", textAlign: "left", background: "var(--bg-tertiary)", padding: "12px", borderRadius: "8px" }}>
                        <p style={{ fontSize: "11px", fontWeight: "600", marginBottom: "8px" }}>Examples:</p>
                        <ul style={{ fontSize: "12px", margin: 0, paddingLeft: "16px", lineHeight: "1.8" }}>
                          <li>"Average order value by customer segment"</li>
                          <li>"Count of active users last 30 days"</li>
                          <li>"Revenue by product category"</li>
                        </ul>
                      </div>
                    </div>
                  ) : (
                    <div>
                      {/* SQL */}
                      <div style={{ marginBottom: "16px" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                          <span style={{ fontSize: "11px", fontWeight: "600", color: "var(--text-tertiary)", textTransform: "uppercase" }}>Generated SQL</span>
                          <button
                            style={{ background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px", fontSize: "11px" }}
                            onClick={() => copyToClipboard(sqlResponse.sql)}
                          >
                            {copiedSql ? AIIcons.check : AIIcons.copy}
                            {copiedSql ? "Copied" : "Copy"}
                          </button>
                        </div>
                        <pre
                          style={{
                            background: "var(--bg-primary)",
                            padding: "12px",
                            borderRadius: "6px",
                            fontSize: "11px",
                            fontFamily: "var(--font-mono)",
                            overflow: "auto",
                            margin: 0,
                            whiteSpace: "pre-wrap",
                            wordBreak: "break-word",
                          }}
                        >
                          {sqlResponse.sql}
                        </pre>
                      </div>

                      {/* Data Sample */}
                      {sqlResponse.rows_sample && (
                        <div style={{ marginBottom: "16px" }}>
                          <span style={{ fontSize: "11px", fontWeight: "600", color: "var(--text-tertiary)", textTransform: "uppercase", display: "block", marginBottom: "6px" }}>
                            Results Preview
                          </span>
                          <div style={{ overflow: "auto", maxHeight: "250px", borderRadius: "6px", border: "1px solid var(--border-default)" }}>
                            <table className="data-table" style={{ fontSize: "11px" }}>
                              <thead>
                                <tr>
                                  {sqlResponse.columns.map((col) => (
                                    <th key={col.name}>{col.name}</th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {sqlResponse.rows_sample.map((row, idx) => (
                                  <tr key={idx}>
                                    {sqlResponse.columns.map((col) => (
                                      <td key={col.name}>{row[col.name]}</td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {/* Actions */}
                      <div style={{ display: "flex", gap: "8px" }}>
                        <button
                          className="btn btn-secondary"
                          style={{ flex: 1 }}
                          onClick={() => {
                            copyToClipboard(sqlResponse.sql);
                            // Optionally navigate to SQL editor
                          }}
                        >
                          Copy SQL
                        </button>
                        <button
                          className="btn btn-secondary"
                          onClick={() => setSqlResponse(null)}
                        >
                          New Query
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Explain Mode */}
              {mode === "explain" && (
                <div>
                  {!selectedWidgetId ? (
                    <div style={{ textAlign: "center", padding: "40px 20px", color: "var(--text-tertiary)" }}>
                      <div style={{ fontSize: "32px", marginBottom: "12px" }}>💡</div>
                      <p style={{ fontSize: "14px", marginBottom: "8px" }}>No widget selected</p>
                      <p style={{ fontSize: "12px" }}>Click on a widget in the dashboard to explain it.</p>
                    </div>
                  ) : !explainResponse ? (
                    <div style={{ textAlign: "center", padding: "40px 20px", color: "var(--text-tertiary)" }}>
                      <div style={{ fontSize: "32px", marginBottom: "12px" }}>💡</div>
                      <p style={{ fontSize: "14px", marginBottom: "8px" }}>Explain this chart</p>
                      <p style={{ fontSize: "12px", marginBottom: "16px" }}>
                        Get AI-powered insights about the selected widget. Optionally ask a specific question.
                      </p>
                      <button className="btn btn-primary" onClick={explainChart} disabled={isLoading}>
                        {isLoading ? "Analyzing..." : "Generate Explanation"}
                      </button>
                    </div>
                  ) : (
                    <div>
                      {/* Explanation */}
                      <div style={{ marginBottom: "16px", padding: "14px", background: "var(--bg-tertiary)", borderRadius: "8px" }}>
                        <p style={{ fontSize: "13px", margin: 0, lineHeight: "1.6" }}>{explainResponse.explanation}</p>
                      </div>

                      {/* Key Insights */}
                      {explainResponse.key_insights && explainResponse.key_insights.length > 0 && (
                        <div style={{ marginBottom: "16px" }}>
                          <span style={{ fontSize: "11px", fontWeight: "600", color: "var(--text-tertiary)", textTransform: "uppercase", display: "block", marginBottom: "8px" }}>
                            Key Insights
                          </span>
                          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                            {explainResponse.key_insights.map((insight, idx) => (
                              <div
                                key={idx}
                                style={{
                                  padding: "10px 12px",
                                  background: "rgba(16, 185, 129, 0.1)",
                                  borderRadius: "6px",
                                  borderLeft: "3px solid var(--accent-green)",
                                  fontSize: "12px",
                                }}
                              >
                                {insight}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Follow-up Questions */}
                      {explainResponse.suggested_followups && explainResponse.suggested_followups.length > 0 && (
                        <div style={{ marginBottom: "16px" }}>
                          <span style={{ fontSize: "11px", fontWeight: "600", color: "var(--text-tertiary)", textTransform: "uppercase", display: "block", marginBottom: "8px" }}>
                            Follow-up Questions
                          </span>
                          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                            {explainResponse.suggested_followups.map((q, idx) => (
                              <button
                                key={idx}
                                style={{
                                  padding: "10px 12px",
                                  background: "var(--bg-tertiary)",
                                  border: "1px solid var(--border-default)",
                                  borderRadius: "6px",
                                  fontSize: "12px",
                                  textAlign: "left",
                                  cursor: "pointer",
                                  color: "var(--text-primary)",
                                }}
                                onClick={() => {
                                  setInputValue(q);
                                  setMode("chat");
                                }}
                              >
                                {q}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Suggested Next Visual */}
                      {explainResponse.suggested_next_visual && (
                        <div style={{ marginBottom: "16px", padding: "14px", background: "rgba(139, 92, 246, 0.1)", borderRadius: "8px", border: "1px solid rgba(139, 92, 246, 0.2)" }}>
                          <div style={{ fontSize: "11px", fontWeight: "600", color: "var(--accent-purple)", textTransform: "uppercase", marginBottom: "8px" }}>
                            Suggested Visualization
                          </div>
                          <div style={{ fontSize: "13px", fontWeight: "500", marginBottom: "4px" }}>
                            {explainResponse.suggested_next_visual.chart_type} chart
                          </div>
                          <p style={{ fontSize: "12px", color: "var(--text-secondary)", margin: "0 0 12px 0" }}>
                            {explainResponse.suggested_next_visual.reason}
                          </p>
                          <button
                            className="btn btn-sm"
                            style={{ background: "var(--accent-purple)", color: "white", border: "none" }}
                            onClick={() => {
                              setMode("build-chart");
                              setInputValue(`Create a ${explainResponse.suggested_next_visual.chart_type} chart: ${explainResponse.suggested_next_visual.title || ""}`);
                            }}
                          >
                            Create this chart
                          </button>
                        </div>
                      )}

                      {/* Actions */}
                      <button
                        className="btn btn-secondary"
                        style={{ width: "100%" }}
                        onClick={() => setExplainResponse(null)}
                      >
                        Explain Again
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Error Display */}
              {error && (
                <div
                  style={{
                    marginTop: "12px",
                    padding: "12px",
                    background: "rgba(239, 68, 68, 0.1)",
                    borderRadius: "8px",
                    border: "1px solid rgba(239, 68, 68, 0.2)",
                  }}
                >
                  <div style={{ fontSize: "12px", color: "var(--accent-red)", fontWeight: "500" }}>Error</div>
                  <div style={{ fontSize: "12px", color: "var(--text-secondary)", marginTop: "4px" }}>{error}</div>
                </div>
              )}
            </div>

            {/* Footer / Input */}
            <div
              style={{
                padding: "12px 16px",
                borderTop: "1px solid var(--border-subtle)",
                background: "var(--bg-tertiary)",
              }}
            >
              {/* Loading indicator */}
              {isLoading && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    marginBottom: "12px",
                    padding: "8px 12px",
                    background: "var(--bg-secondary)",
                    borderRadius: "6px",
                    fontSize: "12px",
                    color: "var(--text-secondary)",
                  }}
                >
                  <div
                    style={{
                      width: "8px",
                      height: "8px",
                      borderRadius: "50%",
                      background: "var(--accent-blue)",
                      animation: "pulse 1s ease-in-out infinite",
                    }}
                  />
                  AI is thinking...
                </div>
              )}

              <form onSubmit={handleSubmit} style={{ display: "flex", gap: "8px" }}>
                <textarea
                  ref={inputRef}
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={
                    mode === "chat" ? "Ask about your data..." :
                    mode === "build-chart" ? "Describe the chart you want..." :
                    mode === "text-to-sql" ? "Describe what data you need..." :
                    "Ask a question about this chart..."
                  }
                  rows={2}
                  style={{
                    flex: 1,
                    padding: "10px 12px",
                    borderRadius: "8px",
                    border: "1px solid var(--border-default)",
                    background: "var(--bg-secondary)",
                    color: "var(--text-primary)",
                    fontSize: "13px",
                    resize: "none",
                    fontFamily: "inherit",
                  }}
                  disabled={isLoading}
                />
                <button
                  type="submit"
                  disabled={isLoading || !inputValue.trim()}
                  style={{
                    width: "40px",
                    height: "40px",
                    borderRadius: "8px",
                    border: "none",
                    background: inputValue.trim() ? "var(--accent-blue)" : "var(--bg-tertiary)",
                    color: inputValue.trim() ? "white" : "var(--text-tertiary)",
                    cursor: inputValue.trim() && !isLoading ? "pointer" : "not-allowed",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                    alignSelf: "flex-end",
                  }}
                >
                  {AIIcons.send}
                </button>
              </form>

              {/* Clear conversation button */}
              {(messages.length > 0 || chartResponse || sqlResponse || explainResponse) && (
                <button
                  onClick={clearConversation}
                  style={{
                    marginTop: "8px",
                    width: "100%",
                    padding: "6px",
                    background: "none",
                    border: "none",
                    color: "var(--text-tertiary)",
                    fontSize: "11px",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "4px",
                  }}
                >
                  {AIIcons.refresh}
                  Clear conversation
                </button>
              )}
            </div>
          </>
        )}
      </div>

      <style jsx>{`
        @keyframes slideInRight {
          from {
            transform: translateX(100%);
          }
          to {
            transform: translateX(0);
          }
        }
        @keyframes pulse {
          0%, 100% {
            opacity: 1;
          }
          50% {
            opacity: 0.5;
          }
        }
      `}</style>
    </>
  );
}

// Floating AI Button Component
export function AIFloatingButton({ onClick, isOpen }) {
  return (
    <button
      onClick={onClick}
      style={{
        position: "fixed",
        bottom: "24px",
        right: "24px",
        width: "56px",
        height: "56px",
        borderRadius: "50%",
        border: "none",
        background: isOpen
          ? "var(--bg-elevated)"
          : "linear-gradient(135deg, var(--accent-purple), var(--accent-blue))",
        color: "white",
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        boxShadow: "0 4px 20px rgba(139, 92, 246, 0.4)",
        zIndex: 998,
        transition: "all 0.2s ease",
      }}
      title="AI Assistant"
    >
      {isOpen ? (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="24" height="24">
          <path d="M18 6L6 18M6 6l12 12" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="24" height="24">
          <path d="M12 3l1.912 5.813a2 2 0 001.275 1.275L21 12l-5.813 1.912a2 2 0 00-1.275 1.275L12 21l-1.912-5.813a2 2 0 00-1.275-1.275L3 12l5.813-1.912a2 2 0 001.275-1.275L12 3z" />
        </svg>
      )}
    </button>
  );
}

