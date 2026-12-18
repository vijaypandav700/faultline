import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { errorMessage } from "../api/client";

export default function Incidents() {
  const [incidents, setIncidents] = useState([]);
  const [services, setServices] = useState([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    service: "",
    title: "",
    severity: "medium",
  });
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    try {
      setError("");
      const res = await api.get("/incidents", {
        params: status ? { status } : {},
      });
      setIncidents(res.data.incidents);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    api
      .get("/services")
      .then((res) => setServices(res.data.services))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [status]);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function onCreate(e) {
    e.preventDefault();
    setFormError("");
    setSaving(true);
    try {
      await api.post("/incidents", {
        ...form,
        service: form.service || services[0]?._id,
      });
      setForm({ ...form, title: "" });
      await load();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <h2>Incidents</h2>

      <div className="card">
        <h3>Open an incident</h3>
        <form className="form" onSubmit={onCreate}>
          <select name="service" value={form.service} onChange={onChange}>
            {services.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </select>
          <input
            name="title"
            placeholder="What is wrong?"
            value={form.title}
            onChange={onChange}
          />
          <select name="severity" value={form.severity} onChange={onChange}>
            <option value="low">low</option>
            <option value="medium">medium</option>
            <option value="high">high</option>
            <option value="critical">critical</option>
          </select>
          {formError && <div className="error">{formError}</div>}
          <button disabled={saving || services.length === 0}>
            {saving ? "Saving..." : "Open incident"}
          </button>
        </form>
      </div>

      <div className="card">
        <div className="row" style={{ marginBottom: 12 }}>
          <label>Status:</label>
          <select
            value={status}
            onChange={(e) => {
              setLoading(true);
              setStatus(e.target.value);
            }}
          >
            <option value="">all</option>
            <option value="open">open</option>
            <option value="investigating">investigating</option>
            <option value="resolved">resolved</option>
          </select>
        </div>

        {loading && <p className="muted">Loading incidents...</p>}
        {error && <div className="error">{error}</div>}
        {!loading && !error && incidents.length === 0 && (
          <p className="muted">No incidents found.</p>
        )}
        {incidents.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>Title</th>
                <th>Service</th>
                <th>Severity</th>
                <th>Status</th>
                <th>Source</th>
                <th>Started</th>
              </tr>
            </thead>
            <tbody>
              {incidents.map((i) => (
                <tr key={i._id}>
                  <td>
                    <Link to={`/incidents/${i._id}`}>{i.title}</Link>
                  </td>
                  <td>{i.service?.name}</td>
                  <td>
                    <span className={`badge ${i.severity}`}>{i.severity}</span>
                  </td>
                  <td>
                    <span className={`badge ${i.status}`}>{i.status}</span>
                  </td>
                  <td>{i.source}</td>
                  <td>{new Date(i.startedAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
