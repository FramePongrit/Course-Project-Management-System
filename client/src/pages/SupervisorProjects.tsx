import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../api";
import { ProjectSummary } from "../types";

export const SupervisorProjects: React.FC = () => {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // New Project + Team form (F-12)
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [teamName, setTeamName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);

  const loadProjects = async () => {
    try {
      setError(null);
      const res = await api.getProjects();
      setProjects(res.projects);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Failed to load assigned projects.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjects();
  }, []);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreateSuccess(null);
    try {
      setCreating(true);
      const res = await api.createProject({ name, description, teamName });
      setCreateSuccess(`Project "${res.project.name}" created with team "${res.project.teamName}".`);
      setName("");
      setDescription("");
      setTeamName("");
      await loadProjects();
    } catch (err) {
      setCreateError(err instanceof ApiError ? err.message : "Failed to create project.");
    } finally {
      setCreating(false);
    }
  };

  if (loading) {
    return <div className="container"><p>Loading assigned projects...</p></div>;
  }

  if (error) {
    return (
      <div className="container">
        <div className="alert alert-danger">{error}</div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="card">
        <h1 className="title">Assigned Projects</h1>
        <p className="subtitle">Supervised student teams and milestone tracking.</p>
      </div>

      <div className="card">
        <h2 style={{ fontSize: "1.15rem", fontWeight: 700, marginBottom: "1rem" }}>New project</h2>
        {createError && <div className="alert alert-danger">{createError}</div>}
        {createSuccess && <div className="alert alert-success">{createSuccess}</div>}
        <form onSubmit={handleCreateProject}>
          <div className="form-group">
            <label className="form-label" htmlFor="newProjName">Project name</label>
            <input
              id="newProjName"
              type="text"
              className="form-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Smart Library Booking System"
              maxLength={200}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="newProjTeam">New team name</label>
            <input
              id="newProjTeam"
              type="text"
              className="form-input"
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="e.g. Team Delta"
              maxLength={100}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="newProjDesc">Description</label>
            <textarea
              id="newProjDesc"
              rows={2}
              className="form-textarea"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief project summary..."
              maxLength={2000}
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={creating}>
            {creating ? "Creating..." : "Create project"}
          </button>
        </form>
      </div>

      {projects.length === 0 ? (
        <div className="card">
          <p className="subtitle">No projects currently assigned to you.</p>
        </div>
      ) : (
        <div style={{ display: "grid", gap: "1rem" }}>
          {projects.map((p) => (
            <div key={p.id} className="card" style={{ marginBottom: 0 }}>
              <div className="card-header">
                <div>
                  <h2 className="user-text" style={{ fontSize: "1.25rem", fontWeight: 700 }}>{p.name}</h2>
                  <p className="subtitle">Team: {p.teamName}</p>
                </div>
                <Link to={`/projects/${p.id}`} className="btn btn-primary" style={{ fontSize: "0.85rem" }}>
                  View Project &rarr;
                </Link>
              </div>
              <p className="user-text" style={{ color: "var(--text-muted)", fontSize: "0.95rem" }}>{p.description}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

