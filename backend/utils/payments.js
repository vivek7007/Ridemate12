// Payment helpers.
//  - With RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET set (test or live keys) real Razorpay Checkout is used.
//  - Without keys the app runs in DEMO mode: a simulated checkout, no money moves.
// Amounts are always taken from the booking in the database, never from the browser.
const crypto = require("crypto");

const keyId = () => process.env.RAZORPAY_KEY_ID || "";
const keySecret = () => process.env.RAZORPAY_KEY_SECRET || "";
const isRazorpay = () => Boolean(keyId() && keySecret());
const mode = () => (isRazorpay() ? "razorpay" : "demo");

const authHeader = () =>
  "Basic " + Buffer.from(`${keyId()}:${keySecret()}`).toString("base64");

async function razorpayCall(path, body) {
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: authHeader() },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.description || `Razorpay error (${res.status})`);
  return data;
}

// Razorpay order for a booking (amount in paise)
const createOrder = (booking) =>
  razorpayCall("/orders", {
    amount: Math.round(booking.totalPrice * 100),
    currency: "INR",
    receipt: `rm_${String(booking._id).slice(-12)}`,
    notes: { bookingId: String(booking._id) },
  });

// Checkout returns { razorpay_order_id, razorpay_payment_id, razorpay_signature }
function verifySignature(orderId, paymentId, signature) {
  const expected = crypto
    .createHmac("sha256", keySecret())
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature || ""));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// If the booking was paid, mark it refunded (and ask Razorpay to refund in real mode).
// Never throws: a failed gateway refund is logged and the booking is still marked
// "refunded" only when the gateway accepted it.
async function refundIfPaid(booking) {
  if (booking.paymentStatus !== "paid") return;
  if (booking.paymentMode === "razorpay") {
    try {
      await razorpayCall(`/payments/${booking.paymentId}/refund`, {
        amount: Math.round(booking.totalPrice * 100),
      });
    } catch (err) {
      console.error("Refund failed for booking", String(booking._id), err.message);
      return; // stays "paid" so it can be refunded manually from the Razorpay dashboard
    }
  }
  booking.paymentStatus = "refunded";
  booking.refundedAt = new Date();
}

module.exports = { mode, isRazorpay, keyId, createOrder, verifySignature, refundIfPaid };
