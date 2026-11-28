import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../api";
import { BoardOptions, BoardRow } from "../types";
import { StatusBadge } from "../components/StatusBadge";
import { LateBadge } from "../components/LateBadge";

const formatICT = (dateStr: string) =>
  new Date(dateStr).toLocaleString("en-GB", {
    timeZone: "Asia/Bangkok",
    dateStyle: "medium",
    timeStyle: "short",
  }) + " (ICT)";

/**
 * F-16 Supervisor Progress Board (FR-22, BR-16, BR-17, BR-22) — Sprint 3 workflow for D2.
 */
export const SupervisorBoard: React.FC = () => {
  const [rows, setRows] = useState<BoardRow[]>([]);
  const [options, setOptions] = useState<BoardOptions>({ projects: [], teams: [], statuses: [] });
  const [projectId, setProjectId] = useState("");
  const [teamId, setTeamId] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        setLoading(true);
        setError(null);
        const res = await api.getBoard({
          projectId: projectId || undefined,
          teamId: teamId || undefined,
          status: status || undefined,
        });
        if (!cancelled) {
          setRows(res.rows);
          setOptions(res.options);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : "Failed to load progress board.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [projectId, teamId, status]);

  return (
    <div className="container">
      <div className="card">
        <h1 className="title">Progress Board</h1>
        <p className="subtitle">Cross-project milestone status across all your supervised teams.</p>
      </div>

      <div className="card">
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "1rem",
          }}
        >
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="boardProject">
              Project
            </label>
            <select
              id="boardProject"
              className="form-input"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
            >
              <option value="">All</option>
              {options.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="boardTeam">
              Team
            </label>
            <select
              id="boardTeam"
              className="form-input"
              value={teamId}
              onChange={(e) => setTeamId(e.target.value)}
            >
              <option value="">All</option>
              {options.teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="boardStatus">
              Status
            </label>
            <select
              id="boardStatus"
              className="form-input"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All</option>
              {options.statuses.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="card">
        {loading ? (
          <p>Loading board...</p>
        ) : rows.length === 0 ? (
          <p className="subtitle">No milestones match these filters.</p>
        ) : (
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Team</th>
                  <th>Milestone</th>
                  <th>Deadline</th>
                  <th>Status</th>
                  <th>Late</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.milestoneId}>
                    <td className="user-text">
                      <Link to={`/projects/${r.projectId}`}>{r.projectName}</Link>
                    </td>
                    <td className="user-text">{r.teamName}</td>
                    <td className="user-text">
                      <Link to={`/supervisor/milestones/${r.milestoneId}`}>
                        <strong>{r.milestoneName}</strong>
                      </Link>
                    </td>
                    <td>
                      <div>{formatICT(r.deadline)}</div>
                      {(r.gracePeriodHours ?? 0) > 0 && (
                        <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "0.2rem" }}>
                          Cutoff (+{r.gracePeriodHours}h): {formatICT(r.submissionCutoff)}
                        </div>
                      )}
                    </td>
                    <td>
                      <StatusBadge status={r.status} />
                    </td>
                    <td>{r.late ? <LateBadge /> : <span style={{ color: "var(--text-muted)" }}>—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
