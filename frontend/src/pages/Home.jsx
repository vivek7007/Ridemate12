import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Calendar, MapPin, Search, ShieldCheck, Wallet, Leaf } from "lucide-react";
import { todayISO } from "../utils";

export default function Home() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ departure: "", destination: "", date: todayISO() });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = (e) => {
    e.preventDefault();
    navigate(`/search?${new URLSearchParams(form)}`);
  };

  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-blue-950 to-brand-dark px-4 pb-28 pt-20 text-center text-white">
        <div className="absolute -left-24 top-10 h-72 w-72 rounded-full bg-brand/30 blur-3xl" />
        <div className="absolute -right-24 bottom-0 h-72 w-72 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="relative mx-auto max-w-3xl">
          <h1 className="text-4xl font-extrabold leading-tight sm:text-6xl">Share Rides, Save Costs, Go Green 🌍</h1>
          <p className="mt-4 text-lg text-blue-100">Find or offer rides instantly, connect with trusted people, and travel smarter.</p>
        </div>

        <form onSubmit={submit} className="relative mx-auto mt-10 max-w-4xl rounded-2xl bg-white p-5 text-left text-slate-800 shadow-2xl">
          <div className="grid gap-3 md:grid-cols-3">
            <div className="relative">
              <MapPin className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input required value={form.departure} onChange={set("departure")} placeholder="Leaving from" className="input pl-9" />
            </div>
            <div className="relative">
              <MapPin className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input required value={form.destination} onChange={set("destination")} placeholder="Going to" className="input pl-9" />
            </div>
            <div className="relative">
              <Calendar className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input type="date" min={todayISO()} value={form.date} onChange={set("date")} className="input pl-9" />
            </div>
          </div>
          <div className="mt-4 text-center">
            <button className="btn-primary px-10"><Search size={16} /> Search Ride</button>
            <p className="mt-3 text-sm text-slate-500">Want to offer a ride instead? → <Link to="/offer" className="font-semibold text-brand">Create Ride</Link></p>
          </div>
        </form>
      </section>

      <section className="mx-auto -mt-10 max-w-6xl px-4">
        <div className="grid gap-5 md:grid-cols-3">
          {[
            [Wallet, "Save money", "Split fuel and toll costs with people heading your way."],
            [ShieldCheck, "Travel with trust", "See driver ratings, vehicle details and verified profiles before you book."],
            [Leaf, "Cut emissions", "Fewer cars on the road means cleaner air for everyone."],
          ].map(([Icon, title, text]) => (
            <div key={title} className="card p-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-light text-brand"><Icon size={22} /></span>
              <h3 className="mt-4 font-bold">{title}</h3>
              <p className="mt-1 text-sm text-slate-600">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-16 max-w-5xl px-4 text-center">
        <h2 className="text-2xl font-bold">How it works</h2>
        <div className="mt-8 grid gap-6 sm:grid-cols-3">
          {[["1", "Search", "Enter where you're going and pick a ride that suits you."],
            ["2", "Request", "Send a booking request; the driver confirms it."],
            ["3", "Travel & rate", "Ride together, then rate your driver to help the community."]].map(([n, t, d]) => (
            <div key={n}>
              <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-brand font-bold text-white">{n}</span>
              <h3 className="mt-3 font-semibold">{t}</h3>
              <p className="mt-1 text-sm text-slate-600">{d}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
