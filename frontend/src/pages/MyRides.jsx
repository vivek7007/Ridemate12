import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { IndianRupee, Phone, Users } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../auth";
import { Alert, Spinner, Stars, StatusBadge } from "../components/ui";
import PayButton from "../components/PayButton";
import { fmtDate, fmtShortDate, fmtTime, inr } from "../utils";

const Tabs = ({ value, onChange, items }) => (
  <div className="inline-flex rounded-full bg-slate-100 p-1 text-sm font-semibold">
    {items.map(([v, l]) => (
      <button key={v} onClick={() => onChange(v)} className={`rounded-full px-5 py-1.5 ${value === v ? "bg-white text-brand shadow" : "text-slate-500"}`}>{l}</button>
    ))}
  </div>
);

/* ------------------------------ Passenger ------------------------------ */

function RateForm({ booking, onDone, onError }) {
  const [overall, setOverall] = useState(0);
  const [skill, setSkill] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!overall) return onError("Please choose an overall rating.");
    setBusy(true);
    try {
      await api.patch(`/bookings/${booking._id}/rate`, {
        overallRating: overall, ...(skill ? { drivingSkillRating: skill } : {}), ...(feedback.trim() ? { feedback: feedback.trim() } : {}),
      });
      onDone();
    } catch (e) { onError(e.message); } finally { setBusy(false); }
  };

  return (
    <div className="mt-4 space-y-3 rounded-xl bg-slate-50 p-4">
      <div className="flex items-center justify-between"><span className="text-sm font-semibold">Overall</span><Stars value={overall} onChange={setOverall} size={24} /></div>
      <div className="flex items-center justify-between"><span className="text-sm font-semibold">Driving skill</span><Stars value={skill} onChange={setSkill} size={24} /></div>
      <textarea maxLength={500} rows={2} className="input" placeholder="Share your feedback (optional)" value={feedback} onChange={(e) => setFeedback(e.target.value)} />
      <button onClick={submit} disabled={busy} className="btn-primary">{busy ? "Submitting…" : "Submit rating"}</button>
    </div>
  );
}

function BookingCard({ b, reload, setError }) {
  const [rating, setRating] = useState(false);
  const [busy, setBusy] = useState(false);
  const departure = b.ride?.departureTime;
  const open = ["pending", "confirmed"].includes(b.status);
  const canCancel = open && (!departure || new Date(departure) > new Date());

  const cancel = async () => {
    if (!window.confirm("Cancel this booking?")) return;
    setBusy(true);
    try { await api.patch(`/bookings/${b._id}/cancel`); reload(); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-sm text-slate-500">{departure ? `${fmtDate(departure)} • ${fmtTime(departure)}` : "Date unavailable"}</div>
          <div className="mt-1 text-lg font-bold">{b.route.from} → {b.route.to}</div>
        </div>
        <div className="text-right">
          <div className="flex items-center justify-end gap-2">
            {b.paymentStatus && b.paymentStatus !== "unpaid" && <StatusBadge status={b.paymentStatus} />}
            <StatusBadge status={b.status} />
          </div>
          <div className="mt-2 text-xl font-extrabold">{inr(b.totalPrice)}</div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-600">
        <span className="flex items-center gap-1"><Users size={14} /> {b.passengersCount} passenger{b.passengersCount > 1 ? "s" : ""}</span>
        <span>Driver: <b>{b.driver.name}</b></span>
        <span>{b.vehicle.carModel} • {b.vehicle.carNumber}</span>
        {["confirmed", "completed"].includes(b.status) && <a href={`tel:${b.driver.phoneNumber}`} className="flex items-center gap-1 font-semibold text-brand"><Phone size={14} /> {b.driver.phoneNumber}</a>}
      </div>
      {b.status === "pending" && <p className="mt-3 text-sm text-amber-700">Waiting for the driver to confirm.</p>}
      {b.paymentStatus === "refunded" && <p className="mt-3 text-sm text-violet-700">Your payment of {inr(b.totalPrice)} was refunded.</p>}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {b.status === "confirmed" && b.paymentStatus !== "paid" && <PayButton booking={b} onPaid={reload} onError={setError} />}
        {canCancel && <button onClick={cancel} disabled={busy} className="btn-danger">Cancel booking</button>}
        {b.status === "completed" && !b.rating?.overall && !rating && <button onClick={() => setRating(true)} className="btn-primary">Rate this ride</button>}
        {b.rating?.overall && <span className="flex items-center gap-2 text-sm text-slate-600">Your rating <Stars value={b.rating.overall} size={16} /></span>}
      </div>
      {rating && <RateForm booking={b} onError={setError} onDone={() => { setRating(false); reload(); }} />}
    </div>
  );
}

function PassengerRides({ setError }) {
  const { user } = useAuth();
  const [tab, setTab] = useState("upcoming");
  const [list, setList] = useState(null);

  const load = useCallback(() => {
    setList(null);
    api.get(`/bookings/passenger/${encodeURIComponent(user.email)}?status=${tab}`).then(setList).catch((e) => { setError(e.message); setList([]); });
  }, [tab, user.email, setError]);
  useEffect(load, [load]);

  return (
    <>
      <Tabs value={tab} onChange={setTab} items={[["upcoming", "Upcoming"], ["completed", "Past"]]} />
      <div className="mt-6 space-y-4">
        {!list ? <Spinner /> : list.length === 0
          ? <div className="card p-10 text-center text-slate-500">{tab === "upcoming" ? "No upcoming trips. Find a ride and request a seat!" : "No past trips yet."}</div>
          : list.map((b) => <BookingCard key={b._id} b={b} reload={load} setError={setError} />)}
      </div>
    </>
  );
}

/* -------------------------------- Driver -------------------------------- */

function DriverRideCard({ ride, passengers, reload, setError }) {
  const [busy, setBusy] = useState(false);
  const departed = new Date(ride.departureTime) <= new Date();
  const run = async (fn) => { setBusy(true); try { await fn(); reload(); } catch (e) { setError(e.message); } finally { setBusy(false); } };
  const seatsTaken = passengers.filter((p) => ["pending", "confirmed", "completed"].includes(p.status)).reduce((n, p) => n + p.passengersCount, 0);

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-sm text-slate-500">{fmtDate(ride.departureTime)} • {fmtTime(ride.departureTime)}</div>
          <div className="mt-1 text-lg font-bold">{ride.route.from} → {ride.route.to}</div>
          <div className="mt-1 text-sm text-slate-600">{inr(ride.price)} per seat • {ride.seatsLeft} seat{ride.seatsLeft === 1 ? "" : "s"} left • {seatsTaken} requested/booked</div>
        </div>
        <StatusBadge status={ride.status} />
      </div>

      <div className="mt-4">
        <h3 className="label">Passenger requests</h3>
        {passengers.length === 0 ? <p className="text-sm text-slate-500">No requests yet.</p> : (
          <ul className="divide-y rounded-xl border">
            {passengers.map((p) => (
              <li key={p.bookingId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div>
                  <div className="font-semibold">{p.name} <span className="font-normal text-slate-500">× {p.passengersCount}</span></div>
                  <a href={`tel:${p.phoneNumber}`} className="flex items-center gap-1 text-sm text-brand"><Phone size={13} /> {p.phoneNumber}</a>
                </div>
                <div className="flex items-center gap-2">
                  {p.paymentStatus && p.paymentStatus !== "unpaid" && <StatusBadge status={p.paymentStatus} />}
                  <StatusBadge status={p.status} />
                  {ride.status === "active" && p.status === "pending" && (
                    <button disabled={busy} onClick={() => run(() => api.patch(`/bookings/${p.bookingId}/accept`, { passengerId: p.userId }))} className="btn-primary px-4 py-1.5">Accept</button>
                  )}
                  {ride.status === "active" && ["pending", "confirmed"].includes(p.status) && (
                    <button disabled={busy} onClick={() => window.confirm(`Decline ${p.name}?`) && run(() => api.patch(`/bookings/${p.bookingId}/decline`, { passengerId: p.userId }))} className="btn-danger px-4 py-1.5">Decline</button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {ride.status === "active" && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button disabled={busy || !departed} onClick={() => run(() => api.patch(`/rides/${ride._id}/complete`))} className="btn-primary" title={departed ? "" : "Available after departure time"}>Mark as completed</button>
          <button disabled={busy} onClick={() => window.confirm("Cancel this ride? All passengers will be cancelled.") && run(() => api.patch(`/rides/${ride._id}/cancel`))} className="btn-danger">Cancel ride</button>
          {!departed && <span className="text-xs text-slate-500">You can complete the ride after {fmtShortDate(ride.departureTime)} {fmtTime(ride.departureTime)}.</span>}
        </div>
      )}
    </div>
  );
}

function Earnings() {
  const [e, setE] = useState(null);
  useEffect(() => { api.get("/bookings/driver-earnings").then(setE).catch(() => {}); }, []);
  if (!e) return null;
  const Stat = ({ label, value }) => <div><div className="text-xs font-semibold text-slate-500">{label}</div><div className="text-xl font-extrabold">{value}</div></div>;
  return (
    <div className="card mb-6 flex flex-wrap items-center gap-x-10 gap-y-3 p-5">
      <span className="flex items-center gap-2 font-bold"><IndianRupee size={18} className="text-brand" /> Earnings</span>
      <Stat label="Total (paid online)" value={inr(e.totalEarned)} />
      <Stat label="This month" value={inr(e.thisMonth)} />
      <Stat label="Paid bookings" value={e.paidBookings} />
    </div>
  );
}

function DriverRides({ setError }) {
  const { user } = useAuth();
  const [tab, setTab] = useState("upcoming");
  const [data, setData] = useState(null);

  const load = useCallback(() => {
    Promise.all([api.get("/rides/mine"), api.get(`/bookings/driver/${encodeURIComponent(user.email)}`)])
      .then(([rides, groups]) => {
        const byRide = Object.fromEntries(groups.map((g) => [g.ride._id, g.passengers]));
        setData(rides.map((r) => ({ ride: r, passengers: byRide[r._id] || [] })));
      })
      .catch((e) => { setError(e.message); setData([]); });
  }, [user.email, setError]);
  useEffect(load, [load]);

  const rows = (data || []).filter(({ ride }) => (tab === "upcoming") === (ride.status === "active"));
  rows.sort((a, b) => (tab === "upcoming" ? 1 : -1) * (new Date(a.ride.departureTime) - new Date(b.ride.departureTime)));

  return (
    <>
      <Earnings />
      <Tabs value={tab} onChange={setTab} items={[["upcoming", "Active rides"], ["past", "Past"]]} />
      <div className="mt-6 space-y-4">
        {!data ? <Spinner /> : rows.length === 0
          ? <div className="card p-10 text-center text-slate-500">{tab === "upcoming" ? "You have no active rides. Offer a ride to get started!" : "No past rides yet."}</div>
          : rows.map(({ ride, passengers }) => <DriverRideCard key={ride._id} ride={ride} passengers={passengers} reload={load} setError={setError} />)}
      </div>
    </>
  );
}

export default function MyRides() {
  const { isDriver } = useAuth();
  const location = useLocation();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(location.state?.notice || "");
  useEffect(() => { if (notice) { const t = setTimeout(() => setNotice(""), 6000); return () => clearTimeout(t); } }, [notice]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="mb-5 text-2xl font-bold">{isDriver ? "My published rides" : "My trips"}</h1>
      <div className="mb-5 space-y-3"><Alert type="success">{notice}</Alert><Alert>{error}</Alert></div>
      {isDriver ? <DriverRides setError={setError} /> : <PassengerRides setError={setError} />}
    </div>
  );
}
