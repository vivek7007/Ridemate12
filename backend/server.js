require("dotenv").config();
const mongoose = require("mongoose");
const app = require("./app");

const { MONGO_URI, JWT_SECRET, PORT = 5000 } = process.env;
if (!MONGO_URI || !JWT_SECRET) {
  console.error("❌ Set MONGO_URI and JWT_SECRET in backend/.env (see .env.example)");
  process.exit(1);
}

mongoose
  .connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 })
  .then(() => {
    console.log("✅ MongoDB connected");
    app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error("❌ MongoDB connection error:", err.message);
    console.error("   Start MongoDB first (e.g. `docker compose up -d` in the project root) or use an Atlas URI in backend/.env");
    process.exit(1);
  });
