import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { errorMessage } from "../api/client";

function Stat({ label, value, color }) {
  return (
    <div className="card" style={{ flex: "1 1 160px", textAlign: "center" }}>
      <div style={{ fontSize: 32, fontWeight: 700, color }}>{value}</div>
      <div className="muted">{label}</div>
    </div>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      api.get("/stats"),
      api.get("/incidents", { params: { active: "true", limit: 5 } }),
    ])
      .then(([s, i]) => {
        setStats(s.data);
        setRecent(i.data.incidents);
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p className="muted">Loading dashboard...</p>;
  if (error) return <div className="error">{error}</div>;

  const { services, incidents, avgResolutionMinutes } = stats;

  return (
    <div>
      <h2>Dashboard</h2>

      <h3>Services</h3>
      <div className="row">
        <Stat label="Total" value={services.total} />
        <Stat label="Up" value={services.up} color="#16a34a" />
        <Stat label="Down" value={services.down} color="#dc2626" />
        <Stat label="Unknown" value={services.unknown} color="#6b7280" />
      </div>

      <h3>Incidents</h3>
      <div className="row">
        <Stat
          label="Active now"
          value={incidents.active}
          color={incidents.active ? "#dc2626" : "#16a34a"}
        />
        <Stat label="Open" value={incidents.open} color="#d97706" />
        <Stat
          label="Investigating"
          value={incidents.investigating}
          color="#2563eb"
        />
        <Stat label="Resolved" value={incidents.resolved} color="#16a34a" />
        <Stat label="Last 24 hours" value={incidents.last24h} />
        <Stat
          label="Avg resolution (min)"
          value={avgResolutionMinutes === null ? "-" : avgResolutionMinutes}
        />
      </div>

      <div className="card">
        <h3>Active incidents</h3>
        {recent.length === 0 ? (
          <p className="muted">No active incidents. All clear.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Title</th>
                <th>Service</th>
                <th>Status</th>
                <th>Source</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((i) => (
                <tr key={i._id}>
                  <td>
                    <Link to={`/incidents/${i._id}`}>{i.title}</Link>
                  </td>
                  <td>{i.service?.name}</td>
                  <td>
                    <span className={`badge ${i.status}`}>{i.status}</span>
                  </td>
                  <td>{i.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
