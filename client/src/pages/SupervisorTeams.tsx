import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../api";
import { TeamSummary } from "../types";

/**
 * F-11 Team creation & listing (FR-07, FR-10, BR-13) + F-12 attach Project to project-less Team.
 */
export const SupervisorTeams: React.FC = () => {
  const [teams, setTeams] = useState<TeamSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create team form
  const [teamName, setTeamName] = useState("");
  const [creatingTeam, setCreatingTeam] = useState(false);
  const [teamSuccess, setTeamSuccess] = useState<string | null>(null);
  const [teamError, setTeamError] = useState<string | null>(null);

  // Attach project to an existing project-less team (F-12)
  const [attachTeamId, setAttachTeamId] = useState<string | null>(null);
  const [projName, setProjName] = useState("");
  const [projDesc, setProjDesc] = useState("");
  const [attaching, setAttaching] = useState(false);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const loadTeams = async () => {
    try {
      setError(null);
      const res = await api.getTeams();
      setTeams(res.teams);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load teams.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTeams();
  }, []);

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    setTeamError(null);
    setTeamSuccess(null);
    try {
      setCreatingTeam(true);
      const res = await api.createTeam(teamName);
      setTeamSuccess(`Team "${res.team.name}" created.`);
      setTeamName("");
      await loadTeams();
    } catch (err) {
      setTeamError(err instanceof ApiError ? err.message : "Failed to create team.");
    } finally {
      setCreatingTeam(false);
    }
  };

  const handleAttachProject = async (e: React.FormEvent, teamId: string) => {
    e.preventDefault();
    setAttachError(null);
    try {
      setAttaching(true);
      await api.createProject({ name: projName, description: projDesc, teamId });
      setAttachTeamId(null);
      setProjName("");
      setProjDesc("");
      await loadTeams();
    } catch (err) {
      setAttachError(err instanceof ApiError ? err.message : "Failed to create project.");
    } finally {
      setAttaching(false);
    }
  };

  const handleRemoveMember = async (membershipId: string, memberName: string) => {
    if (!window.confirm(`Remove ${memberName} from this team?`)) return;
    setError(null);
    try {
      setRemovingId(membershipId);
      await api.removeMembership(membershipId);
      await loadTeams();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to remove member.");
    } finally {
      setRemovingId(null);
    }
  };

  if (loading) {
    return (
      <div className="container">
        <p>Loading teams...</p>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="card">
        <div className="card-header">
          <div>
            <h1 className="title">Teams</h1>
            <p className="subtitle">Manage your supervised teams, memberships, and project assignments.</p>
          </div>
          <Link to="/invitations" className="btn btn-outline" style={{ fontSize: "0.85rem" }}>
            Invite students &rarr;
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="card">
        <h2 style={{ fontSize: "1.15rem", fontWeight: 700, marginBottom: "1rem" }}>Create team</h2>
        {teamError && <div className="alert alert-danger">{teamError}</div>}
        {teamSuccess && <div className="alert alert-success">{teamSuccess}</div>}
        <form onSubmit={handleCreateTeam} style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "flex-end" }}>
          <div className="form-group" style={{ flex: "1 1 240px", marginBottom: 0 }}>
            <label className="form-label" htmlFor="newTeamName">
              Team name
            </label>
            <input
              id="newTeamName"
              type="text"
              className="form-input"
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="e.g. Team Gamma"
              maxLength={100}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={creatingTeam}>
            {creatingTeam ? "Creating..." : "Create team"}
          </button>
        </form>
      </div>

      {teams.length === 0 ? (
        <div className="card">
          <p className="subtitle">You have no teams yet.</p>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "1rem" }}>
          {teams.map((t) => (
            <div key={t.id} className="card" style={{ marginBottom: 0 }}>
              <div className="card-header" style={{ flexWrap: "wrap", gap: "0.75rem" }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                    <h2 className="user-text" style={{ fontSize: "1.2rem", fontWeight: 700 }}>
                      {t.name}
                    </h2>
                    {t.locked && (
                      <span
                        className="status-badge"
                        style={{ backgroundColor: "#fef3c7", color: "#92400e", border: "1px solid #fde68a" }}
                      >
                        Locked
                      </span>
                    )}
                  </div>
                  <p className="subtitle user-text" style={{ marginTop: "0.25rem" }}>
                    {t.project ? (
                      <>
                        Project: <Link to={`/projects/${t.project.id}`}>{t.project.name}</Link>
                      </>
                    ) : (
                      "No project yet"
                    )}
                  </p>
                </div>

                {!t.project && attachTeamId !== t.id && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ fontSize: "0.85rem" }}
                    onClick={() => {
                      setAttachTeamId(t.id);
                      setAttachError(null);
                      setProjName("");
                      setProjDesc("");
                    }}
                  >
                    Create project for this team
                  </button>
                )}
              </div>

              {attachTeamId === t.id && (
                <form
                  onSubmit={(e) => handleAttachProject(e, t.id)}
                  style={{
                    backgroundColor: "#f8fafc",
                    border: "1px solid var(--border)",
                    borderRadius: "6px",
                    padding: "1rem",
                    marginBottom: "1rem",
                  }}
                >
                  <h3 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "0.75rem" }}>
                    Create project for {t.name}
                  </h3>
                  {attachError && <div className="alert alert-danger">{attachError}</div>}
                  <div className="form-group">
                    <label className="form-label" htmlFor={`projName-${t.id}`}>
                      Project name
                    </label>
                    <input
                      id={`projName-${t.id}`}
                      type="text"
                      className="form-input"
                      value={projName}
                      onChange={(e) => setProjName(e.target.value)}
                      maxLength={200}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor={`projDesc-${t.id}`}>
                      Description
                    </label>
                    <textarea
                      id={`projDesc-${t.id}`}
                      rows={2}
                      className="form-textarea"
                      value={projDesc}
                      onChange={(e) => setProjDesc(e.target.value)}
                      maxLength={2000}
                    />
                  </div>
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <button type="submit" className="btn btn-primary" disabled={attaching}>
                      {attaching ? "Creating..." : "Create project"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => setAttachTeamId(null)}
                      disabled={attaching}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {t.members.length === 0 ? (
                <p className="subtitle" style={{ fontSize: "0.9rem" }}>
                  No members yet. Use Invitations to add students.
                </p>
              ) : (
                <div className="table-scroll">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Member</th>
                        <th>Email</th>
                        <th>Student ID</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {t.members.map((m) => (
                        <tr key={m.membershipId}>
                          <td className="user-text">{m.name}</td>
                          <td className="user-text">{m.email}</td>
                          <td>{m.studentId || "—"}</td>
                          <td>
                            {t.locked ? (
                              <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                                Locked — the team has submitted
                              </span>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-outline"
                                style={{ padding: "0.25rem 0.65rem", fontSize: "0.8rem", color: "var(--danger)" }}
                                disabled={removingId === m.membershipId}
                                onClick={() => handleRemoveMember(m.membershipId, m.name)}
                              >
                                {removingId === m.membershipId ? "Removing..." : "Remove"}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
