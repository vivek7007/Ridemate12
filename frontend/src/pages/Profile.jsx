import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { useAuth } from "../auth";
import { Alert, Avatar, Field, Stars } from "../components/ui";
import { imageToDataUrl } from "../utils";

export default function Profile() {
  const { user, isDriver, updateUser } = useAuth();
  const role = isDriver ? "driver" : "customer";
  const [form, setForm] = useState({
    firstName: user.firstName || "", lastName: user.lastName || "", gender: user.gender || "",
    phoneNumber: user.phoneNumber || "", profilePhoto: user.profilePhoto || "",
    carModel: user.carModel || "", carColor: user.carColor || "", carNumber: user.carNumber || "", drivingLicence: user.drivingLicence || "",
  });
  const [rating, setRating] = useState(null);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);
  const fileRef = useRef();
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  useEffect(() => {
    if (isDriver) api.get(`/profile/driver/${user._id}/rating`).then(setRating).catch(() => {});
  }, [isDriver, user._id]);

  const pickPhoto = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return setMsg({ type: "error", text: "Please choose an image file." });
    setForm({ ...form, profilePhoto: await imageToDataUrl(file) });
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg({ type: "", text: "" });
    try {
      const payload = { ...form };
      if (!isDriver) ["carModel", "carColor", "carNumber", "drivingLicence"].forEach((k) => delete payload[k]);
      const updated = await api.put(`/profile/${role}/${user._id}`, payload);
      updateUser({ ...user, ...updated });
      setMsg({ type: "success", text: "Profile updated." });
    } catch (err) {
      setMsg({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <form onSubmit={submit} className="card space-y-6 p-8">
        <div className="flex items-center gap-5">
          <Avatar person={{ ...user, profilePhoto: form.profilePhoto }} size={80} />
          <div>
            <h1 className="text-2xl font-bold">{user.firstName} {user.lastName}</h1>
            <p className="text-sm text-slate-500">{user.email} • {isDriver ? "Driver" : "Customer"}</p>
            {rating?.count > 0 && <p className="mt-1 flex items-center gap-2 text-sm"><Stars value={rating.average} size={14} /> {rating.average} ({rating.count})</p>}
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={() => fileRef.current.click()} className="btn-outline px-3 py-1 text-xs">Change photo</button>
              {form.profilePhoto && <button type="button" onClick={() => setForm({ ...form, profilePhoto: "" })} className="btn-outline px-3 py-1 text-xs">Remove</button>}
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickPhoto} />
            </div>
          </div>
        </div>

        <Alert type={msg.type === "success" ? "success" : "error"}>{msg.text}</Alert>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name"><input required className="input" value={form.firstName} onChange={set("firstName")} /></Field>
          <Field label="Last name"><input required className="input" value={form.lastName} onChange={set("lastName")} /></Field>
          <Field label="Gender">
            <select required className="input" value={form.gender} onChange={set("gender")}>
              <option value="">Select…</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option>
            </select>
          </Field>
          <Field label="Phone number"><input required className="input" value={form.phoneNumber} onChange={set("phoneNumber")} /></Field>
        </div>

        {isDriver && (
          <div className="space-y-4 rounded-xl bg-slate-50 p-4">
            <h2 className="font-semibold">Vehicle details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Car model"><input required className="input" value={form.carModel} onChange={set("carModel")} /></Field>
              <Field label="Car colour"><input className="input" value={form.carColor} onChange={set("carColor")} /></Field>
              <Field label="Registration number"><input required className="input" value={form.carNumber} onChange={set("carNumber")} /></Field>
              <Field label="Driving licence no."><input className="input" value={form.drivingLicence} onChange={set("drivingLicence")} /></Field>
            </div>
          </div>
        )}
        <button className="btn-primary" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
      </form>
    </div>
  );
}
