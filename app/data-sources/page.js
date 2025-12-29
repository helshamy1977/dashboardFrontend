"use client";

import { useEffect, useState } from "react";
import Layout, { StatusBadge, Icons } from "../../components/Layout";
import { useAuth } from "../../contexts/AuthContext";
import { canCreateDataSource, canEditDataSource, canDeleteDataSource } from "../../utils/permissions";

export default function DataSourcesPage() {
  const { user } = useAuth();
  const [dataSources, setDataSources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Connection test state - stores table counts per data source
  const [connectionStatus, setConnectionStatus] = useState({});
  const [testingId, setTestingId] = useState(null);

  // Create/Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDs, setEditingDs] = useState(null);
  const [inputMode, setInputMode] = useState("form"); // "form" or "connection_string"
  const [connectionStringInput, setConnectionStringInput] = useState("");
  const [formData, setFormData] = useState({
    name: "",
    engine: "postgresql",
    host: "",
    port: "",
    database: "",
    username: "",
    password: "",
    catalog: "",
    schema: "",
  });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [discoveredTables, setDiscoveredTables] = useState([]);

  // Delete state
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingDs, setDeletingDs] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // ========== TRINO CATALOG DISCOVERY ==========
  const [trinoCatalogModalOpen, setTrinoCatalogModalOpen] = useState(false);
  const [trinoCatalogs, setTrinoCatalogs] = useState([]);
  const [loadingCatalogs, setLoadingCatalogs] = useState(false);
  const [catalogError, setCatalogError] = useState(null);
  const [selectedCatalogs, setSelectedCatalogs] = useState([]);
  const [importingCatalogs, setImportingCatalogs] = useState(false);
  const [trinoHost, setTrinoHost] = useState("localhost");
  const [trinoPort, setTrinoPort] = useState("8080");

  // ========== ADD NEW TRINO CATALOG (Admin feature) ==========
  const [addCatalogModalOpen, setAddCatalogModalOpen] = useState(false);
  const [newCatalogData, setNewCatalogData] = useState({
    catalogName: "",
    connectorType: "postgresql",
    dbHost: "localhost",
    dbPort: "5432",
    dbName: "",
    dbUser: "",
    dbPassword: "",
  });
  const [addingCatalog, setAddingCatalog] = useState(false);
  const [addCatalogError, setAddCatalogError] = useState(null);
  const [addCatalogSuccess, setAddCatalogSuccess] = useState(null);

  const trinoConnectorOptions = [
    { value: "postgresql", label: "PostgreSQL", defaultPort: "5432" },
    { value: "mysql", label: "MySQL", defaultPort: "3306" },
    { value: "sqlserver", label: "SQL Server", defaultPort: "1433" },
    { value: "oracle", label: "Oracle", defaultPort: "1521" },
    { value: "mongodb", label: "MongoDB", defaultPort: "27017" },
    { value: "clickhouse", label: "ClickHouse", defaultPort: "8123" },
    { value: "mariadb", label: "MariaDB", defaultPort: "3306" },
    { value: "redshift", label: "Amazon Redshift", defaultPort: "5439" },
  ];

  const engineOptions = [
    { value: "postgresql", label: "PostgreSQL", defaultPort: "5432" },
    { value: "trino", label: "Trino", defaultPort: "8080" },
    { value: "mysql", label: "MySQL", defaultPort: "3306" },
    { value: "clickhouse", label: "ClickHouse", defaultPort: "8123" },
    { value: "snowflake", label: "Snowflake", defaultPort: "443" },
    { value: "bigquery", label: "BigQuery", defaultPort: "" },
    { value: "redshift", label: "Redshift", defaultPort: "5439" },
  ];

  // Catalogs to exclude from discovery (system catalogs)
  const SYSTEM_CATALOGS = ["system", "jmx", "memory", "tpch", "tpcds"];

  useEffect(() => {
    loadDataSources();
  }, []);

  // Test all connections when data sources are loaded
  useEffect(() => {
    if (dataSources.length > 0) {
      dataSources.forEach((ds) => {
        testConnection(ds.id, true); // silent mode - no loading indicator
      });
    }
  }, [dataSources]);

  async function loadDataSources() {
    setLoading(true);
    setError(null);
    try {
      // Use the same endpoint as Query Builder
      const res = await fetch("http://127.0.0.1:8000/api/projects/1/data-sources");
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Backend error (${res.status}): ${text}`);
      }
      const data = await res.json();
      setDataSources(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Test connection by trying to load tables (same as Query Builder does)
  async function testConnection(dsId, silent = false) {
    if (!silent) {
      setTestingId(dsId);
    }
    
    try {
      // Use the same endpoint as Query Builder for loading tables
      const res = await fetch(`http://127.0.0.1:8000/api/data-sources/${dsId}/tables`);
      
      if (res.ok) {
        const tables = await res.json();
        const tableCount = Array.isArray(tables) ? tables.length : 0;
        setConnectionStatus((prev) => ({
          ...prev,
          [dsId]: {
            status: "connected",
            message: `${tableCount} table${tableCount !== 1 ? "s" : ""} found`,
            tableCount,
          },
        }));
      } else {
        const text = await res.text();
        let errorMsg = "Connection failed";
        try {
          const errJson = JSON.parse(text);
          errorMsg = errJson.error || errJson.message || "Connection failed";
        } catch {
          // If it's HTML error response, extract meaningful part
          if (text.includes("<!doctype html>") || text.includes("<html")) {
            errorMsg = "Connection failed (server error)";
          } else {
            errorMsg = text.substring(0, 100) || "Connection failed";
          }
        }
        setConnectionStatus((prev) => ({
          ...prev,
          [dsId]: { status: "disconnected", message: errorMsg },
        }));
      }
    } catch (err) {
      setConnectionStatus((prev) => ({
        ...prev,
        [dsId]: { status: "disconnected", message: err.message },
      }));
    } finally {
      if (!silent) {
        setTestingId(null);
      }
    }
  }

  // ========== TRINO CATALOG DISCOVERY FUNCTIONS ==========
  async function discoverTrinoCatalogs(clearCache = false) {
    setLoadingCatalogs(true);
    setCatalogError(null);
    setTrinoCatalogs([]);
    setSelectedCatalogs([]);

    try {
      // Optionally clear cache first (important after adding new catalogs)
      if (clearCache) {
        try {
          await fetch("http://127.0.0.1:8000/api/trino/catalogs/cache/clear", {
            method: "POST",
          });
        } catch (e) {
          console.log("Cache clear endpoint not available, continuing anyway");
        }
      }
      
      // Call backend to discover Trino catalogs
      const res = await fetch(`http://127.0.0.1:8000/api/trino/catalogs?host=${trinoHost}&port=${trinoPort}`);
      
      if (!res.ok) {
        // If the endpoint doesn't exist, show a helpful message
        if (res.status === 404) {
          throw new Error("Backend endpoint not implemented. See backend spec for /api/trino/catalogs");
        }
        const text = await res.text();
        throw new Error(`Error: ${text}`);
      }
      
      const data = await res.json();
      
      // Handle both { catalogs: [...] } and direct array response
      const catalogList = data.catalogs || data || [];
      
      // Filter out system catalogs and enrich with metadata
      const userCatalogs = catalogList
        .filter((c) => {
          const name = typeof c === "string" ? c : c.name;
          return !SYSTEM_CATALOGS.includes(name);
        })
        .map((c) => {
          if (typeof c === "string") {
            return { name: c, displayName: c, schemas: [], tableCount: 0, status: "unknown" };
          }
          return {
            ...c,
            displayName: c.displayName || c.name,
          };
        });
      
      setTrinoCatalogs(userCatalogs);
    } catch (err) {
      setCatalogError(err.message);
      
      // Fallback: If backend doesn't support this yet, try to get existing Trino data sources
      // and suggest they configure catalogs manually
      const existingTrino = dataSources.filter((ds) => ds.engine === "trino");
      if (existingTrino.length > 0) {
        setCatalogError(
          `Backend endpoint not available. You have ${existingTrino.length} Trino data source(s) configured. ` +
          `To discover more catalogs, the backend needs to implement GET /api/trino/catalogs`
        );
      }
    } finally {
      setLoadingCatalogs(false);
    }
  }

  function toggleCatalogSelection(catalogName) {
    setSelectedCatalogs((prev) =>
      prev.includes(catalogName)
        ? prev.filter((c) => c !== catalogName)
        : [...prev, catalogName]
    );
  }

  // ========== ADD NEW TRINO CATALOG FUNCTION ==========
  async function addNewTrinoCatalog(e) {
    e.preventDefault();
    setAddingCatalog(true);
    setAddCatalogError(null);
    setAddCatalogSuccess(null);

    try {
      // Call backend to create new Trino catalog
      // Backend expects flat structure with 'username' not 'user'
      const res = await fetch("http://127.0.0.1:8000/api/trino/catalogs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          catalog_name: newCatalogData.catalogName,
          connector_type: newCatalogData.connectorType,
          host: newCatalogData.dbHost,
          port: parseInt(newCatalogData.dbPort),
          database: newCatalogData.dbName,
          username: newCatalogData.dbUser,
          password: newCatalogData.dbPassword || "",
        }),
      });

      const data = await res.json();

      if (!res.ok || data.success === false) {
        throw new Error(data.error || data.message || `Error ${res.status}`);
      }

      setAddCatalogSuccess(
        `Catalog "${newCatalogData.catalogName}" created successfully! ` +
        "Refreshing catalog list..."
      );

      // Reset form
      setNewCatalogData({
        catalogName: "",
        connectorType: "postgresql",
        dbHost: "localhost",
        dbPort: "5432",
        dbName: "",
        dbUser: "",
        dbPassword: "",
      });

      // Clear backend cache and refresh catalogs after a delay (for Trino to load new catalog)
      setTimeout(() => {
        // Discover with cache clear = true
        discoverTrinoCatalogs(true);
      }, 3000);
    } catch (err) {
      setAddCatalogError(err.message);
    } finally {
      setAddingCatalog(false);
    }
  }

  // Test connection before creating catalog
  async function testCatalogConnection() {
    setAddCatalogError(null);
    setAddCatalogSuccess(null);
    setAddingCatalog(true);

    try {
      const res = await fetch("http://127.0.0.1:8000/api/trino/catalogs/test-connection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          connector_type: newCatalogData.connectorType,
          host: newCatalogData.dbHost,
          port: parseInt(newCatalogData.dbPort),
          database: newCatalogData.dbName,
          username: newCatalogData.dbUser,
          password: newCatalogData.dbPassword || "",
        }),
      });

      const data = await res.json();

      if (!res.ok || data.success === false) {
        throw new Error(data.error || data.message || "Connection failed");
      }

      setAddCatalogSuccess(
        `Connection successful! ${data.server_version || ""} ` +
        `${data.table_count ? `(${data.table_count} tables found)` : ""}`
      );
    } catch (err) {
      setAddCatalogError(`Connection failed: ${err.message}`);
    } finally {
      setAddingCatalog(false);
    }
  }

  function handleConnectorChange(connector) {
    const opt = trinoConnectorOptions.find((o) => o.value === connector);
    setNewCatalogData({
      ...newCatalogData,
      connectorType: connector,
      dbPort: opt?.defaultPort || "5432",
    });
  }

  async function importSelectedCatalogs() {
    if (selectedCatalogs.length === 0) return;
    
    setImportingCatalogs(true);
    
    try {
      // Import each selected catalog as a data source
      for (const catalogName of selectedCatalogs) {
        const catalog = trinoCatalogs.find((c) => c.name === catalogName);
        const displayName = catalog?.displayName || catalogName;
        const formattedName = displayName.charAt(0).toUpperCase() + displayName.slice(1);
        
        await fetch("http://127.0.0.1:8000/api/projects/1/data-sources", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: `Trino - ${formattedName}`,
            engine: "trino",
            config_json: {
              host: trinoHost,
              port: parseInt(trinoPort),
              catalog: catalogName,
              schema: catalog?.schemas?.[0] || "public",
              user: "admin",
            },
          }),
        });
      }
      
      // Reload data sources
      await loadDataSources();
      
      // Close modal
      setTrinoCatalogModalOpen(false);
      setSelectedCatalogs([]);
    } catch (err) {
      setCatalogError(`Error importing catalogs: ${err.message}`);
    } finally {
      setImportingCatalogs(false);
    }
  }

  function openCreateModal() {
    setEditingDs(null);
    setInputMode("connection_string"); // Default to connection string mode for new
    setConnectionStringInput("");
    setDiscoveredTables([]);
    setFormData({
      name: "",
      engine: "postgresql",
      host: "localhost",
      port: "5432",
      database: "",
      username: "",
      password: "",
      catalog: "",
      schema: "public",
    });
    setSaveError(null);
    setModalOpen(true);
  }

  function openEditModal(ds) {
    setEditingDs(ds);
    setInputMode("form");
    // Parse config_json or connection_string to extract details
    const cfg = ds.config_json || {};
    
    setFormData({
      name: ds.name || "",
      engine: ds.engine || "postgresql",
      host: cfg.host || "",
      port: cfg.port?.toString() || "",
      database: cfg.dbname || cfg.database || "",
      username: cfg.user || cfg.username || "",
      password: cfg.password || "",
      catalog: cfg.catalog || "",
      schema: cfg.schema || "public",
    });
    setSaveError(null);
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditingDs(null);
    setSaveError(null);
  }

  async function saveDataSource(e) {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    setDiscoveredTables([]);

    try {
      let connectionString = "";
      
      if (inputMode === "connection_string") {
        // Use the direct connection string input
        connectionString = connectionStringInput.trim();
      } else {
        // Build connection string based on engine
        if (formData.engine === "postgresql") {
          connectionString = `postgresql://${formData.username}:${formData.password}@${formData.host}:${formData.port}/${formData.database}`;
        } else if (formData.engine === "trino") {
          connectionString = `trino://${formData.host}:${formData.port}/${formData.catalog}/${formData.schema}`;
        } else if (formData.engine === "mysql") {
          connectionString = `mysql://${formData.username}:${formData.password}@${formData.host}:${formData.port}/${formData.database}`;
        } else {
          connectionString = `${formData.engine}://${formData.host}:${formData.port}/${formData.database}`;
        }
      }

      let res;
      if (editingDs) {
        // Update existing
        const payload = {
          name: formData.name,
          engine: formData.engine,
          config_json: formData.engine === "trino" 
            ? {
                host: formData.host,
                port: parseInt(formData.port) || 8080,
                catalog: formData.catalog,
                schema: formData.schema,
                user: "admin",
              }
            : {
                host: formData.host,
                port: parseInt(formData.port) || 5432,
                dbname: formData.database,
                user: formData.username,
                password: formData.password,
              },
        };
        res = await fetch(`http://127.0.0.1:8000/api/data-sources/${editingDs.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        
        if (!res.ok) {
          const text = await res.text();
          throw new Error(`Error ${res.status}: ${text}`);
        }
      } else {
        // Create new - use the new /api/data-sources/connect endpoint
        res = await fetch("http://127.0.0.1:8000/api/data-sources/connect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formData.name,
            connection_string: connectionString,
          }),
        });

        const data = await res.json();
        
        if (!res.ok || !data.success) {
          throw new Error(data.error || `Error ${res.status}`);
        }
        
        // Show discovered tables
        if (data.tables && data.tables.length > 0) {
          setDiscoveredTables(data.tables);
        }
      }

      closeModal();
      loadDataSources(); // Reload list
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function openDeleteConfirm(ds) {
    setDeletingDs(ds);
    setDeleteConfirmOpen(true);
  }

  async function confirmDelete() {
    if (!deletingDs) return;
    setDeleting(true);

    try {
      const res = await fetch(`http://127.0.0.1:8000/api/data-sources/${deletingDs.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Error ${res.status}: ${text}`);
      }

      setDeleteConfirmOpen(false);
      setDeletingDs(null);
      loadDataSources(); // Reload list
    } catch (err) {
      alert("Error deleting data source: " + err.message);
    } finally {
      setDeleting(false);
    }
  }

  function handleEngineChange(engine) {
    const engineOpt = engineOptions.find((e) => e.value === engine);
    setFormData({
      ...formData,
      engine,
      port: engineOpt?.defaultPort || "",
    });
  }

  function getEngineLabel(engine) {
    const opt = engineOptions.find((e) => e.value === engine);
    return opt ? opt.label : engine;
  }

  // Check if any Trino data source exists
  const hasTrinoDataSource = dataSources.some((ds) => ds.engine === "trino");

  return (
    <Layout activeSection="data-sources">
      <div className="page-header">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <h1 className="page-title">Data Sources</h1>
            <p className="page-subtitle">Connect and manage your database connections</p>
          </div>
          <div className="action-group">
            <button 
              className="btn btn-secondary" 
              onClick={() => {
                setTrinoCatalogModalOpen(true);
                discoverTrinoCatalogs();
              }}
              title="Discover available Trino catalogs"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                <circle cx="11" cy="11" r="8" />
                <path d="M21 21l-4.35-4.35" />
              </svg>
              Discover Trino Catalogs
            </button>
            {canCreateDataSource(user) && (
              <button className="btn btn-primary" onClick={openCreateModal}>
                {Icons.plus}
                Add Data Source
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Trino Info Banner */}
      {hasTrinoDataSource && (
        <div style={{
          padding: "16px 20px",
          background: "linear-gradient(135deg, rgba(99, 102, 241, 0.1), rgba(14, 165, 233, 0.1))",
          border: "1px solid rgba(99, 102, 241, 0.2)",
          borderRadius: "var(--radius-lg)",
          marginBottom: "20px",
          display: "flex",
          alignItems: "center",
          gap: "16px",
        }}>
          <div style={{
            width: "48px",
            height: "48px",
            background: "linear-gradient(135deg, var(--accent-blue), var(--accent-purple))",
            borderRadius: "var(--radius-md)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "white",
            fontWeight: "700",
            fontSize: "18px",
          }}>
            T
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: "600", marginBottom: "4px" }}>Trino Federated Query Engine</div>
            <div style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
              Query multiple databases with a single connection. Use "Discover Trino Catalogs" to find available databases.
            </div>
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            <span className="status-badge connected">
              <span className="status-dot"></span>
              Connected
            </span>
          </div>
        </div>
      )}

      {loading && (
        <div className="empty-state">
          <p>Loading data sources...</p>
        </div>
      )}

      {error && (
        <div
          style={{
            padding: "16px",
            background: "rgba(239, 68, 68, 0.1)",
            border: "1px solid rgba(239, 68, 68, 0.2)",
            borderRadius: "var(--radius-lg)",
            color: "var(--accent-red)",
            marginBottom: "20px",
          }}
        >
          <strong>Error:</strong> {error}
        </div>
      )}

      {!loading && !error && dataSources.length === 0 && (
        <div className="empty-state">
          <div className="empty-icon">{Icons.dataSources}</div>
          <div className="empty-title">No data sources configured</div>
          <div className="empty-description">Add your first data source to start querying data</div>
        </div>
      )}

      {!loading && !error && dataSources.length > 0 && (
        <div className="grid-3">
          {dataSources.map((ds) => {
            const connStatus = connectionStatus[ds.id] || { status: "unknown" };
            const isTrino = ds.engine === "trino";
            const catalog = ds.config_json?.catalog;
            
            return (
              <div key={ds.id} className="card">
                <div className="card-body">
                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      justifyContent: "space-between",
                      marginBottom: "16px",
                    }}
                  >
                    <div
                      style={{
                        width: "48px",
                        height: "48px",
                        background: isTrino 
                          ? "linear-gradient(135deg, var(--accent-blue), var(--accent-purple))"
                          : "var(--bg-tertiary)",
                        borderRadius: "var(--radius-md)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: isTrino ? "white" : "var(--text-secondary)",
                        fontWeight: isTrino ? "700" : "400",
                      }}
                    >
                      {isTrino ? "T" : Icons.dataSources}
                    </div>
                    <StatusBadge status={connStatus.status === "connected" ? "connected" : "disconnected"} />
                  </div>
                  <h3 style={{ fontSize: "16px", fontWeight: "600", marginBottom: "4px" }}>{ds.name}</h3>
                  <p style={{ fontSize: "13px", color: "var(--text-secondary)", marginBottom: "8px" }}>
                    {getEngineLabel(ds.engine)}
                    {catalog && <span style={{ color: "var(--accent-blue)" }}> / {catalog}</span>}
                  </p>
                  <p
                    style={{
                      fontSize: "11px",
                      color: "var(--text-tertiary)",
                      fontFamily: "var(--font-mono)",
                    }}
                  >
                    ID: {ds.id}
                  </p>

                  {connStatus.message && (
                    <div
                      style={{
                        marginTop: "12px",
                        padding: "8px 12px",
                        borderRadius: "var(--radius-md)",
                        fontSize: "12px",
                        background:
                          connStatus.status === "connected"
                            ? "rgba(16, 185, 129, 0.1)"
                            : "rgba(239, 68, 68, 0.1)",
                        color: connStatus.status === "connected" ? "var(--accent-green)" : "var(--accent-red)",
                      }}
                    >
                      {connStatus.message}
                    </div>
                  )}
                </div>
                <div className="card-footer">
                  <div className="action-group">
                    {canEditDataSource(user) && (
                      <button className="btn btn-ghost btn-sm" onClick={() => openEditModal(ds)}>
                        Configure
                      </button>
                    )}
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => testConnection(ds.id, false)}
                      disabled={testingId === ds.id}
                    >
                      {testingId === ds.id ? "Testing..." : "Test"}
                    </button>
                    <button 
                      className="btn btn-ghost btn-sm" 
                      onClick={(e) => {
                        e.stopPropagation();
                        window.location.href = `/admin/data-sources/${ds.id}/permissions`;
                      }}
                    >
                      Permissions
                    </button>
                    {canDeleteDataSource(user) && (
                      <button className="btn btn-danger btn-sm" onClick={() => openDeleteConfirm(ds)}>
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ========== TRINO CATALOG DISCOVERY MODAL ========== */}
      {trinoCatalogModalOpen && (
        <div className="modal-overlay" onClick={() => setTrinoCatalogModalOpen(false)}>
          <div className="modal-content" style={{ maxWidth: "700px" }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "20px" }}>
              <div>
                <h2 style={{ fontSize: "18px", fontWeight: "600", marginBottom: "4px" }}>
                  Discover Trino Catalogs
                </h2>
                <p style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
                  Find and import available database catalogs from Trino
                </p>
              </div>
              <button 
                className="btn btn-ghost" 
                onClick={() => setTrinoCatalogModalOpen(false)}
                style={{ padding: "8px" }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Trino Connection Settings */}
            <div style={{ 
              display: "flex", 
              gap: "12px", 
              marginBottom: "20px",
              padding: "16px",
              background: "var(--bg-tertiary)",
              borderRadius: "var(--radius-md)",
            }}>
              <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                <label className="form-label">Trino Host</label>
                <input
                  type="text"
                  className="form-input"
                  value={trinoHost}
                  onChange={(e) => setTrinoHost(e.target.value)}
                  placeholder="localhost"
                />
              </div>
              <div className="form-group" style={{ width: "100px", marginBottom: 0 }}>
                <label className="form-label">Port</label>
                <input
                  type="text"
                  className="form-input"
                  value={trinoPort}
                  onChange={(e) => setTrinoPort(e.target.value)}
                  placeholder="8080"
                />
              </div>
              <div style={{ display: "flex", alignItems: "flex-end" }}>
                <button 
                  className="btn btn-secondary"
                  onClick={() => discoverTrinoCatalogs(true)}
                  disabled={loadingCatalogs}
                  title="Clear cache and refresh catalogs"
                >
                  {loadingCatalogs ? "Discovering..." : "Refresh"}
                </button>
              </div>
            </div>

            {/* Error Message */}
            {catalogError && (
              <div style={{
                padding: "16px",
                background: "rgba(239, 68, 68, 0.1)",
                border: "1px solid rgba(239, 68, 68, 0.2)",
                borderRadius: "var(--radius-md)",
                marginBottom: "20px",
              }}>
                <div style={{ fontWeight: "600", color: "var(--accent-red)", marginBottom: "8px" }}>
                  Discovery Error
                </div>
                <div style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
                  {catalogError}
                </div>
                <div style={{ 
                  marginTop: "12px", 
                  padding: "12px", 
                  background: "var(--bg-tertiary)", 
                  borderRadius: "var(--radius-sm)",
                  fontSize: "12px",
                  fontFamily: "var(--font-mono)",
                }}>
                  <div style={{ color: "var(--text-tertiary)", marginBottom: "8px" }}>Backend needs to implement:</div>
                  <code style={{ color: "var(--accent-blue)" }}>GET /api/trino/catalogs?host=localhost&port=8080</code>
                </div>
              </div>
            )}

            {/* Loading State */}
            {loadingCatalogs && (
              <div style={{ textAlign: "center", padding: "40px 20px" }}>
                <div className="embed-spinner" style={{ margin: "0 auto 16px" }}></div>
                <p style={{ color: "var(--text-secondary)" }}>Discovering catalogs...</p>
              </div>
            )}

            {/* Catalog List */}
            {!loadingCatalogs && trinoCatalogs.length > 0 && (
              <>
                <div style={{ marginBottom: "12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
                    Found {trinoCatalogs.length} catalog{trinoCatalogs.length !== 1 ? "s" : ""}
                  </span>
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      if (selectedCatalogs.length === trinoCatalogs.length) {
                        setSelectedCatalogs([]);
                      } else {
                        setSelectedCatalogs(trinoCatalogs.map((c) => c.name));
                      }
                    }}
                  >
                    {selectedCatalogs.length === trinoCatalogs.length ? "Deselect All" : "Select All"}
                  </button>
                </div>
                
                <div style={{ 
                  maxHeight: "300px", 
                  overflowY: "auto",
                  border: "1px solid var(--border-default)",
                  borderRadius: "var(--radius-md)",
                }}>
                  {trinoCatalogs.map((catalog) => {
                    const isSelected = selectedCatalogs.includes(catalog.name);
                    const alreadyExists = dataSources.some(
                      (ds) => ds.engine === "trino" && ds.config_json?.catalog === catalog.name
                    );
                    
                    return (
                      <div
                        key={catalog.name}
                        onClick={() => !alreadyExists && toggleCatalogSelection(catalog.name)}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "12px",
                          padding: "14px 16px",
                          borderBottom: "1px solid var(--border-subtle)",
                          cursor: alreadyExists ? "default" : "pointer",
                          background: isSelected ? "rgba(59, 130, 246, 0.1)" : "transparent",
                          opacity: alreadyExists ? 0.5 : 1,
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {}}
                          disabled={alreadyExists}
                          style={{ width: "18px", height: "18px" }}
                        />
                      <div style={{
                        width: "36px",
                        height: "36px",
                        background: "linear-gradient(135deg, var(--accent-blue), var(--accent-purple))",
                        borderRadius: "var(--radius-sm)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "white",
                        fontWeight: "600",
                        fontSize: "14px",
                      }}>
                        {(catalog.displayName || catalog.name).charAt(0).toUpperCase()}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: "500", marginBottom: "2px" }}>
                          {catalog.displayName || catalog.name}
                        </div>
                        <div style={{ fontSize: "12px", color: "var(--text-tertiary)" }}>
                          {catalog.description || (
                            catalog.schemas?.length > 0 
                              ? `${catalog.schemas.length} schema(s)` 
                              : catalog.type !== "unknown" ? catalog.type : "PostgreSQL database"
                          )}
                        </div>
                      </div>
                        {alreadyExists && (
                          <span className="status-badge connected" style={{ fontSize: "11px" }}>
                            Already Added
                          </span>
                        )}
                        {catalog.tableCount > 0 && (
                          <span style={{ 
                            fontSize: "12px", 
                            color: "var(--text-tertiary)",
                            background: "var(--bg-tertiary)",
                            padding: "4px 8px",
                            borderRadius: "4px",
                          }}>
                            {catalog.tableCount} tables
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Import Button */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "20px" }}>
                  <span style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
                    {selectedCatalogs.length} catalog{selectedCatalogs.length !== 1 ? "s" : ""} selected
                  </span>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <button 
                      className="btn btn-secondary"
                      onClick={() => setTrinoCatalogModalOpen(false)}
                    >
                      Cancel
                    </button>
                    <button 
                      className="btn btn-primary"
                      onClick={importSelectedCatalogs}
                      disabled={selectedCatalogs.length === 0 || importingCatalogs}
                    >
                      {importingCatalogs 
                        ? "Importing..." 
                        : `Import ${selectedCatalogs.length} Catalog${selectedCatalogs.length !== 1 ? "s" : ""}`
                      }
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* No Catalogs Found */}
            {!loadingCatalogs && !catalogError && trinoCatalogs.length === 0 && (
              <div style={{ textAlign: "center", padding: "40px 20px", color: "var(--text-secondary)" }}>
                <p>No catalogs found. Make sure Trino is running and accessible.</p>
              </div>
            )}

            {/* Admin: Add New Database to Trino */}
            <div style={{ 
              marginTop: "20px", 
              paddingTop: "16px", 
              borderTop: "1px solid var(--border-subtle)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}>
              <div style={{ fontSize: "13px", color: "var(--text-tertiary)" }}>
                <strong>Admin:</strong> Need to connect a new database to Trino?
              </div>
              <button 
                className="btn btn-secondary"
                onClick={() => {
                  setTrinoCatalogModalOpen(false);
                  setAddCatalogModalOpen(true);
                }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="16" />
                  <line x1="8" y1="12" x2="16" y2="12" />
                </svg>
                Add Database to Trino
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========== ADD NEW TRINO CATALOG MODAL ========== */}
      {addCatalogModalOpen && (
        <div className="modal-overlay" onClick={() => setAddCatalogModalOpen(false)}>
          <div className="modal-content" style={{ maxWidth: "550px" }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "20px" }}>
              <div>
                <h2 style={{ fontSize: "18px", fontWeight: "600", marginBottom: "4px" }}>
                  Add Database to Trino
                </h2>
                <p style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
                  Connect a new database to Trino as a catalog
                </p>
              </div>
              <button 
                className="btn btn-ghost" 
                onClick={() => setAddCatalogModalOpen(false)}
                style={{ padding: "8px" }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={addNewTrinoCatalog}>
              <div className="form-group">
                <label className="form-label">Catalog Name</label>
                <input
                  type="text"
                  className="form-input"
                  value={newCatalogData.catalogName}
                  onChange={(e) => setNewCatalogData({ ...newCatalogData, catalogName: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_") })}
                  placeholder="finance, crm, inventory..."
                  required
                />
                <div style={{ fontSize: "11px", color: "var(--text-tertiary)", marginTop: "4px" }}>
                  Lowercase letters, numbers, and underscores only. This will be the catalog name in Trino queries.
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Database Type</label>
                <select
                  className="form-select"
                  value={newCatalogData.connectorType}
                  onChange={(e) => handleConnectorChange(e.target.value)}
                >
                  {trinoConnectorOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Database Host</label>
                  <input
                    type="text"
                    className="form-input"
                    value={newCatalogData.dbHost}
                    onChange={(e) => setNewCatalogData({ ...newCatalogData, dbHost: e.target.value })}
                    placeholder="localhost or IP address"
                    required
                  />
                </div>
                <div className="form-group" style={{ maxWidth: "120px" }}>
                  <label className="form-label">Port</label>
                  <input
                    type="text"
                    className="form-input"
                    value={newCatalogData.dbPort}
                    onChange={(e) => setNewCatalogData({ ...newCatalogData, dbPort: e.target.value })}
                    placeholder="5432"
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Database Name</label>
                <input
                  type="text"
                  className="form-input"
                  value={newCatalogData.dbName}
                  onChange={(e) => setNewCatalogData({ ...newCatalogData, dbName: e.target.value })}
                  placeholder="The database to connect to"
                  required
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Username</label>
                  <input
                    type="text"
                    className="form-input"
                    value={newCatalogData.dbUser}
                    onChange={(e) => setNewCatalogData({ ...newCatalogData, dbUser: e.target.value })}
                    placeholder="Database username"
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Password</label>
                  <input
                    type="password"
                    className="form-input"
                    value={newCatalogData.dbPassword}
                    onChange={(e) => setNewCatalogData({ ...newCatalogData, dbPassword: e.target.value })}
                    placeholder="Database password"
                  />
                </div>
              </div>

              {/* Info Box */}
              <div style={{
                padding: "12px 16px",
                background: "rgba(59, 130, 246, 0.1)",
                border: "1px solid rgba(59, 130, 246, 0.2)",
                borderRadius: "var(--radius-md)",
                marginBottom: "16px",
                fontSize: "12px",
              }}>
                <div style={{ fontWeight: "600", color: "var(--accent-blue)", marginBottom: "4px" }}>
                  What happens next?
                </div>
                <ul style={{ margin: 0, paddingLeft: "16px", color: "var(--text-secondary)" }}>
                  <li>A new catalog will be created in Trino</li>
                  <li>Trino may restart to apply changes (5-10 seconds)</li>
                  <li>The catalog will appear in "Discover Trino Catalogs"</li>
                  <li>You can then import it as a Data Source</li>
                </ul>
              </div>

              {/* Error */}
              {addCatalogError && (
                <div style={{
                  padding: "12px",
                  background: "rgba(239, 68, 68, 0.1)",
                  border: "1px solid rgba(239, 68, 68, 0.2)",
                  borderRadius: "var(--radius-md)",
                  marginBottom: "16px",
                  color: "var(--accent-red)",
                  fontSize: "13px",
                }}>
                  {addCatalogError}
                </div>
              )}

              {/* Success */}
              {addCatalogSuccess && (
                <div style={{
                  padding: "12px",
                  background: "rgba(16, 185, 129, 0.1)",
                  border: "1px solid rgba(16, 185, 129, 0.2)",
                  borderRadius: "var(--radius-md)",
                  marginBottom: "16px",
                  color: "var(--accent-green)",
                  fontSize: "13px",
                }}>
                  {addCatalogSuccess}
                </div>
              )}

              <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => setAddCatalogModalOpen(false)}
                  disabled={addingCatalog}
                >
                  Cancel
                </button>
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={testCatalogConnection}
                  disabled={addingCatalog || !newCatalogData.dbHost || !newCatalogData.dbName}
                  style={{ marginLeft: "auto" }}
                >
                  {addingCatalog ? "Testing..." : "Test Connection"}
                </button>
                <button type="submit" className="btn btn-primary" disabled={addingCatalog || !newCatalogData.catalogName}>
                  {addingCatalog ? "Creating..." : "Create Catalog"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      {modalOpen && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content" style={{ maxWidth: "550px" }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: "18px", fontWeight: "600", marginBottom: "20px" }}>
              {editingDs ? "Edit Data Source" : "Add Data Source"}
            </h2>

            <form onSubmit={saveDataSource}>
              <div className="form-group">
                <label className="form-label">Name</label>
                <input
                  type="text"
                  className="form-input"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="My Database"
                  required
                />
              </div>

              {/* Input Mode Toggle (only for new data sources) */}
              {!editingDs && (
                <div className="form-group">
                  <div style={{ display: "flex", gap: "8px", marginBottom: "12px" }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${inputMode === "connection_string" ? "btn-primary" : "btn-secondary"}`}
                      onClick={() => setInputMode("connection_string")}
                    >
                      Connection String
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${inputMode === "form" ? "btn-primary" : "btn-secondary"}`}
                      onClick={() => setInputMode("form")}
                    >
                      Form Fields
                    </button>
                  </div>
                </div>
              )}

              {/* Connection String Input Mode */}
              {inputMode === "connection_string" && !editingDs && (
                <div className="form-group">
                  <label className="form-label">Connection String</label>
                  <textarea
                    className="form-input"
                    value={connectionStringInput}
                    onChange={(e) => setConnectionStringInput(e.target.value)}
                    placeholder="postgresql://user:password@localhost:5432/database"
                    rows={3}
                    style={{ fontFamily: "var(--font-mono)", fontSize: "12px" }}
                    required
                  />
                  <div style={{ fontSize: "11px", color: "var(--text-tertiary)", marginTop: "6px" }}>
                    <strong>Supported formats:</strong><br />
                    PostgreSQL: <code>postgresql://user:pass@host:5432/db</code><br />
                    Trino: <code>trino://user@host:8080/catalog/schema</code><br />
                    MySQL: <code>mysql://user:pass@host:3306/db</code>
                  </div>
                </div>
              )}

              {/* Form Fields Mode */}
              {(inputMode === "form" || editingDs) && (
                <>
                  <div className="form-group">
                    <label className="form-label">Database Engine</label>
                    <select
                      className="form-select"
                      value={formData.engine}
                      onChange={(e) => handleEngineChange(e.target.value)}
                    >
                      {engineOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Host</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.host}
                    onChange={(e) => setFormData({ ...formData, host: e.target.value })}
                    placeholder="localhost"
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Port</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.port}
                    onChange={(e) => setFormData({ ...formData, port: e.target.value })}
                    placeholder="5432"
                    required
                  />
                </div>
              </div>

              {formData.engine === "trino" ? (
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Catalog</label>
                    <input
                      type="text"
                      className="form-input"
                      value={formData.catalog}
                      onChange={(e) => setFormData({ ...formData, catalog: e.target.value })}
                      placeholder="hive"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Schema</label>
                    <input
                      type="text"
                      className="form-input"
                      value={formData.schema}
                      onChange={(e) => setFormData({ ...formData, schema: e.target.value })}
                      placeholder="default"
                      required
                    />
                  </div>
                </div>
              ) : (
                <>
                  <div className="form-group">
                    <label className="form-label">Database</label>
                    <input
                      type="text"
                      className="form-input"
                      value={formData.database}
                      onChange={(e) => setFormData({ ...formData, database: e.target.value })}
                      placeholder="mydb"
                      required
                    />
                  </div>

                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">Username</label>
                      <input
                        type="text"
                        className="form-input"
                        value={formData.username}
                        onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                        placeholder="postgres"
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Password</label>
                      <input
                        type="password"
                        className="form-input"
                        value={formData.password}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        placeholder="••••••••"
                      />
                    </div>
                  </div>
                </>
              )}
                </>
              )}

              {/* Discovered Tables */}
              {discoveredTables.length > 0 && (
                <div style={{
                  marginTop: "16px",
                  padding: "16px",
                  background: "rgba(16, 185, 129, 0.1)",
                  border: "1px solid rgba(16, 185, 129, 0.2)",
                  borderRadius: "8px",
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px", color: "var(--accent-green)", fontWeight: "600" }}>
                    <span>✓</span>
                    <span>Connected! Found {discoveredTables.length} tables</span>
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                    {discoveredTables.slice(0, 10).map((table) => (
                      <span key={table} style={{
                        padding: "3px 8px",
                        background: "var(--bg-tertiary)",
                        borderRadius: "4px",
                        fontSize: "11px",
                        fontFamily: "var(--font-mono)",
                      }}>{table}</span>
                    ))}
                    {discoveredTables.length > 10 && (
                      <span style={{
                        padding: "3px 8px",
                        background: "var(--bg-elevated)",
                        borderRadius: "4px",
                        fontSize: "11px",
                        color: "var(--text-tertiary)",
                      }}>+{discoveredTables.length - 10} more</span>
                    )}
                  </div>
                </div>
              )}

              {saveError && (
                <div
                  style={{
                    padding: "12px",
                    background: "rgba(239, 68, 68, 0.1)",
                    border: "1px solid rgba(239, 68, 68, 0.2)",
                    borderRadius: "var(--radius-md)",
                    marginBottom: "16px",
                    color: "var(--accent-red)",
                    fontSize: "13px",
                  }}
                >
                  {saveError}
                </div>
              )}

              <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end", marginTop: "20px" }}>
                <button type="button" className="btn btn-secondary" onClick={closeModal} disabled={saving}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? "Saving..." : editingDs ? "Save Changes" : "Add Data Source"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmOpen && (
        <div className="modal-overlay" onClick={() => setDeleteConfirmOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: "18px", marginBottom: "12px", color: "var(--accent-red)" }}>
              Delete Data Source?
            </h2>
            <p style={{ marginBottom: "16px", color: "var(--text-secondary)" }}>
              Are you sure you want to delete <strong>"{deletingDs?.name}"</strong>? This will affect all queries
              and widgets using this data source.
            </p>
            <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
              <button
                className="btn btn-secondary"
                onClick={() => setDeleteConfirmOpen(false)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button className="btn btn-danger" onClick={confirmDelete} disabled={deleting}>
                {deleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
