import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import { Alert, Field } from "../components/ui";

export function RoleToggle({ value, onChange }) {
  return (
    <div className="grid grid-cols-2 rounded-full bg-slate-100 p-1 text-sm font-semibold">
      {[["customer", "I'm a passenger"], ["driver", "I'm a driver"]].map(([v, label]) => (
        <button key={v} type="button" onClick={() => onChange(v)}
          className={`rounded-full py-2 transition ${value === v ? "bg-white text-brand shadow" : "text-slate-500"}`}>{label}</button>
      ))}
    </div>
  );
}

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [role, setRole] = useState("customer");
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError(""); setBusy(true);
    try {
      await login(form.email, form.password, role);
      navigate(location.state?.from?.pathname ? location.state.from.pathname + (location.state.from.search || "") : "/", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <form onSubmit={submit} className="card space-y-5 p-8">
        <div><h1 className="text-2xl font-bold">Welcome back</h1><p className="text-sm text-slate-500">Log in to find or offer rides.</p></div>
        <RoleToggle value={role} onChange={setRole} />
        <Alert>{error}</Alert>
        <Field label="Email"><input type="email" required autoComplete="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
        <Field label="Password"><input type="password" required autoComplete="current-password" className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
        <p className="text-center text-sm text-slate-500">New to RideMate? <Link to="/signup" className="font-semibold text-brand">Create an account</Link></p>
      </form>
    </div>
  );
}
