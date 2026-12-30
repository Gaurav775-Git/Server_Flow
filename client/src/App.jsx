import Home from "./pages/Home";
import DashboardPage from "./pages/DashboardPage";
import "./index.css";
import Signup from "./pages/Signup";
import Login from "./pages/Login";
import Admin from "./pages/Admin";

import {
  BrowserRouter as Router,
  Navigate,
  Routes,
  Route,
  useLocation,
} from "react-router-dom";
import { useEffect, useState } from "react";

import NewProject from "./pages/NewProject";
import Download from "./pages/Download";
import Maintenance from "./pages/Maintenance";
import { useAuth } from "./utils/AuthContext";
import { getMaintenanceStatus } from "./utils/maintenanceApi";

const ProtectedRoute = ({ children }) => {
  const { loading, isAuth } = useAuth();

  if (loading) {
    return <div className="min-h-screen bg-[#0d1117]" aria-busy="true" />;
  }

  return isAuth ? children : <Navigate to="/login" replace />;
};

const MaintenanceGuard = ({ children }) => {
  const { pathname } = useLocation();
  const [status, setStatus] = useState({
    pathname: null,
    enabled: false,
    error: "",
  });
  const [retry, setRetry] = useState(0);
  const isExempt = pathname === "/" || pathname === "/admin" || pathname === "/maintenance";

  useEffect(() => {
    if (isExempt) return undefined;

    let active = true;
    const checkStatus = async () => {
      try {
        const response = await getMaintenanceStatus();
        if (active) {
          setStatus({ pathname, enabled: response.enabled, error: "" });
        }
      } catch (error) {
        if (active) {
          setStatus({ pathname, enabled: false, error: error.message });
        }
      }
    };

    checkStatus();
    const intervalId = window.setInterval(checkStatus, 15000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [isExempt, pathname, retry]);

  if (isExempt) return children;
  if (status.pathname !== pathname) {
    return <div className="min-h-screen bg-[#07090d]" aria-busy="true" />;
  }
  if (status.error) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#07090d] px-5 text-center text-[#e1e2eb]">
        <div className="max-w-md">
          <h1 className="text-xl font-semibold">Unable to check service status</h1>
          <p className="mt-2 text-sm text-[#929da6]">{status.error}</p>
          <button
            type="button"
            onClick={() => setRetry((current) => current + 1)}
            className="mt-5 rounded-lg border border-[#30363d] px-4 py-2 text-sm hover:border-[#4cd6fb]/50"
          >
            Try again
          </button>
        </div>
      </main>
    );
  }
  if (status.enabled) return <Navigate to="/maintenance" replace />;
  return children;
};

const App = () => {
  return (
    <Router>
      <MaintenanceGuard>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/maintenance" element={<Maintenance />} />
          <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
          <Route path="/playground" element={<ProtectedRoute><NewProject /></ProtectedRoute>} />
          <Route path="/playground/download" element={<ProtectedRoute><Download /></ProtectedRoute>} />

          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/register" element={<Signup />} />
          <Route path="/admin" element={<Admin />} />
        </Routes>
      </MaintenanceGuard>
    </Router>
  );
};

export default App;
