import { useEffect, useState } from "react";
import api, { errorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function Services() {
  const { user } = useAuth();
  const isAdmin = user.role === "admin";
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", healthUrl: "", repo: "" });
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    try {
      setError("");
      const res = await api.get("/services");
      setServices(res.data.services);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function onAdd(e) {
    e.preventDefault();
    setFormError("");
    setSaving(true);
    try {
      await api.post("/services", form);
      setForm({ name: "", healthUrl: "", repo: "" });
      await load();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(service) {
    if (!window.confirm(`Delete ${service.name}?`)) return;
    try {
      await api.delete(`/services/${service._id}`);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <div>
      <h2>Services</h2>

      {isAdmin && (
        <div className="card">
          <h3>Add service</h3>
          <form className="form" onSubmit={onAdd}>
            <input
              name="name"
              placeholder="Name"
              value={form.name}
              onChange={onChange}
            />
            <input
              name="healthUrl"
              placeholder="Health URL (http://localhost:4000/health)"
              value={form.healthUrl}
              onChange={onChange}
            />
            <input
              name="repo"
              placeholder="GitHub repo (owner/name, optional)"
              value={form.repo}
              onChange={onChange}
            />
            {formError && <div className="error">{formError}</div>}
            <button disabled={saving}>
              {saving ? "Saving..." : "Add service"}
            </button>
          </form>
        </div>
      )}

      <div className="card">
        {loading && <p className="muted">Loading services...</p>}
        {error && <div className="error">{error}</div>}
        {!loading && !error && services.length === 0 && (
          <p className="muted">
            No services yet.
            {isAdmin ? " Add one above." : " Ask an admin to add one."}
          </p>
        )}
        {services.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Health URL</th>
                <th>Repo</th>
                <th>Status</th>
                {isAdmin && <th></th>}
              </tr>
            </thead>
            <tbody>
              {services.map((s) => (
                <tr key={s._id}>
                  <td>{s.name}</td>
                  <td>{s.healthUrl}</td>
                  <td>{s.repo || "-"}</td>
                  <td>
                    <span className={`badge ${s.status}`}>{s.status}</span>
                  </td>
                  {isAdmin && (
                    <td>
                      <button className="danger" onClick={() => onDelete(s)}>
                        Delete
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
