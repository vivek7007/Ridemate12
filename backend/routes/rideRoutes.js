// routes/rideRoutes.js
const express = require("express");
const Ride = require("../models/Ride");
const Driver = require("../models/Driver");
const Booking = require("../models/Booking");
const { requireAuth, requireRole } = require("../middleware/auth");
const { fail } = require("../utils/http");
const { escapeRegex, isId, driverRatingMap } = require("../utils/helpers");
const { refundIfPaid } = require("../utils/payments");

const router = express.Router();

// Fields of the driver that are safe to show publicly (NO email / password / licence)
const PUBLIC_DRIVER_FIELDS = "firstName lastName gender profilePhoto";
const TZ_OFFSET = process.env.TZ_OFFSET || "+05:30"; // used to interpret ?date=YYYY-MM-DD

const tokens = (s) => String(s).split(/[\s,]+/).filter(Boolean);

/* ---------------------------------------------------------------------------
   GET /api/rides/search?departure=&destination=[&date=YYYY-MM-DD][&maxPrice=]
                        [&ac=true|false][&sort=earliest|price|duration]
   --------------------------------------------------------------------------- */
router.get("/search", async (req, res) => {
  const { departure, destination, date, maxPrice, ac, sort } = req.query;
  if (typeof departure !== "string" || !departure.trim() ||
      typeof destination !== "string" || !destination.trim()) {
    return fail(res, 400, "departure and destination are required");
  }

  const matchAny = (field, text) => ({
    $or: tokens(text).map((w) => ({ [field]: { $regex: escapeRegex(w), $options: "i" } })),
  });

  const now = new Date();
  const timeFilter = { $gte: now };

  if (date !== undefined && date !== "") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail(res, 400, "date must be YYYY-MM-DD");
    const start = new Date(`${date}T00:00:00${TZ_OFFSET}`);
    if (isNaN(start)) return fail(res, 400, "Invalid date");
    timeFilter.$gte = new Date(Math.max(start.getTime(), now.getTime()));
    timeFilter.$lt = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  }

  const query = {
    status: "active",
    seatsLeft: { $gt: 0 },
    departureTime: timeFilter,
    $and: [matchAny("route.from", departure), matchAny("route.to", destination)],
  };
  if (maxPrice !== undefined && maxPrice !== "" && !isNaN(Number(maxPrice))) {
    query.price = { $lte: Number(maxPrice) };
  }
  if (ac === "true") query.ac = true;
  if (ac === "false") query.ac = { $ne: true };

  const sortBy =
    sort === "price" ? { price: 1, departureTime: 1 }
    : sort === "duration" ? { durationTime: 1, departureTime: 1 }
    : { departureTime: 1 };

  const rides = await Ride.find(query).sort(sortBy).limit(100).populate("driver", PUBLIC_DRIVER_FIELDS);

  const ratings = await driverRatingMap(rides.filter((r) => r.driver).map((r) => r.driver._id));
  res.json(
    rides.map((r) => ({
      ...r.toObject(),
      driverRating: (r.driver && ratings.get(String(r.driver._id))) || { average: 0, count: 0 },
    }))
  );
});

/* ---------------------------------------------------------------------------
   POST /api/rides/publish   (driver)
   body: { route:{from,to}, departureTime, arrivalTime?, duration?, seatsLeft, price, ac? }
   --------------------------------------------------------------------------- */
router.post("/publish", requireAuth, requireRole("driver"), async (req, res) => {
  const { route, departureTime, arrivalTime, duration, seatsLeft, price, ac, distanceKm } = req.body;

  const from = typeof route?.from === "string" ? route.from.trim() : "";
  const to = typeof route?.to === "string" ? route.to.trim() : "";
  if (!from || !to) return fail(res, 400, "route.from and route.to are required");

  const departure = new Date(departureTime);
  if (isNaN(departure) || departure <= new Date()) {
    return fail(res, 400, "departureTime must be a valid future date");
  }
  let arrival;
  if (arrivalTime) {
    arrival = new Date(arrivalTime);
    if (isNaN(arrival) || arrival <= departure) {
      return fail(res, 400, "arrivalTime must be after departureTime");
    }
  }
  const seats = Number(seatsLeft);
  if (!Number.isInteger(seats) || seats < 1 || seats > 8) {
    return fail(res, 400, "seatsLeft must be a whole number between 1 and 8");
  }
  const fare = Number(price);
  if (!Number.isFinite(fare) || fare < 0) return fail(res, 400, "price must be 0 or more");

  const driver = await Driver.findById(req.user.id);
  if (!driver) return fail(res, 404, "Driver profile not found");
  if (!driver.carModel || !driver.carNumber) {
    return fail(res, 400, "Add your vehicle details to your profile before publishing a ride");
  }

  const coords = (c) =>
    c && Number.isFinite(Number(c.lat)) && Number.isFinite(Number(c.lng)) &&
    Math.abs(c.lat) <= 90 && Math.abs(c.lng) <= 180
      ? { lat: Number(c.lat), lng: Number(c.lng) } : undefined;
  const dist = Number(distanceKm);

  const ride = await Ride.create({
    driver: driver._id,
    vehicle: { carModel: driver.carModel, carNumber: driver.carNumber, carColor: driver.carColor },
    route: { from, to, fromCoords: coords(route.fromCoords), toCoords: coords(route.toCoords) },
    distanceKm: Number.isFinite(dist) && dist > 0 ? Math.round(dist * 10) / 10 : undefined,
    departureTime: departure,
    arrivalTime: arrival,
    durationTime: duration !== undefined && duration !== "" ? Number(duration) : undefined,
    seatsLeft: seats,
    totalSeats: seats,
    price: fare,
    ac: ac === true || ac === "true",
  });

  res.status(201).json({ message: "Ride published successfully", ride });
});

/* GET /api/rides/mine   (driver) — rides I published */
router.get("/mine", requireAuth, requireRole("driver"), async (req, res) => {
  const filter = { driver: req.user.id };
  if (["active", "completed", "cancelled"].includes(req.query.status)) filter.status = req.query.status;
  res.json(await Ride.find(filter).sort({ departureTime: -1 }));
});

/* PATCH /api/rides/:id/cancel   (driver) — cancels ride + all open bookings */
router.patch("/:id/cancel", requireAuth, requireRole("driver"), async (req, res) => {
  if (!isId(req.params.id)) return fail(res, 400, "Invalid ride id");
  const ride = await Ride.findOneAndUpdate(
    { _id: req.params.id, driver: req.user.id, status: "active" },
    { status: "cancelled" },
    { new: true }
  );
  if (!ride) return fail(res, 404, "Active ride not found");
  const open = await Booking.find({ ride: ride._id, status: { $in: ["pending", "confirmed"] } });
  for (const b of open) {
    b.status = "cancelled";
    await refundIfPaid(b);
    await b.save();
  }
  res.json({ message: "Ride cancelled", ride });
});

/* PATCH /api/rides/:id/complete   (driver) — after departure; confirmed bookings
   become "completed" (and can then be rated), unanswered requests are cancelled. */
router.patch("/:id/complete", requireAuth, requireRole("driver"), async (req, res) => {
  if (!isId(req.params.id)) return fail(res, 400, "Invalid ride id");
  const ride = await Ride.findOne({ _id: req.params.id, driver: req.user.id, status: "active" });
  if (!ride) return fail(res, 404, "Active ride not found");
  if (ride.departureTime > new Date()) {
    return fail(res, 400, "A ride can only be completed after its departure time");
  }
  ride.status = "completed";
  await ride.save();
  await Booking.updateMany({ ride: ride._id, status: "confirmed" }, { status: "completed" });
  await Booking.updateMany({ ride: ride._id, status: "pending" }, { status: "cancelled" });
  res.json({ message: "Ride completed", ride });
});

/* GET /api/rides/:id — public ride details (driver contact/credentials are NOT exposed) */
router.get("/:id", async (req, res) => {
  if (!isId(req.params.id)) return fail(res, 400, "Invalid ride id");
  const ride = await Ride.findById(req.params.id).populate("driver", PUBLIC_DRIVER_FIELDS);
  if (!ride) return fail(res, 404, "Ride not found");

  const stats = ride.driver ? (await driverRatingMap([ride.driver._id])).get(String(ride.driver._id)) : null;
  res.json({ ...ride.toObject(), driverRating: stats || { average: 0, count: 0 } });
});

module.exports = router;
