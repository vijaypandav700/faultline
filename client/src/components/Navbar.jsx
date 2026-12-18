import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function onLogout() {
    logout();
    navigate("/login");
  }

  return (
    <nav className="nav">
      <div>
        <strong>FaultLine</strong>
        {user && (
          <Link to="/dashboard" style={{ marginLeft: 24 }}>
            Dashboard
          </Link>
        )}
        {user && <Link to="/services">Services</Link>}
        {user && (
          <Link to="/incidents" style={{ marginLeft: 0 }}>
            Incidents
          </Link>
        )}
      </div>
      {user && (
        <div>
          {user.name} ({user.role}) <button onClick={onLogout}>Logout</button>
        </div>
      )}
    </nav>
  );
}
