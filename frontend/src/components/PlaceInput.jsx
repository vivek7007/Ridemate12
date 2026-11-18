import { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";

// Place search with suggestions, powered by OpenStreetMap Nominatim (free, no API key).
// Calls onChange(text, place) — `place` is { lat, lng } once a suggestion is picked, null while typing.
const shortName = (r) => r.display_name.split(", ").slice(0, 3).join(", ");

export default function PlaceInput({ value, onChange, placeholder, required }) {
  const [options, setOptions] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const picked = useRef(value);
  const box = useRef(null);

  // Debounced lookup (Nominatim asks for at most ~1 request per second)
  useEffect(() => {
    if (!value || value.length < 3 || value === picked.current) { setOptions([]); return; }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=in&q=${encodeURIComponent(value)}`;
        const res = await fetch(url, { signal: ctrl.signal, headers: { "Accept-Language": "en" } });
        setOptions(res.ok ? await res.json() : []);
        setOpen(true);
      } catch { /* offline or aborted: the field still works as plain text */ }
      finally { setLoading(false); }
    }, 600);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [value]);

  useEffect(() => {
    const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const pick = (r) => {
    const label = shortName(r);
    picked.current = label;
    setOpen(false);
    setOptions([]);
    onChange(label, { lat: Number(r.lat), lng: Number(r.lon) });
  };

  return (
    <div className="relative" ref={box}>
      <input
        required={required}
        className="input"
        placeholder={placeholder}
        value={value}
        autoComplete="off"
        onChange={(e) => { picked.current = null; onChange(e.target.value, null); }}
        onFocus={() => options.length && setOpen(true)}
      />
      {loading && <span className="absolute right-3 top-2.5 text-xs text-slate-400">searching…</span>}
      {open && options.length > 0 && (
        <ul className="absolute z-[1000] mt-1 max-h-60 w-full overflow-auto rounded-lg border bg-white py-1 text-sm shadow-lg">
          {options.map((r) => (
            <li key={r.place_id}>
              <button type="button" onClick={() => pick(r)} className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-slate-50">
                <MapPin size={14} className="mt-0.5 shrink-0 text-brand" />
                <span>{r.display_name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
