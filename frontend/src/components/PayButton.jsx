import { useState } from "react";
import { CreditCard, ShieldCheck, X } from "lucide-react";
import { api } from "../api";
import { inr } from "../utils";

// "Pay now" for a confirmed booking.
//  - Server has Razorpay keys  -> real Razorpay Checkout (test mode works with test cards/UPI)
//  - No keys (default)         -> simulated checkout, clearly labelled DEMO, no money moves
function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = resolve;
    s.onerror = () => reject(new Error("Could not load Razorpay. Check your internet connection."));
    document.body.appendChild(s);
  });
}

export default function PayButton({ booking, onPaid, onError }) {
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState(false);

  const confirm = async (extra = {}) => {
    await api.post("/payments/verify", { bookingId: booking._id, ...extra });
    setDemo(false);
    onPaid();
  };

  const start = async () => {
    setBusy(true);
    try {
      const order = await api.post("/payments/order", { bookingId: booking._id });
      if (order.mode === "demo") { setDemo(true); return; }
      await loadRazorpay();
      const rz = new window.Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: "RideMate",
        description: `${booking.route.from} → ${booking.route.to}`,
        theme: { color: "#1a56ff" },
        handler: (r) => confirm(r).catch((e) => onError(e.message)),
      });
      rz.on("payment.failed", (r) => onError(r.error?.description || "Payment failed"));
      rz.open();
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const payDemo = async () => {
    setBusy(true);
    try { await confirm(); } catch (e) { setDemo(false); onError(e.message); } finally { setBusy(false); }
  };

  return (
    <>
      <button onClick={start} disabled={busy} className="btn-primary"><CreditCard size={16} /> Pay {inr(booking.totalPrice)}</button>
      {demo && (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/40 p-4">
          <div className="card w-full max-w-sm space-y-4 p-6">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-lg font-bold">Demo checkout</div>
                <p className="text-sm text-slate-500">Simulated payment. No real money moves.</p>
              </div>
              <button onClick={() => setDemo(false)} aria-label="Close"><X size={18} /></button>
            </div>
            <div className="rounded-lg bg-slate-50 p-4 text-sm">
              <div className="text-slate-500">{booking.route.from} → {booking.route.to}</div>
              <div className="mt-1 text-2xl font-extrabold">{inr(booking.totalPrice)}</div>
            </div>
            <button onClick={payDemo} disabled={busy} className="btn-primary w-full">{busy ? "Processing…" : `Pay ${inr(booking.totalPrice)}`}</button>
            <p className="flex items-center justify-center gap-1 text-xs text-slate-400"><ShieldCheck size={12} /> Add Razorpay test keys on the server to use real checkout</p>
          </div>
        </div>
      )}
    </>
  );
}
