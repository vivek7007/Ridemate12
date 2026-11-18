import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { Alert, Field } from "../components/ui";
import PlaceInput from "../components/PlaceInput";
import RouteMap from "../components/RouteMap";
import { addMinutesLocal, fmtDuration, inr, localDateTimeValue, minutesBetween, suggestPrice } from "../utils";

export default function OfferRide() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    from: "", to: "", departure: localDateTimeValue(120), arrival: localDateTimeValue(300), seats: 3, price: "", ac: false,
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [coords, setCoords] = useState({ from: null, to: null });
  const [route, setRoute] = useState(null); // { distanceKm, durationMin } from the map
  const arrivalTouched = useRef(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  const hasCar = user.carModel && user.carNumber;

  // The route changed -> forget the old distance until the map reports the new one
  useEffect(() => { setRoute(null); }, [coords.from?.lat, coords.from?.lng, coords.to?.lat, coords.to?.lng]);

  // Keep arrival = departure + driving time, until the driver edits arrival by hand
  useEffect(() => {
    if (route && !arrivalTouched.current) setForm((f) => ({ ...f, arrival: addMinutesLocal(f.departure, route.durationMin) }));
  }, [route, form.departure]);

  const suggested = route ? suggestPrice(route.distanceKm) : null;

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (new Date(form.arrival) <= new Date(form.departure)) return setError("Arrival must be after departure.");
    setBusy(true);
    try {
      await api.post("/rides/publish", {
        route: {
          from: form.from, to: form.to,
          ...(coords.from && coords.to ? { fromCoords: coords.from, toCoords: coords.to } : {}),
        },
        ...(route ? { distanceKm: route.distanceKm } : {}),
        departureTime: new Date(form.departure).toISOString(),
        arrivalTime: new Date(form.arrival).toISOString(),
        duration: minutesBetween(form.departure, form.arrival),
        seatsLeft: Number(form.seats),
        price: Number(form.price),
        ac: form.ac,
      });
      navigate("/my-rides", { state: { notice: "Your ride is published!" } });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <form onSubmit={submit} className="card space-y-5 p-8">
        <div><h1 className="text-2xl font-bold">Offer a ride</h1><p className="text-sm text-slate-500">Share your empty seats and split the cost.</p></div>

        {!hasCar && <Alert>Add your vehicle details in your <Link to="/profile" className="font-semibold underline">profile</Link> before publishing a ride.</Alert>}
        <Alert>{error}</Alert>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Leaving from"><PlaceInput required placeholder="Swargate, Pune" value={form.from} onChange={(text, c) => { setForm((f) => ({ ...f, from: text })); setCoords((x) => ({ ...x, from: c })); }} /></Field>
          <Field label="Going to"><PlaceInput required placeholder="Kolhapur" value={form.to} onChange={(text, c) => { setForm((f) => ({ ...f, to: text })); setCoords((x) => ({ ...x, to: c })); }} /></Field>
          <Field label="Departure"><input required type="datetime-local" min={localDateTimeValue(0)} className="input" value={form.departure} onChange={set("departure")} /></Field>
          <Field label="Arrival (approx.)"><input required type="datetime-local" min={form.departure} className="input" value={form.arrival} onChange={(e) => { arrivalTouched.current = true; set("arrival")(e); }} /></Field>
          <Field label="Seats available"><input required type="number" min={1} max={8} className="input" value={form.seats} onChange={set("seats")} /></Field>
          <Field label="Price per seat (₹)"><input required type="number" min={0} className="input" value={form.price} onChange={set("price")} /></Field>
        </div>
        {coords.from && coords.to ? (
          <div className="space-y-2">
            <RouteMap from={coords.from} to={coords.to} onRoute={setRoute} />
            {route && (
              <p className="text-sm text-slate-600">
                Distance <b>{route.distanceKm} km</b> • about <b>{fmtDuration(route.durationMin)}</b> driving.
                {" "}Suggested fare: <b>{inr(suggested)}</b> per seat.{" "}
                <button type="button" className="font-semibold text-brand underline" onClick={() => setForm((f) => ({ ...f, price: String(suggested) }))}>Use this fare</button>
              </p>
            )}
          </div>
        ) : (
          <p className="rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-500">Pick both places from the suggestions to see the route on a map, with distance, driving time and a fare suggestion.</p>
        )}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.ac} onChange={set("ac")} /> Air-conditioned car</label>

        {hasCar && <p className="rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600">Vehicle: <b>{user.carModel}</b>{user.carColor ? ` (${user.carColor})` : ""} • {user.carNumber}</p>}
        <button className="btn-primary w-full" disabled={busy || !hasCar}>{busy ? "Publishing…" : "Publish ride"}</button>
      </form>
    </div>
  );
}
