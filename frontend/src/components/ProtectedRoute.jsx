import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../auth";

// <ProtectedRoute role="driver"> only lets that role in; no role = any signed-in user.
export default function ProtectedRoute({ role, children }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  if (role && user.userType !== role) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h2 className="text-xl font-bold">This page is for {role}s</h2>
        <p className="mt-2 text-slate-600">You're signed in as a {user.userType}. Create a {role} account to use this feature.</p>
        <Link to="/" className="btn-primary mt-6">Back to home</Link>
      </div>
    );
  }
  return children;
}
