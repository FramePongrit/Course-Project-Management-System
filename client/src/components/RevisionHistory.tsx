import React, { useEffect, useState } from "react";
import { api, ApiError } from "../api";
import { SubmissionRevision } from "../types";
import { LateBadge } from "./LateBadge";

const formatICT = (dateStr: string) =>
  new Date(dateStr).toLocaleString("en-GB", {
    timeZone: "Asia/Bangkok",
    dateStyle: "medium",
    timeStyle: "short",
  }) + " (ICT)";

/** F-14 (FR-17): immutable numbered revision history of a Team's Submission, newest first. */
export const RevisionHistory: React.FC<{ milestoneId: string; refreshKey?: unknown }> = ({ milestoneId, refreshKey }) => {
  const [revisions, setRevisions] = useState<SubmissionRevision[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    api
      .getRevisions(milestoneId)
      .then((res) => !cancelled && setRevisions(res.revisions))
      .catch((err) => !cancelled && setError(err instanceof ApiError ? err.message : "Failed to load revisions."));
    return () => {
      cancelled = true;
    };
  }, [milestoneId, refreshKey]);

  return (
    <div className="card" data-testid="revision-history">
      <h2 style={{ fontSize: "1.15rem", fontWeight: 700, marginBottom: "0.75rem" }}>Revision history</h2>
      {error ? (
        <div className="alert alert-danger">{error}</div>
      ) : revisions === null ? (
        <p className="subtitle">Loading revisions...</p>
      ) : revisions.length === 0 ? (
        <p className="subtitle">No revisions yet.</p>
      ) : (
        <ol style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "0.75rem" }}>
          {revisions.map((r) => (
            <li
              key={r.id}
              style={{
                borderLeft: `4px solid ${r.current ? "var(--primary)" : "var(--border)"}`,
                paddingLeft: "0.75rem",
              }}
            >
              <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
                <strong>#{r.revisionNumber}</strong>
                <span className="user-text">{r.title}</span>
                {r.current && (
                  <span
                    className="revision-current"
                    style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--primary)", border: "1px solid var(--primary)", borderRadius: "999px", padding: "0.05rem 0.5rem" }}
                  >
                    Current
                  </span>
                )}
                {r.late && <LateBadge />}
              </div>
              <div className="user-text" style={{ fontSize: "0.85rem" }}>
                <a href={r.link} target="_blank" rel="noopener noreferrer">
                  {r.link}
                </a>
              </div>
              <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                Saved by {r.authoredByName} at {formatICT(r.authoredAt)}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
};
