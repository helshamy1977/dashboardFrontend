"use client";

import { useEffect, useState } from "react";
import Layout, { Icons } from "../../components/Layout";

export default function SettingsPage() {
  const [settings, setSettings] = useState({
    defaultDataSourceId: "",
    queryResultLimit: 100,
    queryTimeout: 30,
    theme: "dark",
    chartColorPalette: "default",
    autoRefreshInterval: 0,
    showTableWithCharts: true,
    defaultChartType: "bar",
  });
  const [dataSources, setDataSources] = useState([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    loadSettings();
    loadDataSources();
  }, []);

  function loadSettings() {
    // Load settings from localStorage
    const savedSettings = localStorage.getItem("dashboard-settings");
    if (savedSettings) {
      try {
        const parsed = JSON.parse(savedSettings);
        setSettings((prev) => ({ ...prev, ...parsed }));
      } catch (e) {
        console.error("Error parsing settings:", e);
      }
    }
  }

  async function loadDataSources() {
    try {
      const res = await fetch("http://127.0.0.1:8000/api/projects/1/data-sources");
      if (res.ok) {
        const data = await res.json();
        setDataSources(data);
      }
    } catch (err) {
      console.error("Error loading data sources:", err);
    }
  }

  function updateSetting(key, value) {
    setSettings((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  }

  function saveSettings() {
    setSaving(true);
    try {
      localStorage.setItem("dashboard-settings", JSON.stringify(settings));
      
      // Apply theme immediately
      document.documentElement.setAttribute("data-theme", settings.theme);
      localStorage.setItem("theme", settings.theme);
      
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e) {
      console.error("Error saving settings:", e);
    } finally {
      setSaving(false);
    }
  }

  function resetSettings() {
    const defaultSettings = {
      defaultDataSourceId: "",
      queryResultLimit: 100,
      queryTimeout: 30,
      theme: "dark",
      chartColorPalette: "default",
      autoRefreshInterval: 0,
      showTableWithCharts: true,
      defaultChartType: "bar",
    };
    setSettings(defaultSettings);
    localStorage.removeItem("dashboard-settings");
    document.documentElement.setAttribute("data-theme", "dark");
    localStorage.setItem("theme", "dark");
    setSaved(false);
  }

  const colorPalettes = [
    { value: "default", label: "Default", colors: ["#3b82f6", "#22c55e", "#f97316", "#a855f7"] },
    { value: "pastel", label: "Pastel", colors: ["#93c5fd", "#86efac", "#fdba74", "#c4b5fd"] },
    { value: "vibrant", label: "Vibrant", colors: ["#ef4444", "#f59e0b", "#10b981", "#6366f1"] },
    { value: "monochrome", label: "Monochrome", colors: ["#3b82f6", "#60a5fa", "#93c5fd", "#bfdbfe"] },
    { value: "earth", label: "Earth Tones", colors: ["#78350f", "#a16207", "#15803d", "#1e3a8a"] },
  ];

  const chartTypes = [
    { value: "bar", label: "Bar Chart" },
    { value: "line", label: "Line Chart" },
    { value: "pie", label: "Pie Chart" },
    { value: "area", label: "Area Chart" },
    { value: "table", label: "Table" },
  ];

  return (
    <Layout activeSection="settings">
      <div className="page-header">
        <h1 className="page-title">Settings</h1>
        <p className="page-subtitle">Configure your Dashboard Engine preferences</p>
      </div>

      <div className="grid-2">
        {/* General Settings */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">General</span>
          </div>
          <div className="card-body">
            <div className="form-group">
              <label className="form-label">Default Data Source</label>
              <select
                className="form-select"
                value={settings.defaultDataSourceId}
                onChange={(e) => updateSetting("defaultDataSourceId", e.target.value)}
              >
                <option value="">None (ask each time)</option>
                {dataSources.map((ds) => (
                  <option key={ds.id} value={ds.id}>{ds.name} ({ds.engine})</option>
                ))}
              </select>
              <p style={{ fontSize: "11px", color: "var(--text-tertiary)", marginTop: "4px" }}>
                Auto-select this data source when creating new queries
              </p>
            </div>

            <div className="form-group">
              <label className="form-label">Query Result Limit</label>
              <input
                type="number"
                className="form-input"
                value={settings.queryResultLimit}
                onChange={(e) => updateSetting("queryResultLimit", Number(e.target.value))}
                min={1}
                max={10000}
              />
              <p style={{ fontSize: "11px", color: "var(--text-tertiary)", marginTop: "4px" }}>
                Maximum rows to return in query results (1-10,000)
              </p>
            </div>

            <div className="form-group">
              <label className="form-label">Query Timeout (seconds)</label>
              <input
                type="number"
                className="form-input"
                value={settings.queryTimeout}
                onChange={(e) => updateSetting("queryTimeout", Number(e.target.value))}
                min={5}
                max={300}
              />
              <p style={{ fontSize: "11px", color: "var(--text-tertiary)", marginTop: "4px" }}>
                Cancel queries that take longer than this (5-300 seconds)
              </p>
            </div>

            <div className="form-group">
              <label className="form-label">Auto-Refresh Interval</label>
              <select
                className="form-select"
                value={settings.autoRefreshInterval}
                onChange={(e) => updateSetting("autoRefreshInterval", Number(e.target.value))}
              >
                <option value={0}>Disabled</option>
                <option value={30}>Every 30 seconds</option>
                <option value={60}>Every 1 minute</option>
                <option value={300}>Every 5 minutes</option>
                <option value={600}>Every 10 minutes</option>
                <option value={1800}>Every 30 minutes</option>
              </select>
              <p style={{ fontSize: "11px", color: "var(--text-tertiary)", marginTop: "4px" }}>
                Automatically refresh dashboard widgets at this interval
              </p>
            </div>
          </div>
        </div>

        {/* Appearance Settings */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Appearance</span>
          </div>
          <div className="card-body">
            <div className="form-group">
              <label className="form-label">Theme</label>
              <select
                className="form-select"
                value={settings.theme}
                onChange={(e) => updateSetting("theme", e.target.value)}
              >
                <option value="dark">Dark</option>
                <option value="light">Light</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Default Chart Type</label>
              <select
                className="form-select"
                value={settings.defaultChartType}
                onChange={(e) => updateSetting("defaultChartType", e.target.value)}
              >
                {chartTypes.map((ct) => (
                  <option key={ct.value} value={ct.value}>{ct.label}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Chart Color Palette</label>
              <select
                className="form-select"
                value={settings.chartColorPalette}
                onChange={(e) => updateSetting("chartColorPalette", e.target.value)}
              >
                {colorPalettes.map((cp) => (
                  <option key={cp.value} value={cp.value}>{cp.label}</option>
                ))}
              </select>
              
              {/* Color Preview */}
              <div style={{ display: "flex", gap: "6px", marginTop: "8px" }}>
                {colorPalettes.find((cp) => cp.value === settings.chartColorPalette)?.colors.map((color, i) => (
                  <div
                    key={i}
                    style={{
                      width: "32px",
                      height: "32px",
                      borderRadius: "var(--radius-sm)",
                      backgroundColor: color,
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="form-group">
              <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={settings.showTableWithCharts}
                  onChange={(e) => updateSetting("showTableWithCharts", e.target.checked)}
                />
                Show data table below charts
              </label>
              <p style={{ fontSize: "11px", color: "var(--text-tertiary)", marginTop: "4px", marginLeft: "24px" }}>
                Display the underlying data table with chart visualizations
              </p>
            </div>
          </div>
        </div>

        {/* Backend Info */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Backend Connection</span>
          </div>
          <div className="card-body">
            <div className="form-group">
              <label className="form-label">API Endpoint</label>
              <input
                type="text"
                className="form-input"
                value="http://127.0.0.1:8000"
                disabled
                style={{ opacity: 0.7 }}
              />
              <p style={{ fontSize: "11px", color: "var(--text-tertiary)", marginTop: "4px" }}>
                Backend API endpoint (configured at build time)
              </p>
            </div>

            <div style={{ padding: "12px", background: "var(--bg-tertiary)", borderRadius: "var(--radius-md)", fontSize: "12px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
                <span style={{ color: "var(--text-secondary)" }}>Data Sources</span>
                <span style={{ color: "var(--text-primary)", fontWeight: "500" }}>{dataSources.length}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "var(--text-secondary)" }}>Connected Engines</span>
                <span style={{ color: "var(--text-primary)", fontWeight: "500" }}>
                  {[...new Set(dataSources.map((ds) => ds.engine))].join(", ") || "None"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* About */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">About</span>
          </div>
          <div className="card-body">
            <div style={{ padding: "12px", background: "var(--bg-tertiary)", borderRadius: "var(--radius-md)", marginBottom: "16px" }}>
              <h3 style={{ fontSize: "16px", fontWeight: "600", marginBottom: "8px" }}>Dashboard Engine</h3>
              <p style={{ fontSize: "12px", color: "var(--text-secondary)", marginBottom: "12px" }}>
                Enterprise BI Dashboard for multi-source data analytics
              </p>
              <div style={{ fontSize: "11px", color: "var(--text-tertiary)" }}>
                <div>Version: 1.0.0</div>
                <div>Built with Next.js + Flask + Trino</div>
              </div>
            </div>

            <p style={{ fontSize: "12px", color: "var(--text-tertiary)", lineHeight: "1.6" }}>
              Connect to multiple data sources including PostgreSQL, Trino, MySQL, ClickHouse, and more. 
              Build visual queries or write SQL directly. Create interactive dashboards with drag-and-drop widgets.
            </p>
          </div>
        </div>
      </div>

      {/* Save/Reset Actions */}
      <div style={{ marginTop: "24px", display: "flex", gap: "12px", alignItems: "center" }}>
        <button className="btn btn-primary" onClick={saveSettings} disabled={saving}>
          {saving ? "Saving..." : "Save Settings"}
        </button>
        <button className="btn btn-secondary" onClick={resetSettings}>
          Reset to Defaults
        </button>
        {saved && (
          <span style={{ color: "var(--accent-green)", fontSize: "13px" }}>
            Settings saved successfully!
          </span>
        )}
      </div>
    </Layout>
  );
}

