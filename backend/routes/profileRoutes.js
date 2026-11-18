// routes/profileRoutes.js
const express = require("express");
const Driver = require("../models/Driver");
const Customer = require("../models/Customer");
const { requireAuth } = require("../middleware/auth");
const { fail } = require("../utils/http");
const {
  findByEmail, pick, isId, hashPassword, signToken, publicUser, driverRatingMap,
} = require("../utils/helpers");

const router = express.Router();

const CUSTOMER_FIELDS = ["firstName", "lastName", "gender", "phoneNumber", "email", "profilePhoto", "password"];
const DRIVER_FIELDS = [...CUSTOMER_FIELDS, "carModel", "carNumber", "carColor", "drivingLicence"];
// Fields a signed-in user may edit later (email/password are NOT editable here)
const CUSTOMER_EDITABLE = ["firstName", "lastName", "gender", "phoneNumber", "profilePhoto"];
const DRIVER_EDITABLE = [...CUSTOMER_EDITABLE, "carModel", "carNumber", "carColor", "drivingLicence"];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function signup(Model, role, fields, req, res) {
  const data = pick(req.body, fields);
  if (role === "driver" && req.body.drivingLicense && !data.drivingLicence) {
    data.drivingLicence = req.body.drivingLicense; // accept the old misspelling
  }

  if (typeof data.email !== "string" || !EMAIL_RE.test(data.email.trim())) {
    return fail(res, 400, "A valid email is required");
  }
  if (typeof data.password !== "string" || data.password.length < 6) {
    return fail(res, 400, "Password must be at least 6 characters");
  }

  if (await findByEmail(Model, data.email)) {
    return fail(res, 409, "Email already exists");
  }

  data.password = await hashPassword(data.password);
  const doc = await Model.create(data); // schema validation -> 400, duplicates -> 409
  res.status(201).json({ ...publicUser(doc, role), token: signToken(doc, role) });
}

// Only the signed-in owner may read / edit their own profile
const ownEmail = (role) => (req, res, next) => {
  const email = decodeURIComponent(req.params.email).toLowerCase();
  if (req.user.role !== role || req.user.email.toLowerCase() !== email) {
    return fail(res, 403, "You can only access your own profile");
  }
  next();
};
const ownId = (role) => (req, res, next) =>
  req.user.role === role && req.user.id === req.params.id
    ? next()
    : fail(res, 403, "You can only edit your own profile");

/* ========== DRIVER ========== */

router.post("/driver", (req, res) => signup(Driver, "driver", DRIVER_FIELDS, req, res));

router.get("/driver/email/:email", requireAuth, ownEmail("driver"), async (req, res) => {
  const driver = await findByEmail(Driver, decodeURIComponent(req.params.email));
  if (!driver) return fail(res, 404, "Driver not found");
  res.json(publicUser(driver, "driver"));
});

// Public: average rating shown on ride cards / ride details
router.get("/driver/:id/rating", async (req, res) => {
  if (!isId(req.params.id)) return fail(res, 400, "Invalid driver id");
  const stats = (await driverRatingMap([req.params.id])).get(req.params.id);
  res.json(stats || { average: 0, count: 0 });
});

router.put("/driver/:id", requireAuth, ownId("driver"), async (req, res) => {
  const driver = await Driver.findByIdAndUpdate(
    req.params.id,
    { $set: pick(req.body, DRIVER_EDITABLE) },
    { new: true, runValidators: true }
  );
  if (!driver) return fail(res, 404, "Driver not found");
  res.json(publicUser(driver, "driver"));
});

/* ========== CUSTOMER ========== */

router.post("/customer", (req, res) => signup(Customer, "customer", CUSTOMER_FIELDS, req, res));

router.get("/customer/email/:email", requireAuth, ownEmail("customer"), async (req, res) => {
  const customer = await findByEmail(Customer, decodeURIComponent(req.params.email));
  if (!customer) return fail(res, 404, "Customer not found");
  res.json(publicUser(customer, "customer"));
});

router.put("/customer/:id", requireAuth, ownId("customer"), async (req, res) => {
  const customer = await Customer.findByIdAndUpdate(
    req.params.id,
    { $set: pick(req.body, CUSTOMER_EDITABLE) },
    { new: true, runValidators: true }
  );
  if (!customer) return fail(res, 404, "Customer not found");
  res.json(publicUser(customer, "customer"));
});

module.exports = router;
