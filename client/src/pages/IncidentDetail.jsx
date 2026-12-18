import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api, { errorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function IncidentDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [incident, setIncident] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [note, setNote] = useState("");
  const [fixNote, setFixNote] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setError("");
      const res = await api.get(`/incidents/${id}`);
      setIncident(res.data.incident);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function run(fn) {
    setActionError("");
    setBusy(true);
    try {
      await fn();
      await load();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const patch = (body) => run(() => api.patch(`/incidents/${id}`, body));
  const addNote = (e) => {
    e.preventDefault();
    run(async () => {
      await api.post(`/incidents/${id}/notes`, { note });
      setNote("");
    });
  };

  if (loading) return <p className="muted">Loading incident...</p>;
  if (error) return <div className="error">{error}</div>;

  const isAdmin = user.role === "admin";
  const isAssignee = incident.assignee?._id === user.id;
  const canUpdate = isAdmin || isAssignee;
  const resolved = incident.status === "resolved";

  return (
    <div>
      <p>
        <Link to="/incidents">&larr; All incidents</Link>
      </p>

      <div className="card">
        <h2>{incident.title}</h2>
        <div className="row">
          <span className={`badge ${incident.status}`}>{incident.status}</span>
          <span className={`badge ${incident.severity}`}>
            {incident.severity}
          </span>
          <span className="muted">Service: {incident.service?.name}</span>
          <span className="muted">Source: {incident.source}</span>
          <span className="muted">
            Assignee: {incident.assignee?.name || "nobody yet"}
          </span>
        </div>
        <p className="muted">
          Started {new Date(incident.startedAt).toLocaleString()}
        </p>
        {resolved && (
          <p>
            <strong>Fix note:</strong> {incident.fixNote}
          </p>
        )}
      </div>

      {incident.source === "auto" && (
        <div className="card">
          <h3>Suspect deployments</h3>
          <p className="muted">
            Deployed in the 60 minutes before the first failed check. These are
            suspects, not proven causes.
          </p>
          {incident.suspects.length === 0 ? (
            <p>No recent deployment found.</p>
          ) : (
            <ul className="timeline">
              {incident.suspects.map((d, idx) => (
                <li key={d._id}>
                  <strong>{d.commitSha}</strong>
                  {idx === 0 ? " (closest to failure)" : ""}
                  {incident.causeDeployment === d._id && (
                    <span className="badge high"> marked cause</span>
                  )}
                  <div>{d.message || "No message"}</div>
                  <small className="muted">
                    {new Date(d.deployedAt).toLocaleString()}
                    {d.deployedBy?.name ? ` by ${d.deployedBy.name}` : ""}
                  </small>
                  {!resolved &&
                    canUpdate &&
                    incident.causeDeployment !== d._id && (
                      <div>
                        <button
                          disabled={busy}
                          onClick={() => patch({ causeDeployment: d._id })}
                        >
                          Mark as cause
                        </button>
                      </div>
                    )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {actionError && (
        <div className="error" style={{ marginBottom: 16 }}>
          {actionError}
        </div>
      )}

      {!resolved && (
        <div className="card">
          <h3>Actions</h3>
          {!incident.assignee && (
            <button
              disabled={busy}
              onClick={() => patch({ assignee: user.id })}
            >
              Assign to me
            </button>
          )}
          {incident.assignee && !canUpdate && (
            <p className="muted">
              Only {incident.assignee.name} or an admin can change this
              incident.
            </p>
          )}
          {canUpdate && incident.status === "open" && incident.assignee && (
            <button
              disabled={busy}
              onClick={() => patch({ status: "investigating" })}
            >
              Start investigating
            </button>
          )}
          {canUpdate && incident.status === "investigating" && (
            <div className="form">
              <textarea
                rows={3}
                placeholder="Fix note (required to resolve)"
                value={fixNote}
                onChange={(e) => setFixNote(e.target.value)}
              />
              <button
                disabled={busy}
                onClick={() => patch({ status: "resolved", fixNote })}
              >
                Resolve
              </button>
            </div>
          )}
        </div>
      )}

      {!resolved && (
        <div className="card">
          <h3>Add a note</h3>
          <form className="form" onSubmit={addNote}>
            <textarea
              rows={2}
              placeholder="What did you find?"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <button disabled={busy}>Add note</button>
          </form>
        </div>
      )}

      <div className="card">
        <h3>Timeline</h3>
        <ul className="timeline">
          {incident.timeline.map((t, idx) => (
            <li key={idx}>
              <strong>{t.action.replace("_", " ")}</strong>
              {t.user?.name ? ` by ${t.user.name}` : ""}
              <div>{t.note}</div>
              <small className="muted">
                {new Date(t.time).toLocaleString()}
              </small>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
