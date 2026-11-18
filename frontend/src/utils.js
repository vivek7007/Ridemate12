export const fmtTime = (d) => new Date(d).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
export const fmtDate = (d) => new Date(d).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
export const fmtShortDate = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
export const inr = (n) => `₹${Number(n).toLocaleString("en-IN")}`;
export const todayISO = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD in local time

export function fmtDuration(mins) {
  if (!mins && mins !== 0) return "";
  const h = Math.floor(mins / 60), m = Math.round(mins % 60);
  return h ? `${h}h${m ? String(m).padStart(2, "0") + "m" : ""}` : `${m}m`;
}

// Minutes between two datetime strings (used when a driver publishes a ride)
export const minutesBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 60000);

// Value for <input type="datetime-local"> (local time) ~ now + offset minutes
export function localDateTimeValue(offsetMin = 60) {
  const d = new Date(Date.now() + offsetMin * 60000);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

// Downscale an image file to a small JPEG data-URL (keeps requests tiny)
export function imageToDataUrl(file, max = 256) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", 0.8));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// datetime-local value + N minutes (used to fill arrival time from the route duration)
export function addMinutesLocal(value, mins) {
  const d = new Date(new Date(value).getTime() + mins * 60000);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

// Suggested fare per seat from distance: about ₹1.8 per km, rounded to the nearest ₹10
export const suggestPrice = (km) => Math.max(20, Math.round((km * 1.8) / 10) * 10);
