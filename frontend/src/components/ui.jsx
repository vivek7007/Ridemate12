import { Star, Loader2 } from "lucide-react";

export function Spinner({ label = "Loading…" }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-slate-500">
      <Loader2 className="h-5 w-5 animate-spin" /> {label}
    </div>
  );
}

export function Alert({ type = "error", children }) {
  if (!children) return null;
  const cls = type === "error" ? "border-red-200 bg-red-50 text-red-700" : "border-green-200 bg-green-50 text-green-700";
  return <div className={`rounded-lg border px-4 py-3 text-sm ${cls}`}>{children}</div>;
}

export function Avatar({ person, size = 40 }) {
  const name = person ? `${person.firstName || ""} ${person.lastName || ""}`.trim() : "";
  const initials = name.split(" ").map((s) => s[0]).join("").slice(0, 2).toUpperCase() || "?";
  const style = { width: size, height: size, fontSize: size * 0.38 };
  return person?.profilePhoto ? (
    <img src={person.profilePhoto} alt={name} style={style} className="rounded-full object-cover" />
  ) : (
    <span style={style} className="flex shrink-0 items-center justify-center rounded-full bg-brand font-semibold text-white">{initials}</span>
  );
}

// Read-only stars (supports partial fill) or a clickable input when onChange is given
export function Stars({ value = 0, onChange, size = 18 }) {
  return (
    <span className="inline-flex">
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = Math.max(0, Math.min(1, value - (n - 1)));
        const star = (
          <span className="relative inline-block" style={{ width: size, height: size }}>
            <Star size={size} className="absolute inset-0 text-slate-300" />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star size={size} className="fill-yellow-400 text-yellow-400" />
            </span>
          </span>
        );
        return onChange ? (
          <button type="button" key={n} onClick={() => onChange(n)} aria-label={`${n} star`}>{star}</button>
        ) : (
          <span key={n}>{star}</span>
        );
      })}
    </span>
  );
}

const BADGES = {
  pending: "bg-amber-100 text-amber-700",
  confirmed: "bg-green-100 text-green-700",
  completed: "bg-blue-100 text-blue-700",
  cancelled: "bg-slate-200 text-slate-600",
  active: "bg-green-100 text-green-700",
  paid: "bg-emerald-100 text-emerald-700",
  refunded: "bg-violet-100 text-violet-700",
};
export const StatusBadge = ({ status }) => (
  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${BADGES[status] || BADGES.cancelled}`}>{status}</span>
);

export const Field = ({ label, children }) => (
  <label className="block">
    <span className="label">{label}</span>
    {children}
  </label>
);
