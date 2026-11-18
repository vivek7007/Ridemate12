// routes/bookingRoutes.js
const express = require("express");
const Booking = require("../models/Booking");
const Ride = require("../models/Ride");
const Customer = require("../models/Customer");
const Driver = require("../models/Driver");
const { requireAuth, requireRole } = require("../middleware/auth");
const { fail } = require("../utils/http");
const { isId } = require("../utils/helpers");
const { refundIfPaid } = require("../utils/payments");

const router = express.Router();
router.use(requireAuth); // every booking endpoint needs a signed-in user

const OPEN = ["pending", "confirmed"];

// Give seats back to the ride (only if this booking actually took them)
async function releaseSeats(booking) {
  if (!booking.seatsReserved) return;
  await Ride.updateOne(
    { _id: booking.ride._id || booking.ride, status: "active" },
    { $inc: { seatsLeft: booking.passengersCount } }
  );
  booking.seatsReserved = false;
}

const statusFilter = (status) =>
  status === "upcoming" ? { status: { $in: OPEN } }
  : status === "completed" ? { status: { $in: ["completed", "cancelled"] } }
  : {};

const sameEmail = (req) => decodeURIComponent(req.params.email).toLowerCase() === req.user.email.toLowerCase();

/* POST /api/bookings   { rideId, passengersCount }  — passenger identity comes from the token */
router.post("/", async (req, res) => {
  const { rideId } = req.body;
  const count = Number(req.body.passengersCount ?? 1);
  if (!isId(rideId)) return fail(res, 400, "Invalid rideId");
  if (!Number.isInteger(count) || count < 1) return fail(res, 400, "passengersCount must be at least 1");

  const ride = await Ride.findById(rideId).populate("driver");
  if (!ride || !ride.driver) return fail(res, 404, "Ride not found");
  if (ride.status !== "active" || ride.departureTime <= new Date()) {
    return fail(res, 400, "This ride is no longer available");
  }
  if (String(ride.driver._id) === req.user.id) return fail(res, 400, "You can't book your own ride");

  const passenger = await (req.user.role === "driver" ? Driver : Customer).findById(req.user.id);
  if (!passenger) return fail(res, 404, "User not found");

  const duplicate = await Booking.exists({
    ride: ride._id, "passenger.userId": passenger._id, status: { $in: OPEN },
  });
  if (duplicate) return fail(res, 409, "You already have a booking on this ride");

  // Atomic seat reservation: two people can't grab the last seat at the same time
  const reserved = await Ride.findOneAndUpdate(
    { _id: ride._id, status: "active", seatsLeft: { $gte: count } },
    { $inc: { seatsLeft: -count } }
  );
  if (!reserved) return fail(res, 409, `Only ${ride.seatsLeft} seat(s) left on this ride`);

  try {
    const booking = await Booking.create({
      ride: ride._id,
      passenger: {
        userId: passenger._id,
        name: `${passenger.firstName} ${passenger.lastName}`,
        phoneNumber: passenger.phoneNumber,
      },
      driver: {
        driverId: ride.driver._id,
        name: `${ride.driver.firstName} ${ride.driver.lastName}`,
        phoneNumber: ride.driver.phoneNumber,
      },
      vehicle: ride.vehicle,
      route: ride.route,
      passengersCount: count,
      pricePerSeat: ride.price,
      totalPrice: ride.price * count,
      status: "pending",
      seatsReserved: true,
    });
    res.status(201).json(booking);
  } catch (err) {
    await Ride.updateOne({ _id: ride._id }, { $inc: { seatsLeft: count } }); // roll back
    throw err;
  }
});

/* GET /api/bookings/passenger/:email[?status=upcoming|completed] */
router.get("/passenger/:email", async (req, res) => {
  if (!sameEmail(req)) return fail(res, 403, "You can only view your own bookings");
  const bookings = await Booking.find({ "passenger.userId": req.user.id, ...statusFilter(req.query.status) })
    .populate("ride")
    .sort({ bookedAt: -1 });
  res.json(bookings);
});

/* GET /api/bookings/driver/:email[?status=upcoming|completed] — grouped by ride */
router.get("/driver/:email", requireRole("driver"), async (req, res) => {
  if (!sameEmail(req)) return fail(res, 403, "You can only view your own bookings");
  const bookings = await Booking.find({ "driver.driverId": req.user.id, ...statusFilter(req.query.status) })
    .populate("ride")
    .sort({ bookedAt: -1 });

  const grouped = {};
  for (const b of bookings) {
    if (!b.ride) continue; // ride was deleted
    const key = String(b.ride._id);
    grouped[key] ??= { ride: b.ride, driver: b.driver, vehicle: b.vehicle, route: b.route, passengers: [] };
    grouped[key].passengers.push({
      bookingId: b._id,
      userId: b.passenger.userId,
      name: b.passenger.name,
      phoneNumber: b.passenger.phoneNumber,
      passengersCount: b.passengersCount,
      status: b.status,
      paymentStatus: b.paymentStatus,
      totalPrice: b.totalPrice,
      bookedAt: b.bookedAt,
    });
  }
  res.json(Object.values(grouped));
});

/* GET /api/bookings/driver-earnings   (driver) — totals from online payments */
router.get("/driver-earnings", requireRole("driver"), async (req, res) => {
  const rows = await Booking.find({ "driver.driverId": req.user.id, paymentStatus: { $in: ["paid", "refunded"] } })
    .select("totalPrice paymentStatus paidAt");
  const paid = rows.filter((r) => r.paymentStatus === "paid");
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  res.json({
    totalEarned: paid.reduce((n, r) => n + r.totalPrice, 0),
    thisMonth: paid.filter((r) => r.paidAt >= monthStart).reduce((n, r) => n + r.totalPrice, 0),
    paidBookings: paid.length,
    refunded: rows.length - paid.length,
  });
});

/* Load a booking the signed-in DRIVER owns */
async function driverBooking(req, res) {
  if (!isId(req.params.bookingId)) { fail(res, 400, "Invalid booking id"); return null; }
  const booking = await Booking.findById(req.params.bookingId);
  if (!booking) { fail(res, 404, "Booking not found"); return null; }
  if (String(booking.driver.driverId) !== req.user.id) { fail(res, 403, "This is not your ride"); return null; }
  const { passengerId } = req.body || {};
  if (passengerId && String(booking.passenger.userId) !== passengerId) {
    fail(res, 400, "Passenger mismatch"); return null;
  }
  return booking;
}

/* PATCH /api/bookings/:bookingId/accept   (driver) */
router.patch("/:bookingId/accept", requireRole("driver"), async (req, res) => {
  const booking = await driverBooking(req, res);
  if (!booking) return;
  if (booking.status !== "pending") return fail(res, 400, `Booking is already ${booking.status}`);
  booking.status = "confirmed";
  await booking.save();
  res.json({ message: "Booking accepted", booking });
});

/* PATCH /api/bookings/:bookingId/decline   (driver) — frees the seats */
router.patch("/:bookingId/decline", requireRole("driver"), async (req, res) => {
  const booking = await driverBooking(req, res);
  if (!booking) return;
  if (!OPEN.includes(booking.status)) return fail(res, 400, `Booking is already ${booking.status}`);
  booking.status = "cancelled";
  await releaseSeats(booking);
  await refundIfPaid(booking);
  await booking.save();
  res.json({ message: "Booking declined", booking });
});

/* PATCH /api/bookings/:bookingId/cancel   (passenger) — before departure; frees the seats */
router.patch("/:bookingId/cancel", async (req, res) => {
  if (!isId(req.params.bookingId)) return fail(res, 400, "Invalid booking id");
  const booking = await Booking.findById(req.params.bookingId).populate("ride");
  if (!booking) return fail(res, 404, "Booking not found");
  if (String(booking.passenger.userId) !== req.user.id) return fail(res, 403, "This is not your booking");
  if (!OPEN.includes(booking.status)) return fail(res, 400, `Booking is already ${booking.status}`);
  if (booking.ride && booking.ride.departureTime <= new Date()) {
    return fail(res, 400, "This ride has already departed");
  }
  booking.status = "cancelled";
  await releaseSeats(booking);
  await refundIfPaid(booking);
  await booking.save();
  res.json({ message: "Booking cancelled", booking });
});

/* PATCH /api/bookings/:bookingId/rate   (passenger) — once, after the ride is completed */
router.patch("/:bookingId/rate", async (req, res) => {
  if (!isId(req.params.bookingId)) return fail(res, 400, "Invalid booking id");
  const { overallRating, drivingSkillRating, feedback } = req.body;

  const star = (v) => Number.isInteger(v) && v >= 1 && v <= 5;
  if (!star(overallRating)) return fail(res, 400, "overallRating must be a whole number from 1 to 5");
  if (drivingSkillRating !== undefined && !star(drivingSkillRating)) {
    return fail(res, 400, "drivingSkillRating must be a whole number from 1 to 5");
  }
  if (feedback !== undefined && (typeof feedback !== "string" || feedback.length > 500)) {
    return fail(res, 400, "feedback must be text up to 500 characters");
  }

  const booking = await Booking.findById(req.params.bookingId);
  if (!booking) return fail(res, 404, "Booking not found");
  if (String(booking.passenger.userId) !== req.user.id) return fail(res, 403, "This is not your booking");
  if (booking.status !== "completed") return fail(res, 400, "You can rate a ride after it is completed");
  if (booking.rating?.overall) return fail(res, 409, "You already rated this ride");

  booking.rating = { overall: overallRating, drivingSkill: drivingSkillRating || overallRating };
  booking.feedback = feedback;
  await booking.save();
  res.json({ message: "Rating submitted", booking });
});

module.exports = router;
