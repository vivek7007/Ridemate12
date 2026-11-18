// routes/authRoutes.js
const express = require("express");
const Driver = require("../models/Driver");
const Customer = require("../models/Customer");
const { fail } = require("../utils/http");
const {
  modelFor, findByEmail, verifyPassword, hashPassword, signToken, publicUser,
} = require("../utils/helpers");

const router = express.Router();

// POST /api/auth/login   { email, password, userType: "driver" | "customer" }
// -> { success, token, user }   (send `token` as "Authorization: Bearer <token>")
router.post("/login", async (req, res) => {
  const email = typeof req.body.email === "string" ? req.body.email.trim() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";
  const role = req.body.userType === "driver" ? "driver" : "customer";

  if (!email || !password) return fail(res, 400, "Email and password are required");

  const user = await findByEmail(modelFor(role), email);
  if (!user) return fail(res, 400, `No ${role} account found for this email`);

  const { ok, legacy } = await verifyPassword(password, user.password);
  if (!ok) return fail(res, 401, "Invalid credentials");

  // Old accounts stored plain-text passwords: upgrade them to a hash on first login.
  if (legacy) {
    await modelFor(role).updateOne({ _id: user._id }, { password: await hashPassword(password) });
  }

  res.json({ success: true, token: signToken(user, role), user: publicUser(user, role) });
});

module.exports = router;
