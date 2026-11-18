import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Car, CheckCircle2, CreditCard, Route, ShieldCheck, Snowflake } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../auth";
import { Alert, Avatar, Spinner, Stars } from "../components/ui";
import RouteMap from "../components/RouteMap";
import { fmtDate, fmtDuration, fmtTime, inr } from "../utils";

export default function RideDetails() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [ride, setRide] = useState(null);
  const [error, setError] = useState("");
  const [count, setCount] = useState(Math.max(1, Number(params.get("passengers")) || 1));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get(`/rides/${id}`).then(setRide).catch((e) => setError(e.message));
  }, [id]);

  if (error && !ride) return <div className="mx-auto max-w-xl px-4 py-16"><Alert>{error}</Alert></div>;
  if (!ride) return <Spinner />;

  const d = ride.driver;
  const mins = ride.durationTime ?? (ride.arrivalTime ? Math.round((new Date(ride.arrivalTime) - new Date(ride.departureTime)) / 60000) : null);
  const bookable = ride.status === "active" && ride.seatsLeft > 0 && new Date(ride.departureTime) > new Date();
  const isOwnRide = user && d && user._id === d._id;
  const safeCount = Math.min(count, Math.max(ride.seatsLeft, 1));

  const book = async () => {
    if (!user) return navigate("/login", { state: { from: { pathname: `/ride/${id}`, search: `?passengers=${safeCount}` } } });
    setBusy(true); setError("");
    try {
      await api.post("/bookings", { rideId: id, passengersCount: safeCount });
      navigate("/my-rides", { state: { notice: "Booking requested! The driver will confirm it shortly." } });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-5">
        <div className="rounded-2xl bg-gradient-to-r from-brand to-cyan-500 px-6 py-4 text-lg font-bold text-white">{fmtDate(ride.departureTime)}</div>

        <div className="card flex gap-6 p-6">
          <div className="flex flex-col items-end justify-between text-right">
            <b className="text-lg">{fmtTime(ride.departureTime)}</b>
            {mins != null && <span className="text-xs text-slate-500">{fmtDuration(mins)}</span>}
            <b className="text-lg">{ride.arrivalTime ? fmtTime(ride.arrivalTime) : "—"}</b>
          </div>
          <div className="flex flex-col items-center py-2"><span className="h-3 w-3 rounded-full border-2 border-slate-700" /><span className="w-px flex-1 bg-slate-300" /><span className="h-3 w-3 rounded-full border-2 border-slate-700" /></div>
          <div className="flex flex-col justify-between gap-8 font-bold"><span>{ride.route.from}</span><span>{ride.route.to}</span></div>
        </div>

        {ride.route.fromCoords && ride.route.toCoords && (
          <div className="card space-y-3 p-6">
            <RouteMap from={ride.route.fromCoords} to={ride.route.toCoords} />
            {ride.distanceKm && <p className="flex items-center gap-2 text-sm text-slate-600"><Route size={16} className="text-slate-500" /> About <b>{ride.distanceKm} km</b></p>}
          </div>
        )}

        <div className="card space-y-4 p-6">
          <div className="flex items-center gap-4">
            <Avatar person={d} size={56} />
            <div>
              <div className="text-lg font-bold">{d ? `${d.firstName} ${d.lastName}` : "Driver"}</div>
              <div className="flex items-center gap-2 text-sm text-slate-500">
                {ride.driverRating?.count
                  ? <><Stars value={ride.driverRating.average} /> <b className="text-slate-800">{ride.driverRating.average}</b> – {ride.driverRating.count} rating{ride.driverRating.count > 1 ? "s" : ""}</>
                  : "No ratings yet"}
              </div>
            </div>
          </div>
          <ul className="space-y-3 border-t pt-4 text-sm text-slate-700">
            <li className="flex items-center gap-3"><Car size={18} className="text-slate-500" /> {ride.vehicle?.carModel}{ride.vehicle?.carColor ? ` (${ride.vehicle.carColor})` : ""} • {ride.vehicle?.carNumber}</li>
            <li className="flex items-center gap-3"><Snowflake size={18} className="text-slate-500" /> {ride.ac ? "Air-conditioned" : "Non-AC"}</li>
            <li className="flex items-center gap-3"><ShieldCheck size={18} className="text-brand" /> Registered RideMate driver</li>
            <li className="flex items-center gap-3"><CreditCard size={18} className="text-slate-500" /> Pay online after the driver confirms your booking</li>
            <li className="flex items-center gap-3"><CheckCircle2 size={18} className="text-slate-500" /> Phone number is shared once the driver confirms your booking</li>
          </ul>
        </div>
      </div>

      <aside className="card h-fit space-y-4 p-6 lg:sticky lg:top-24">
        <div className="text-sm text-slate-500">{ride.route.from} → {ride.route.to}</div>
        <div className="flex items-center justify-between">
          <label className="text-sm font-semibold" htmlFor="pax">Passengers</label>
          <select id="pax" className="input w-24" value={safeCount} onChange={(e) => setCount(Number(e.target.value))} disabled={!bookable}>
            {Array.from({ length: Math.max(ride.seatsLeft, 1) }, (_, i) => i + 1).map((n) => <option key={n}>{n}</option>)}
          </select>
        </div>
        <div className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3">
          <span className="text-sm text-slate-600">{safeCount} × {inr(ride.price)}</span>
          <span className="text-xl font-extrabold">{inr(ride.price * safeCount)}</span>
        </div>
        <Alert>{error}</Alert>
        {isOwnRide ? <p className="text-center text-sm text-slate-500">This is your own ride. <Link to="/my-rides" className="font-semibold text-brand">Manage it</Link></p>
          : bookable ? <button onClick={book} disabled={busy} className="btn-primary w-full rounded-xl py-3">{busy ? "Requesting…" : "Request to book"}</button>
          : <p className="text-center text-sm font-semibold text-slate-500">This ride is {ride.seatsLeft === 0 && ride.status === "active" ? "fully booked" : "no longer available"}.</p>}
        <p className="text-center text-xs text-slate-400">{ride.seatsLeft} seat{ride.seatsLeft === 1 ? "" : "s"} left</p>
      </aside>
    </div>
  );
}
