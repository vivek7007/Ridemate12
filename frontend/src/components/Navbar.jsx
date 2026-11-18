import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { ChevronDown, Menu, X } from "lucide-react";
import { useAuth } from "../auth";
import { Avatar } from "./ui";

const links = [
  ["/", "Home"], ["/search", "Find a Ride"], ["/offer", "Offer a Ride"],
  ["/my-rides", "My Rides"], ["/about", "About Us"], ["/contact", "Contact"],
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const [menu, setMenu] = useState(false);
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const linkCls = ({ isActive }) =>
    `text-sm font-medium transition hover:text-brand ${isActive ? "text-brand" : "text-slate-700"}`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
        <Link to="/" className="text-2xl font-extrabold">
          <span className="text-brand">Ride</span><span className="text-slate-900">Mate</span>
        </Link>

        <nav className="hidden items-center gap-7 lg:flex">
          {links.map(([to, label]) => <NavLink key={to} to={to} end={to === "/"} className={linkCls}>{label}</NavLink>)}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          {user ? (
            <div className="relative">
              <button onClick={() => setMenu(!menu)} className="flex items-center gap-2">
                <span className="text-sm font-semibold">Hey {user.firstName}!</span>
                <span className="rounded-full bg-brand-light px-2 py-0.5 text-xs text-brand">
                  {user.userType === "driver" ? "Driver" : "Customer"}
                </span>
                <Avatar person={user} size={34} /><ChevronDown size={16} />
              </button>
              {menu && (
                <div className="absolute right-0 mt-2 w-44 rounded-xl border bg-white py-1 shadow-lg" onClick={() => setMenu(false)}>
                  <Link to="/profile" className="block px-4 py-2 text-sm hover:bg-slate-50">My profile</Link>
                  <Link to="/my-rides" className="block px-4 py-2 text-sm hover:bg-slate-50">My rides</Link>
                  <button onClick={() => { logout(); navigate("/"); }} className="block w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-slate-50">Log out</button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link to="/login" className="text-sm font-semibold text-slate-700 hover:text-brand">Log in</Link>
              <Link to="/signup" className="btn-primary">Sign up</Link>
            </>
          )}
        </div>

        <button className="lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu">{open ? <X /> : <Menu />}</button>
      </div>

      {open && (
        <div className="space-y-3 border-t bg-white px-4 py-4 lg:hidden" onClick={() => setOpen(false)}>
          {links.map(([to, label]) => <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => `block ${linkCls({ isActive })}`}>{label}</NavLink>)}
          {user ? (
            <>
              <Link to="/profile" className="block text-sm font-medium">My profile</Link>
              <button onClick={() => { logout(); navigate("/"); }} className="text-sm font-medium text-red-600">Log out</button>
            </>
          ) : (
            <div className="flex gap-3"><Link to="/login" className="btn-outline">Log in</Link><Link to="/signup" className="btn-primary">Sign up</Link></div>
          )}
        </div>
      )}
    </header>
  );
}
