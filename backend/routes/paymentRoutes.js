// /api/payments — pay for a confirmed booking (Razorpay Checkout, or demo mode without keys)
const express = require("express");
const crypto = require("crypto");
const Booking = require("../models/Booking");
const { requireAuth } = require("../middleware/auth");
const { fail } = require("../utils/http");
const { isId } = require("../utils/helpers");
const pay = require("../utils/payments");

const router = express.Router();
router.use(requireAuth);

/* GET /api/payments/config → { mode: "razorpay" | "demo", keyId? } */
router.get("/config", (req, res) => {
  res.json({ mode: pay.mode(), ...(pay.isRazorpay() ? { keyId: pay.keyId() } : {}) });
});

// Load a booking the signed-in user is allowed to pay for
async function payableBooking(req, res) {
  const { bookingId } = req.body || {};
  if (!isId(bookingId)) { fail(res, 400, "Invalid bookingId"); return null; }
  const booking = await Booking.findById(bookingId);
  if (!booking) { fail(res, 404, "Booking not found"); return null; }
  if (String(booking.passenger.userId) !== req.user.id) { fail(res, 403, "This is not your booking"); return null; }
  if (booking.status !== "confirmed") { fail(res, 400, "You can pay once the driver has confirmed your booking"); return null; }
  if (booking.paymentStatus === "paid") { fail(res, 409, "This booking is already paid"); return null; }
  return booking;
}

/* POST /api/payments/order   { bookingId }  → data the checkout needs */
router.post("/order", async (req, res) => {
  const booking = await payableBooking(req, res);
  if (!booking) return;

  if (!pay.isRazorpay()) {
    booking.orderId = `demo_order_${crypto.randomBytes(6).toString("hex")}`;
    await booking.save();
    return res.json({ mode: "demo", orderId: booking.orderId, amount: booking.totalPrice * 100, currency: "INR" });
  }
  const order = await pay.createOrder(booking);
  booking.orderId = order.id;
  await booking.save();
  res.json({ mode: "razorpay", keyId: pay.keyId(), orderId: order.id, amount: order.amount, currency: order.currency });
});

/* POST /api/payments/verify
   razorpay mode: { bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature }
   demo mode:     { bookingId }                                                           */
router.post("/verify", async (req, res) => {
  const booking = await payableBooking(req, res);
  if (!booking) return;
  if (!booking.orderId) return fail(res, 400, "Start the payment first");

  if (pay.isRazorpay()) {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (razorpay_order_id !== booking.orderId ||
        !pay.verifySignature(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
      return fail(res, 400, "Payment could not be verified");
    }
    booking.paymentMode = "razorpay";
    booking.paymentId = razorpay_payment_id;
  } else {
    booking.paymentMode = "demo";
    booking.paymentId = `demo_pay_${crypto.randomBytes(6).toString("hex")}`;
  }
  booking.paymentStatus = "paid";
  booking.paidAt = new Date();
  await booking.save();
  res.json({ message: "Payment successful", booking });
});

module.exports = router;
