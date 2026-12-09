import React, { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { api, ApiError } from "../api";
import { Milestone } from "../types";
import { StatusBadge } from "../components/StatusBadge";
import { RevisionHistory } from "../components/RevisionHistory";
import { LateBadge } from "../components/LateBadge";

/** ISO instant -> value for <input type="datetime-local"> in the browser's local time. */
function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const SupervisorMilestoneDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [milestone, setMilestone] = useState<Milestone | null>(null);
  const [feedbackText, setFeedbackText] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const navigate = useNavigate();

  // F-15: edit / delete while the milestone is unlocked (no Submission yet, BR-08)
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editDeadline, setEditDeadline] = useState("");
  const [editGrace, setEditGrace] = useState("0");
  const [saving, setSaving] = useState(false);
  const [manageError, setManageError] = useState<string | null>(null);

  const loadMilestone = async () => {
    if (!id) return;
    try {
      setLoading(true);
      setError(null);
      const res = await api.getMilestone(id);
      setMilestone(res.milestone);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Failed to load milestone.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMilestone();
  }, [id]);

  const handleRecordFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;

    setError(null);
    setSuccess(null);
    setSubmitting(true);

    try {
      await api.recordFeedback(id, feedbackText);
      setSuccess("Feedback recorded successfully! The milestone is now marked as Completed.");
      setFeedbackText("");
      await loadMilestone();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Failed to record feedback.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = () => {
    if (!milestone) return;
    setEditName(milestone.name);
    setEditDescription(milestone.description);
    setEditDeadline(toLocalInput(milestone.deadline));
    setEditGrace(String(milestone.gracePeriodHours ?? 0));
    setManageError(null);
    setSuccess(null);
    setEditing(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !milestone) return;
    // Send only the fields that changed: an unchanged past deadline must not be re-validated (BR-03).
    const changes: { name?: string; description?: string; deadline?: string; gracePeriodHours?: number } = {};
    if (editName.trim() !== milestone.name) changes.name = editName.trim();
    if (editDescription !== milestone.description) changes.description = editDescription;
    if (editDeadline && editDeadline !== toLocalInput(milestone.deadline)) {
      changes.deadline = new Date(editDeadline).toISOString();
    }
    const grace = editGrace.trim() === "" ? 0 : Number(editGrace);
    if (grace !== (milestone.gracePeriodHours ?? 0)) changes.gracePeriodHours = grace;
    if (Object.keys(changes).length === 0) {
      setEditing(false);
      return;
    }

    setSaving(true);
    setManageError(null);
    try {
      const res = await api.updateMilestone(id, changes);
      setMilestone(res.milestone);
      setEditing(false);
      setSuccess("Milestone updated.");
    } catch (err) {
      setManageError(err instanceof ApiError ? err.message : "Failed to update milestone.");
      if (err instanceof ApiError && err.code === "MILESTONE_LOCKED") {
        setEditing(false);
        await loadMilestone();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!id || !milestone) return;
    if (!window.confirm(`Delete milestone "${milestone.name}"? This cannot be undone.`)) return;
    setSaving(true);
    setManageError(null);
    try {
      await api.deleteMilestone(id);
      navigate(`/projects/${milestone.projectId}`);
    } catch (err) {
      setManageError(err instanceof ApiError ? err.message : "Failed to delete milestone.");
      if (err instanceof ApiError && err.code === "MILESTONE_LOCKED") await loadMilestone();
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="container"><p>Loading milestone details...</p></div>;
  }

  if (error && !milestone) {
    return (
      <div className="container">
        <div className="alert alert-danger">{error}</div>
        <Link to="/projects" className="btn btn-secondary">
          &larr; Back to Projects
        </Link>
      </div>
    );
  }

  if (!milestone) return null;

  const formatICT = (dateStr: string) => {
    const d = new Date(dateStr);
    return (
      d.toLocaleString("en-GB", {
        timeZone: "Asia/Bangkok",
        dateStyle: "medium",
        timeStyle: "short",
      }) + " (ICT)"
    );
  };

  return (
    <div className="container">
      <div style={{ marginBottom: "1rem" }}>
        <Link to={`/projects/${milestone.projectId}`} className="btn btn-outline" style={{ fontSize: "0.85rem" }}>
          &larr; Back to Project
        </Link>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h1 className="title user-text">{milestone.name}</h1>
            <p className="subtitle">Deadline: {formatICT(milestone.deadline)}</p>
            {(milestone.gracePeriodHours ?? 0) > 0 && (
              <p className="subtitle">
                Submission cutoff (+{milestone.gracePeriodHours}h):{" "}
                {formatICT(milestone.submissionCutoff ?? milestone.deadline)}
              </p>
            )}
          </div>
          <div>
            <StatusBadge status={milestone.status} />
          </div>
        </div>
        <p className="user-text">{milestone.description}</p>

        {/* F-15 / BR-08: manage while no Submission exists */}
        <div style={{ marginTop: "1rem", borderTop: "1px solid var(--border)", paddingTop: "1rem" }}>
          {manageError && <div className="alert alert-danger">{manageError}</div>}
          {milestone.submission ? (
            <p className="subtitle" data-testid="milestone-locked">
              Locked — the team has submitted, so this milestone can no longer be edited or deleted.
            </p>
          ) : editing ? (
            <form onSubmit={handleSaveEdit} aria-label="Edit milestone">
              <div className="form-group">
                <label className="form-label" htmlFor="editName">Name</label>
                <input id="editName" className="form-input" value={editName} maxLength={200} required
                  onChange={(e) => setEditName(e.target.value)} disabled={saving} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="editDescription">Description</label>
                <textarea id="editDescription" className="form-textarea" rows={3} value={editDescription}
                  maxLength={2000} onChange={(e) => setEditDescription(e.target.value)} disabled={saving} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="editDeadline">Deadline (your local time)</label>
                <input id="editDeadline" type="datetime-local" className="form-input" value={editDeadline} required
                  onChange={(e) => setEditDeadline(e.target.value)} disabled={saving} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="editGrace">Grace period (hours, 0–72)</label>
                <input id="editGrace" type="number" min={0} max={72} step={1} className="form-input" value={editGrace}
                  onChange={(e) => setEditGrace(e.target.value)} disabled={saving} />
              </div>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                <button type="submit" className="btn btn-primary" disabled={saving || !editName.trim()}>
                  {saving ? "Saving..." : "Save changes"}
                </button>
                <button type="button" className="btn btn-secondary" disabled={saving} onClick={() => setEditing(false)}>
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              <button type="button" className="btn btn-outline" onClick={startEdit} disabled={saving}>
                Edit milestone
              </button>
              <button type="button" className="btn btn-danger" onClick={handleDelete} disabled={saving}>
                Delete milestone
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Student Submission (Read-only for Supervisor) */}
      <div className="card">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.5rem",
            flexWrap: "wrap",
            marginBottom: "1rem",
          }}
        >
          <h2 style={{ fontSize: "1.25rem", fontWeight: 700 }}>
            Student Submission (Read-Only)
          </h2>
          {(milestone.submission?.late ?? false) && <LateBadge />}
        </div>

        {!milestone.submission ? (
          <div className="alert alert-info">
            {milestone.status === "Missed"
              ? "This milestone has passed its submission cutoff with no submission (Missed)."
              : "No submission has been uploaded by the student team yet."}
          </div>
        ) : (
          <div>
            <div style={{ marginBottom: "0.75rem" }}>
              <span className="form-label">Submission Title:</span>
              <p className="user-text" style={{ fontSize: "1.05rem", fontWeight: 600 }}>{milestone.submission.title}</p>
            </div>

            <div style={{ marginBottom: "0.75rem" }}>
              <span className="form-label">Description:</span>
              <p className="user-text" style={{ whiteSpace: "pre-wrap" }}>{milestone.submission.description || "(No description provided)"}</p>
            </div>

            <div style={{ marginBottom: "0.75rem" }}>
              <span className="form-label">Artifact Link:</span>
              <p>
                <a
                  href={milestone.submission.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ wordBreak: "break-all" }}
                >
                  {milestone.submission.link} {"↗"}
                </a>
              </p>
            </div>

            <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "1rem" }}>
              Last saved: {formatICT(milestone.submission.lastUpdatedAt)}
            </div>
          </div>
        )}
      </div>

      {/* Supervisor Feedback Section */}
      <div className="card">
        <h2 style={{ fontSize: "1.25rem", fontWeight: 700, marginBottom: "1rem" }}>
          Supervisor Feedback (F-06)
        </h2>

        {error && <div className="alert alert-danger">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}

        {milestone.feedback ? (
          <div style={{ borderLeft: "4px solid var(--success)", paddingLeft: "1rem" }}>
            <div className="alert alert-success" style={{ marginBottom: "0.75rem" }}>
              Feedback is immutable and has been recorded. The submission is now frozen (BR-20).
            </div>
            <p className="user-text" style={{ whiteSpace: "pre-wrap", fontSize: "1rem" }}>{milestone.feedback.text}</p>
            <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "0.75rem" }}>
              Recorded at: {formatICT(milestone.feedback.recordedAt)}
              {milestone.feedback.revisionNumber != null && <> · Feedback on revision #{milestone.feedback.revisionNumber}</>}
            </div>
          </div>
        ) : !milestone.submission ? (
          <div className="alert alert-info">
            Feedback cannot be recorded until a submission exists (BR-05).
          </div>
        ) : (
          <form onSubmit={handleRecordFeedback}>
            <div className="form-group">
              <label className="form-label" htmlFor="feedbackText">
                Feedback Comments (Immutable once recorded - BR-06)
              </label>
              <textarea
                id="feedbackText"
                rows={5}
                className="form-textarea"
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                placeholder="Enter detailed feedback and evaluation for the student team..."
                maxLength={4000}
                required
                disabled={submitting}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting || !feedbackText.trim()}
            >
              {submitting ? "Recording Feedback..." : "Record Feedback (Final)"}
            </button>
          </form>
        )}
      </div>

      <RevisionHistory milestoneId={milestone.id} refreshKey={milestone.submission?.lastUpdatedAt} />
    </div>
  );
};

