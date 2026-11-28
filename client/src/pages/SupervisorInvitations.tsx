import React, { useEffect, useState } from "react";
import { api, ApiError } from "../api";
import { Invitation, ProjectSummary } from "../types";

const formatICT = (dateStr: string) =>
  new Date(dateStr).toLocaleString("en-GB", {
    timeZone: "Asia/Bangkok",
    dateStyle: "medium",
    timeStyle: "short",
  }) + " (ICT)";

const statusStyle: Record<Invitation["status"], React.CSSProperties> = {
  PENDING: { backgroundColor: "#dbeafe", color: "#1e40af" },
  ACCEPTED: { backgroundColor: "#dcfce7", color: "#166534" },
  REVOKED: { backgroundColor: "#f1f5f9", color: "#475569" },
  EXPIRED: { backgroundColor: "#fee2e2", color: "#991b1b" },
};

/**
 * F-09 Supervisor Invitations (FR-04, FR-05): invite a student to one of the Supervisor's Teams, copy the
 * one-time activation link, and revoke pending invitations. The list doubles as an audit log (D-05).
 */
export const SupervisorInvitations: React.FC = () => {
  const [teams, setTeams] = useState<{ id: string; name: string }[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [teamId, setTeamId] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ link: string; email: string; expiresAt: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const load = async () => {
    try {
      setError(null);
      const [projects, invs] = await Promise.all([api.getProjects(), api.getInvitations()]);
      const ts = projects.projects.map((p: ProjectSummary) => ({ id: p.teamId, name: p.teamName }));
      setTeams(ts);
      setTeamId((cur) => cur || ts[0]?.id || "");
      setInvitations(invs.invitations);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load invitations.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreated(null);
    setCopied(false);
    try {
      setSubmitting(true);
      const res = await api.createInvitation({ email, name, teamId });
      setCreated({
        link: `${window.location.origin}${res.activationPath}`,
        email: res.invitation.email,
        expiresAt: res.invitation.expiresAt,
      });
      setName("");
      setEmail("");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create the invitation.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevoke = async (id: string) => {
    if (!window.confirm("Revoke this invitation? Its activation link will stop working.")) return;
    try {
      setError(null);
      await api.revokeInvitation(id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to revoke the invitation.");
    }
  };

  const copyLink = async () => {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  if (loading) {
    return <div className="container"><p>Loading invitations...</p></div>;
  }

  return (
    <div className="container">
      <div className="card">
        <h1 className="title">Invite students</h1>
        <p className="subtitle">
          Students join only through an invitation. Copy the activation link and send it to the student; it works once
          and expires after 48 hours.
        </p>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="card">
        <h2 style={{ fontSize: "1.15rem", fontWeight: 700, marginBottom: "1rem" }}>New invitation</h2>
        {teams.length === 0 ? (
          <div className="alert alert-info">You have no team to invite into yet.</div>
        ) : (
          <form onSubmit={handleInvite}>
            <div className="form-group">
              <label className="form-label" htmlFor="inviteTeam">Team</label>
              <select id="inviteTeam" className="form-input" value={teamId} onChange={(e) => setTeamId(e.target.value)}>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="inviteName">Student name</label>
              <input id="inviteName" className="form-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="inviteEmail">University email</label>
              <input
                id="inviteEmail"
                type="email"
                className="form-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@student.university.ac.th"
                required
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={submitting || !teamId}>
              {submitting ? "Creating..." : "Create invitation"}
            </button>
          </form>
        )}

        {created && (
          <div className="alert alert-success" style={{ marginTop: "1rem" }} data-testid="activation-link">
            <div>
              Invitation created for <strong className="user-text">{created.email}</strong> — expires {formatICT(created.expiresAt)}.
              This link is shown only once:
            </div>
            <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.5rem", flexWrap: "wrap" }}>
              <input className="form-input" readOnly value={created.link} style={{ flex: "1 1 260px" }} aria-label="Activation link" />
              <button type="button" className="btn btn-secondary" onClick={copyLink}>
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="card">
        <h2 style={{ fontSize: "1.15rem", fontWeight: 700, marginBottom: "1rem" }}>Invitations</h2>
        {invitations.length === 0 ? (
          <p className="subtitle">No invitations yet.</p>
        ) : (
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Team</th>
                  <th>Status</th>
                  <th>Expires</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {invitations.map((i) => (
                  <tr key={i.id}>
                    <td className="user-text">
                      {i.name}
                      <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>{i.email}</div>
                    </td>
                    <td className="user-text">{i.teamName}</td>
                    <td>
                      <span className="status-badge" style={statusStyle[i.status]}>{i.status}</span>
                    </td>
                    <td style={{ fontSize: "0.85rem" }}>{formatICT(i.expiresAt)}</td>
                    <td>
                      {i.status === "PENDING" && (
                        <button type="button" className="btn btn-outline" onClick={() => handleRevoke(i.id)}>
                          Revoke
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
    </div>
  );
};
