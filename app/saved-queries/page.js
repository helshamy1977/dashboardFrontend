"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Layout, { Icons } from "../../components/Layout";
import { showToast } from "../../components/Toast";
import { useAuth } from "../../contexts/AuthContext";
import { canCreateQuery, canEditQuery, canDeleteQuery } from "../../utils/permissions";

export default function SavedQueriesPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [queries, setQueries] = useState([]);
  const [dataSources, setDataSources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Create/Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingQuery, setEditingQuery] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    data_source_id: "",
    sql: "",
  });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);

  // Run query state
  const [runningId, setRunningId] = useState(null);
  const [queryResults, setQueryResults] = useState({});

  // Delete state
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingQuery, setDeletingQuery] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadQueries();
    loadDataSources();
  }, []);

  async function loadQueries() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("http://127.0.0.1:8000/api/queries");
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Error ${res.status}: ${text}`);
      }
      const data = await res.json();
      // Backend returns { "queries": [...] } but frontend expects array
      setQueries(data.queries || data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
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

  function openCreateModal() {
    setEditingQuery(null);
    setFormData({
      name: "",
      data_source_id: dataSources.length > 0 ? String(dataSources[0].id) : "",
      sql: "SELECT * FROM ",
    });
    setSaveError(null);
    setModalOpen(true);
  }

  function openEditModal(query) {
    setEditingQuery(query);
    setFormData({
      name: query.name || "",
      data_source_id: String(query.data_source_id) || "",
      sql: query.sql || "",
    });
    setSaveError(null);
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditingQuery(null);
    setSaveError(null);
  }

  async function saveQuery(e) {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);

    try {
      const payload = {
        name: formData.name,
        data_source_id: formData.data_source_id, // Keep as UUID string, don't convert to Number
        sql: formData.sql,
      };

      let res;
      if (editingQuery) {
        res = await fetch(`http://127.0.0.1:8000/api/queries/${editingQuery.id}`, {
          method: "PUT",
          headers: { 
            "Content-Type": "application/json",
            "Authorization": `Bearer ${localStorage.getItem("access_token") || ""}`,
          },
          credentials: "include",
          body: JSON.stringify(payload),
        });
      } else {
        res = await fetch("http://127.0.0.1:8000/api/queries", {
          method: "POST",
          headers: { 
            "Content-Type": "application/json",
            "Authorization": `Bearer ${localStorage.getItem("access_token") || ""}`,
          },
          credentials: "include",
          body: JSON.stringify(payload),
        });
      }

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Error ${res.status}: ${text}`);
      }

      closeModal();
      showToast(editingQuery ? "Query updated successfully!" : "Query created successfully!", "success");
      loadQueries();
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function runQuery(query) {
    setRunningId(query.id);
    setQueryResults((prev) => ({ ...prev, [query.id]: { status: "running" } }));

    try {
      const res = await fetch(`http://127.0.0.1:8000/api/queries/${query.id}/run-async`, {
        method: "POST",
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(text);
      }

      const data = await res.json();
      const taskId = data.task_id;

      // Poll for result
      let done = false;
      while (!done) {
        const pollRes = await fetch(`http://127.0.0.1:8000/api/jobs/${taskId}`);
        const pollData = await pollRes.json();

        if (pollData.state === "SUCCESS") {
          setQueryResults((prev) => ({
            ...prev,
            [query.id]: {
              status: "success",
              result: pollData.result,
              rowCount: pollData.result?.rows?.length || 0,
            },
          }));
          done = true;
        } else if (pollData.state === "FAILURE") {
          setQueryResults((prev) => ({
            ...prev,
            [query.id]: { status: "error", message: pollData.error || "Query failed" },
          }));
          done = true;
        } else {
          await new Promise((r) => setTimeout(r, 500));
        }
      }
    } catch (err) {
      setQueryResults((prev) => ({
        ...prev,
        [query.id]: { status: "error", message: err.message },
      }));
    } finally {
      setRunningId(null);
    }
  }

  function openDeleteConfirm(query) {
    setDeletingQuery(query);
    setDeleteConfirmOpen(true);
  }

  async function confirmDelete() {
    if (!deletingQuery) return;
    setDeleting(true);

    try {
      const res = await fetch(`http://127.0.0.1:8000/api/queries/${deletingQuery.id}`, {
        method: "DELETE",
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("access_token") || ""}`,
        },
        credentials: "include",
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Error ${res.status}: ${text}`);
      }

      setDeleteConfirmOpen(false);
      setDeletingQuery(null);
      showToast("Query deleted successfully!", "success");
      loadQueries();
    } catch (err) {
      alert("Error deleting query: " + err.message);
    } finally {
      setDeleting(false);
    }
  }

  function getDataSourceName(dsId) {
    // Handle both UUID strings and integers
    if (!dsId) return "Unknown";
    const ds = dataSources.find((d) => String(d.id) === String(dsId));
    return ds ? ds.name : `DS #${dsId}`;
  }

  return (
    <Layout activeSection="saved-queries">
      <div className="page-header">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <h1 className="page-title">Saved Queries</h1>
            <p className="page-subtitle">Manage and organize your saved SQL queries</p>
          </div>
          {canCreateQuery(user) && (
            <button className="btn btn-primary" onClick={openCreateModal}>
              {Icons.plus}
              New Query
            </button>
          )}
        </div>
      </div>

      {loading && (
        <div className="empty-state">
          <p>Loading queries...</p>
        </div>
      )}

      {error && (
        <div style={{ padding: "16px", background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.2)", borderRadius: "var(--radius-lg)", color: "var(--accent-red)", marginBottom: "20px" }}>
          <strong>Error:</strong> {error}
        </div>
      )}

      {!loading && !error && queries.length === 0 && (
        <div className="empty-state">
          <div className="empty-icon">
            {Icons.savedQueries}
          </div>
          <div className="empty-title">No saved queries yet</div>
          <div className="empty-description">Create your first query to get started</div>
        </div>
      )}

      {!loading && !error && queries.length > 0 && (
        <div className="card">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Data Source</th>
                <th>SQL Preview</th>
                <th>Last Run</th>
                <th style={{ width: "220px" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {queries.map((query) => {
                const result = queryResults[query.id];
                return (
                  <tr key={query.id}>
                    <td>{query.id}</td>
                    <td className="name-cell">{query.name || "(unnamed)"}</td>
                    <td>{getDataSourceName(query.data_source_id)}</td>
                    <td>
                      <code style={{ fontSize: "11px", color: "var(--text-tertiary)", maxWidth: "200px", display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {query.sql?.substring(0, 50)}...
                      </code>
                    </td>
                    <td>
                      {result && result.status === "success" && (
                        <span style={{ color: "var(--accent-green)", fontSize: "12px" }}>
                          {result.rowCount} rows
                        </span>
                      )}
                      {result && result.status === "error" && (
                        <span style={{ color: "var(--accent-red)", fontSize: "12px" }}>
                          Error
                        </span>
                      )}
                      {result && result.status === "running" && (
                        <span style={{ color: "var(--accent-amber)", fontSize: "12px" }}>
                          Running...
                        </span>
                      )}
                    </td>
                    <td>
                      <div className="action-group">
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => runQuery(query)}
                          disabled={runningId === query.id}
                        >
                          {runningId === query.id ? "Running..." : "Run"}
                        </button>
                        {canEditQuery(user) && (
                          <button className="btn btn-ghost btn-sm" onClick={() => openEditModal(query)}>
                            Edit
                          </button>
                        )}
                        {canDeleteQuery(user) && (
                          <button className="btn btn-danger btn-sm" onClick={() => openDeleteConfirm(query)}>
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Create/Edit Modal */}
      {modalOpen && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content" style={{ maxWidth: "600px" }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: "18px", fontWeight: "600", marginBottom: "20px" }}>
              {editingQuery ? "Edit Query" : "Create New Query"}
            </h2>

            <form onSubmit={saveQuery}>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Query Name</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="My Query"
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Data Source</label>
                  <select
                    className="form-select"
                    value={formData.data_source_id}
                    onChange={(e) => setFormData({ ...formData, data_source_id: e.target.value })}
                    required
                  >
                    <option value="">Select data source...</option>
                    {dataSources.map((ds) => (
                      <option key={ds.id} value={ds.id}>{ds.name} ({ds.engine})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">SQL Query</label>
                <textarea
                  className="sql-editor"
                  value={formData.sql}
                  onChange={(e) => setFormData({ ...formData, sql: e.target.value })}
                  placeholder="SELECT * FROM users WHERE status = 'active'"
                  rows={10}
                  required
                />
              </div>

              {saveError && (
                <div style={{ padding: "12px", background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.2)", borderRadius: "var(--radius-md)", marginBottom: "16px", color: "var(--accent-red)", fontSize: "13px" }}>
                  {saveError}
                </div>
              )}

              <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end", marginTop: "20px" }}>
                <button type="button" className="btn btn-secondary" onClick={closeModal} disabled={saving}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? "Saving..." : editingQuery ? "Save Changes" : "Create Query"}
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
            <h2 style={{ fontSize: "18px", marginBottom: "12px", color: "var(--accent-red)" }}>Delete Query?</h2>
            <p style={{ marginBottom: "16px", color: "var(--text-secondary)" }}>
              Are you sure you want to delete <strong>"{deletingQuery?.name || 'this query'}"</strong>?
              This action cannot be undone.
            </p>
            <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
              <button className="btn btn-secondary" onClick={() => setDeleteConfirmOpen(false)} disabled={deleting}>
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

