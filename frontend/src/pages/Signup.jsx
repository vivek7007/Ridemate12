import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import { Alert, Field } from "../components/ui";
import { RoleToggle } from "./Login";

const empty = {
  firstName: "", lastName: "", gender: "", phoneNumber: "", email: "", password: "",
  carModel: "", carNumber: "", carColor: "", drivingLicence: "",
};

export default function Signup() {
  const { user, signup } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState("customer");
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError(""); setBusy(true);
    try {
      const payload = { ...form };
      if (role === "customer") ["carModel", "carNumber", "carColor", "drivingLicence"].forEach((k) => delete payload[k]);
      await signup(role, payload);
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <form onSubmit={submit} className="card space-y-5 p-8">
        <div><h1 className="text-2xl font-bold">Create your account</h1><p className="text-sm text-slate-500">Join RideMate in under a minute.</p></div>
        <RoleToggle value={role} onChange={setRole} />
        <Alert>{error}</Alert>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name"><input required className="input" value={form.firstName} onChange={set("firstName")} /></Field>
          <Field label="Last name"><input required className="input" value={form.lastName} onChange={set("lastName")} /></Field>
          <Field label="Gender">
            <select required className="input" value={form.gender} onChange={set("gender")}>
              <option value="">Select…</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option>
            </select>
          </Field>
          <Field label="Phone number"><input required type="tel" className="input" value={form.phoneNumber} onChange={set("phoneNumber")} /></Field>
          <Field label="Email"><input required type="email" autoComplete="email" className="input" value={form.email} onChange={set("email")} /></Field>
          <Field label="Password (min 6 characters)"><input required type="password" minLength={6} autoComplete="new-password" className="input" value={form.password} onChange={set("password")} /></Field>
        </div>

        {role === "driver" && (
          <div className="space-y-4 rounded-xl bg-slate-50 p-4">
            <h2 className="font-semibold">Vehicle details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Car model"><input required className="input" placeholder="Tata Nexon" value={form.carModel} onChange={set("carModel")} /></Field>
              <Field label="Car colour"><input className="input" placeholder="White" value={form.carColor} onChange={set("carColor")} /></Field>
              <Field label="Registration number"><input required className="input" placeholder="MH12AB1234" value={form.carNumber} onChange={set("carNumber")} /></Field>
              <Field label="Driving licence no. (optional)"><input className="input" value={form.drivingLicence} onChange={set("drivingLicence")} /></Field>
            </div>
          </div>
        )}

        <button className="btn-primary w-full" disabled={busy}>{busy ? "Creating account…" : "Sign up"}</button>
        <p className="text-center text-sm text-slate-500">Already have an account? <Link to="/login" className="font-semibold text-brand">Log in</Link></p>
      </form>
    </div>
  );
}
