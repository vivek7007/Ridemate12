const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const Customer = require("../models/Customer");
const Driver = require("../models/Driver");
const Booking = require("../models/Booking");

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const modelFor = (role) => (role === "driver" ? Driver : Customer);

// Case-insensitive exact match, safe for emails containing "+" or "."
const findByEmail = (Model, email) =>
  Model.findOne({ email: new RegExp(`^${escapeRegex(String(email).trim())}$`, "i") });

const pick = (obj = {}, keys) =>
  Object.fromEntries(keys.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]));

const isId = (v) => mongoose.isValidObjectId(v);

/* ---------- passwords & tokens ---------- */

const hashPassword = (plain) => bcrypt.hash(plain, 10);

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// Accepts bcrypt hashes AND the legacy plain-text passwords already in the DB.
// Returns { ok, legacy } so the caller can upgrade legacy rows to a hash.
async function verifyPassword(plain, stored) {
  if (typeof stored === "string" && stored.startsWith("$2")) {
    return { ok: await bcrypt.compare(plain, stored), legacy: false };
  }
  return { ok: safeEqual(plain, stored || ""), legacy: true };
}

const signToken = (user, role) =>
  jwt.sign({ id: String(user._id), role, email: user.email }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });

// Never send the password hash to the client. `password: ""` is kept because
// the original API returned that key.
const publicUser = (doc, role) => ({
  ...doc.toObject(),
  password: "",
  userType: role,
});

/* ---------- ratings ---------- */

async function driverRatingMap(driverIds) {
  const ids = driverIds.map((id) => new mongoose.Types.ObjectId(String(id)));
  const rows = await Booking.aggregate([
    { $match: { "driver.driverId": { $in: ids }, "rating.overall": { $exists: true } } },
    {
      $group: {
        _id: "$driver.driverId",
        average: { $avg: "$rating.overall" },
        count: { $sum: 1 },
      },
    },
  ]);
  const map = new Map();
  rows.forEach((r) =>
    map.set(String(r._id), { average: Math.round(r.average * 10) / 10, count: r.count })
  );
  return map;
}

module.exports = {
  escapeRegex, modelFor, findByEmail, pick, isId,
  hashPassword, verifyPassword, signToken, publicUser, driverRatingMap,
};
