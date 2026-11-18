import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Route map: OpenStreetMap tiles (Leaflet) + driving route and distance from the public OSRM server.
// Props: from / to = { lat, lng }.  onRoute({ distanceKm, durationMin }) fires when a route is found.
export default function RouteMap({ from, to, onRoute, height = 288 }) {
  const el = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);
  const cb = useRef(onRoute);
  cb.current = onRoute;

  useEffect(() => {
    map.current = L.map(el.current, { scrollWheelZoom: false }).setView([20.6, 78.9], 5);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => { map.current.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    if (!map.current || !from || !to) return;
    const ctrl = new AbortController();
    const pin = (p, color, label) =>
      L.circleMarker([p.lat, p.lng], { radius: 8, color: "#fff", weight: 2, fillColor: color, fillOpacity: 1 })
        .bindTooltip(label, { permanent: false });

    layer.current.clearLayers();
    pin(from, "#16a34a", "Start").addTo(layer.current);
    pin(to, "#dc2626", "Destination").addTo(layer.current);
    const straight = L.latLngBounds([from.lat, from.lng], [to.lat, to.lng]);
    map.current.fitBounds(straight, { padding: [30, 30] });

    (async () => {
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`;
        const res = await fetch(url, { signal: ctrl.signal });
        const data = await res.json();
        const r = data.routes?.[0];
        if (!r) return;
        const line = L.geoJSON(r.geometry, { style: { color: "#1a56ff", weight: 5, opacity: 0.85 } }).addTo(layer.current);
        map.current.fitBounds(line.getBounds(), { padding: [30, 30] });
        cb.current?.({ distanceKm: Math.round(r.distance / 100) / 10, durationMin: Math.round(r.duration / 60) });
      } catch { /* offline: markers are still shown */ }
    })();
    return () => ctrl.abort();
  }, [from?.lat, from?.lng, to?.lat, to?.lng]);

  return <div ref={el} style={{ height }} className="z-0 w-full overflow-hidden rounded-xl border" />;
}
