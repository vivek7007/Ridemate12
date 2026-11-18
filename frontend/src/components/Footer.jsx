import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="mt-16 border-t bg-white">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-sm text-slate-500 sm:flex-row">
        <span><b className="text-brand">Ride</b><b className="text-slate-900">Mate</b> © {new Date().getFullYear()} – Share rides, save costs, go green.</span>
        <span className="flex gap-5"><Link to="/about" className="hover:text-brand">About</Link><Link to="/contact" className="hover:text-brand">Contact</Link></span>
      </div>
    </footer>
  );
}
