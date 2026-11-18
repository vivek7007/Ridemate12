const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const { fail, errorHandler } = require("./utils/http");

const app = express();

// CLIENT_ORIGIN="http://localhost:5173,https://your-site.com"  (unset = allow all, dev only)
const origins = (process.env.CLIENT_ORIGIN || "").split(",").map((s) => s.trim()).filter(Boolean);

app.use(helmet());
app.use(cors(origins.length ? { origin: origins } : undefined));
if (process.env.NODE_ENV !== "test") app.use(morgan("dev"));
app.use(express.json({ limit: "10mb" })); // profile photos are sent as base64
app.use(express.urlencoded({ limit: "10mb", extended: true }));

app.get("/api/health", (req, res) => res.json({ ok: true }));
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/profile", require("./routes/profileRoutes"));
app.use("/api/rides", require("./routes/rideRoutes"));
app.use("/api/bookings", require("./routes/bookingRoutes"));
app.use("/api/payments", require("./routes/paymentRoutes"));

app.use((req, res) => fail(res, 404, "Route not found"));
app.use(errorHandler);

module.exports = app;
