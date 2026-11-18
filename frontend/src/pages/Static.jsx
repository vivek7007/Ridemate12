import { useState } from "react";
import { Link } from "react-router-dom";
import { Field } from "../components/ui";

export function About() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14">
      <h1 className="text-3xl font-extrabold">About <span className="text-brand">RideMate</span></h1>
      <p className="mt-4 text-slate-600">RideMate connects drivers who have empty seats with passengers travelling the same way. Sharing a ride cuts costs, reduces traffic and emissions, and makes long journeys friendlier.</p>
      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        <div className="card p-6"><h2 className="font-bold">For passengers</h2><p className="mt-2 text-sm text-slate-600">Search rides by route and date, compare prices and driver ratings, request a seat, and rate your trip afterwards.</p><Link to="/search" className="mt-4 inline-block text-sm font-semibold text-brand">Find a ride →</Link></div>
        <div className="card p-6"><h2 className="font-bold">For drivers</h2><p className="mt-2 text-sm text-slate-600">Publish your journey, accept or decline requests, and earn back part of your fuel cost.</p><Link to="/offer" className="mt-4 inline-block text-sm font-semibold text-brand">Offer a ride →</Link></div>
      </div>
    </div>
  );
}

export function Contact() {
  const to = import.meta.env.VITE_CONTACT_EMAIL;
  const [f, setF] = useState({ name: "", subject: "", message: "" });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  // No contact backend: the form opens the visitor's email app, addressed to VITE_CONTACT_EMAIL.
  const send = (e) => {
    e.preventDefault();
    window.location.href = `mailto:${to}?subject=${encodeURIComponent(f.subject)}&body=${encodeURIComponent(`${f.message}\n\n— ${f.name}`)}`;
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-14">
      <h1 className="text-3xl font-extrabold">Contact us</h1>
      <p className="mt-2 text-slate-600">Questions or feedback? We'd love to hear from you.</p>
      {to ? (
        <form onSubmit={send} className="card mt-6 space-y-4 p-6">
          <Field label="Your name"><input required className="input" value={f.name} onChange={set("name")} /></Field>
          <Field label="Subject"><input required className="input" value={f.subject} onChange={set("subject")} /></Field>
          <Field label="Message"><textarea required rows={5} className="input" value={f.message} onChange={set("message")} /></Field>
          <button className="btn-primary">Send message</button>
        </form>
      ) : (
        <p className="card mt-6 p-6 text-sm text-slate-600">Set <code>VITE_CONTACT_EMAIL</code> in <code>frontend/.env</code> to enable the contact form.</p>
      )}
    </div>
  );
}
