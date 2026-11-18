// Demo data:  npm run seed   (from backend/ or the project root)
// Creates 1 driver, 1 passenger and a few upcoming rides. Safe to re-run.
require("dotenv").config();
const mongoose = require("mongoose");
const Driver = require("./models/Driver");
const Customer = require("./models/Customer");
const Ride = require("./models/Ride");
const { hashPassword } = require("./utils/helpers");

const PLACES = {
  Pune: { lat: 18.5204, lng: 73.8567 }, Mumbai: { lat: 19.076, lng: 72.8777 },
  Pimpri: { lat: 18.6298, lng: 73.7997 }, Nashik: { lat: 19.9975, lng: 73.7898 },
};
const KM = { "Pune-Mumbai": 150, "Mumbai-Pune": 150, "Pimpri-Nashik": 200 };
const hours = (h) => new Date(Date.now() + h * 3600 * 1000);

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const password = await hashPassword("password123");

  const driver = await Driver.findOneAndUpdate(
    { email: "driver@ridemate.test" },
    {
      firstName: "Demo", lastName: "Driver", gender: "male", phoneNumber: "9000000001",
      email: "driver@ridemate.test", password,
      carModel: "Maruti Swift", carNumber: "MH12AB1234", carColor: "White",
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  await Customer.findOneAndUpdate(
    { email: "customer@ridemate.test" },
    {
      firstName: "Demo", lastName: "Customer", gender: "female", phoneNumber: "9000000002",
      email: "customer@ridemate.test", password,
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  await Ride.deleteMany({ driver: driver._id, status: "active" });
  const routes = [
    ["Pune", "Mumbai", 26, 3, 350, true],
    ["Pune", "Mumbai", 50, 2, 300, false],
    ["Pimpri", "Nashik", 30, 4, 400, true],
    ["Mumbai", "Pune", 28, 3, 350, true],
  ];
  for (const [from, to, h, seats, price, ac] of routes) {
    await Ride.create({
      driver: driver._id,
      vehicle: { carModel: driver.carModel, carNumber: driver.carNumber, carColor: driver.carColor },
      route: { from, to, fromCoords: PLACES[from], toCoords: PLACES[to] }, distanceKm: KM[`${from}-${to}`], departureTime: hours(h), arrivalTime: hours(h + 3.5), durationTime: 210,
      seatsLeft: seats, totalSeats: seats, price, ac,
    });
  }
  console.log("✅ Seeded. Logins (password: password123):\n   driver@ridemate.test (Driver)\n   customer@ridemate.test (Customer)");
  await mongoose.disconnect();
})().catch((e) => { console.error("❌ Seed failed:", e.message); process.exit(1); });
