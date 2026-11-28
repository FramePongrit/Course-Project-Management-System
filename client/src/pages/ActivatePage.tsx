import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, ApiError } from "../api";

/** F-10 Student activation (FR-06): public page opened from the Supervisor's copied activation link. */
export const ActivatePage: React.FC = () => {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activatedEmail, setActivatedEmail] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    // Client checks are for UX only; the server re-validates (NFR-08).
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    try {
      setSubmitting(true);
      const res = await api.activate(token, password);
      setActivatedEmail(res.user.email);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Activation failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: 440, margin: "4rem auto", padding: "1.5rem" }}>
      <div className="card">
        <h2 className="title" style={{ textAlign: "center", marginBottom: "0.5rem" }}>
          Activate your student account
        </h2>
        <p className="subtitle" style={{ textAlign: "center", marginBottom: "1.5rem" }}>
          Choose a password to join your team.
        </p>

        {!token ? (
          <div className="alert alert-danger">This activation link is invalid.</div>
        ) : activatedEmail ? (
          <div className="alert alert-success" data-testid="activation-success">
            Account activated for <strong className="user-text">{activatedEmail}</strong> — you can now{" "}
            <Link to="/login">log in</Link>.
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            {error && <div className="alert alert-danger">{error}</div>}
            <div className="form-group">
              <label className="form-label" htmlFor="password">
                Password (at least 8 characters)
              </label>
              <input
                id="password"
                type="password"
                className="form-input"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="confirm">
                Confirm password
              </label>
              <input
                id="confirm"
                type="password"
                className="form-input"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: "100%" }} disabled={submitting}>
              {submitting ? "Activating..." : "Activate account"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
