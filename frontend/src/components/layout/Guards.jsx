import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

const Splash = () => (
  <div className="grid min-h-dvh place-items-center bg-ink-950" role="status" aria-label="Loading">
    <div className="h-10 w-10 animate-spin rounded-full border-2 border-frost-400 border-t-transparent" />
  </div>
);

export function RequireAuth({ children, admin }) {
  const { user, booting, isAdmin } = useAuth();
  const loc = useLocation();
  if (booting) return <Splash />;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (admin && !isAdmin) return <Navigate to="/dashboard" replace />;
  return children;
}

export function GuestOnly({ children }) {
  const { user, booting } = useAuth();
  if (booting) return <Splash />;
  if (user) return <Navigate to="/dashboard" replace />;
  return children;
}
