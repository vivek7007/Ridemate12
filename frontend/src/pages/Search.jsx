import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Calendar, Car, MapPin, Search as SearchIcon, SlidersHorizontal, Snowflake, Users } from "lucide-react";
import { api } from "../api";
import { Alert, Avatar, Spinner, Stars } from "../components/ui";
import { fmtDate, fmtDuration, fmtTime, inr, todayISO } from "../utils";

const SORTS = [["earliest", "Earliest departure"], ["price", "Lowest price"], ["duration", "Shortest ride"]];
const SLOTS = [["Before 06:00", 0, 6], ["06:00 – 12:00", 6, 12], ["12:00 – 18:00", 12, 18], ["After 18:00", 18, 24]];

function RideCard({ ride, passengers }) {
  const d = ride.driver;
  const mins = ride.durationTime ?? (ride.arrivalTime ? Math.round((new Date(ride.arrivalTime) - new Date(ride.departureTime)) / 60000) : null);
  return (
    <Link to={`/ride/${ride._id}?passengers=${passengers}`} className="card block p-5 transition hover:border-brand hover:shadow-md">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-1 items-center gap-4">
          <div className="text-right">
            <div className="font-bold text-brand">{fmtTime(ride.departureTime)}</div>
            <div className="max-w-[9rem] truncate text-sm text-slate-600">{ride.route.from}</div>
          </div>
          <div className="flex flex-1 items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-brand" />
            <span className="h-px flex-1 bg-slate-300" />
            {mins != null && <span className="rounded-full bg-brand px-3 py-0.5 text-xs font-semibold text-white">{fmtDuration(mins)}</span>}
            <span className="h-px flex-1 bg-slate-300" />
            <span className="h-2.5 w-2.5 rounded-full bg-brand" />
          </div>
          <div>
            <div className="font-bold text-brand">{ride.arrivalTime ? fmtTime(ride.arrivalTime) : "—"}</div>
            <div className="max-w-[9rem] truncate text-sm text-slate-600">{ride.route.to}</div>
          </div>
        </div>
        <div className="rounded-xl bg-green-50 px-4 py-2 text-right">
          <div className="text-xl font-extrabold text-green-700">{inr(ride.price)}</div>
          <div className="flex items-center justify-end gap-1 text-xs text-green-700"><Users size={12} />{ride.seatsLeft} seat{ride.seatsLeft === 1 ? "" : "s"} left</div>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-dashed pt-4">
        <div className="flex items-center gap-3">
          <Avatar person={d} size={38} />
          <div>
            <div className="text-sm font-semibold">{d ? `${d.firstName} ${d.lastName}` : "Driver"}</div>
            <div className="flex items-center gap-1 text-xs text-slate-500">
              {ride.driverRating?.count ? <><Stars value={ride.driverRating.average} size={12} /> {ride.driverRating.average} ({ride.driverRating.count})</> : "New driver"}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          {ride.distanceKm && <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-600">{ride.distanceKm} km</span>}
          {ride.ac && <span className="flex items-center gap-1 rounded-full bg-cyan-50 px-3 py-1 text-cyan-700"><Snowflake size={12} /> AC</span>}
          <span className="flex items-center gap-1.5 rounded-full border bg-slate-50 px-3 py-1.5 text-slate-700">
            <Car size={14} /> {ride.vehicle?.carModel}{ride.vehicle?.carColor ? ` (${ride.vehicle.carColor})` : ""}
          </span>
        </div>
      </div>
    </Link>
  );
}

export default function Search() {
  const [params, setParams] = useSearchParams();
  const departure = params.get("departure") || "";
  const destination = params.get("destination") || "";
  const date = params.get("date") || "";
  const passengers = params.get("passengers") || "1";

  const [bar, setBar] = useState({ departure, destination, date });
  const [rides, setRides] = useState(null);
  const [error, setError] = useState("");
  const [sort, setSort] = useState("earliest");
  const [slots, setSlots] = useState([]);
  const [ac, setAc] = useState("any");

  useEffect(() => {
    setBar({ departure, destination, date });
  }, [departure, destination, date]);

  useEffect(() => {
    if (!departure || !destination) { setRides([]); return; }
    let live = true;
    setRides(null); setError("");
    api.get(`/rides/search?${new URLSearchParams({ departure, destination, ...(date ? { date } : {}) })}`)
      .then((r) => live && setRides(r))
      .catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [departure, destination, date]);

  const shown = useMemo(() => {
    if (!rides) return [];
    const list = rides.filter((r) => {
      const h = new Date(r.departureTime).getHours();
      if (slots.length && !slots.some((i) => h >= SLOTS[i][1] && h < SLOTS[i][2])) return false;
      if (ac === "ac" && !r.ac) return false;
      if (ac === "nonac" && r.ac) return false;
      return Number(passengers) <= r.seatsLeft;
    });
    const dur = (r) => r.durationTime ?? Infinity;
    return list.sort((a, b) =>
      sort === "price" ? a.price - b.price : sort === "duration" ? dur(a) - dur(b) : new Date(a.departureTime) - new Date(b.departureTime));
  }, [rides, sort, slots, ac, passengers]);

  const modify = (e) => {
    e.preventDefault();
    setParams({ departure: bar.departure, destination: bar.destination, ...(bar.date ? { date: bar.date } : {}), passengers });
  };
  const clear = () => { setSort("earliest"); setSlots([]); setAc("any"); };
  const set = (k) => (e) => setBar({ ...bar, [k]: e.target.value });

  return (
    <div>
      <form onSubmit={modify} className="bg-gradient-to-r from-brand-dark to-brand px-4 py-5">
        <div className="mx-auto flex max-w-7xl flex-wrap gap-3">
          <div className="relative min-w-[200px] flex-1"><MapPin className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input required value={bar.departure} onChange={set("departure")} placeholder="From" className="input pl-9" /></div>
          <div className="relative min-w-[200px] flex-1"><MapPin className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input required value={bar.destination} onChange={set("destination")} placeholder="To" className="input pl-9" /></div>
          <div className="relative"><Calendar className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input type="date" min={todayISO()} value={bar.date} onChange={set("date")} className="input pl-9" /></div>
          <button className="btn bg-white text-brand hover:bg-blue-50"><SearchIcon size={16} /> Modify search</button>
        </div>
      </form>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 lg:grid-cols-[17rem_1fr]">
        <aside className="card h-fit space-y-6 p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-bold text-brand"><SlidersHorizontal size={16} /> Sort & filter</h2>
            <button onClick={clear} className="text-xs font-semibold text-orange-500">Clear all</button>
          </div>
          <div className="space-y-2">
            <h3 className="label">Sort by</h3>
            {SORTS.map(([v, l]) => (
              <label key={v} className={`flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm ${sort === v ? "bg-brand-light font-semibold" : ""}`}>
                <input type="radio" name="sort" checked={sort === v} onChange={() => setSort(v)} /> {l}
              </label>
            ))}
          </div>
          <div className="space-y-2">
            <h3 className="label">Departure time</h3>
            {SLOTS.map(([l], i) => (
              <label key={l} className="flex cursor-pointer items-center gap-2 px-3 text-sm">
                <input type="checkbox" checked={slots.includes(i)} onChange={() => setSlots(slots.includes(i) ? slots.filter((x) => x !== i) : [...slots, i])} /> {l}
              </label>
            ))}
          </div>
          <div className="space-y-2">
            <h3 className="label">Comfort</h3>
            {[["any", "Any"], ["ac", "AC"], ["nonac", "Non-AC"]].map(([v, l]) => (
              <label key={v} className="flex cursor-pointer items-center gap-2 px-3 text-sm"><input type="radio" name="ac" checked={ac === v} onChange={() => setAc(v)} /> {l}</label>
            ))}
          </div>
        </aside>

        <section className="space-y-4">
          {date && <h1 className="text-lg font-bold">{fmtDate(`${date}T12:00:00`)}</h1>}
          <Alert>{error}</Alert>
          {!rides && !error && <Spinner label="Searching rides…" />}
          {rides && shown.length === 0 && (
            <div className="card p-10 text-center">
              <p className="font-semibold">No rides found</p>
              <p className="mt-1 text-sm text-slate-500">Try another date, loosen the filters, or search nearby towns.</p>
            </div>
          )}
          {shown.map((r) => <RideCard key={r._id} ride={r} passengers={passengers} />)}
        </section>
      </div>
    </div>
  );
}
