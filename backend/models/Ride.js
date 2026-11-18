// rides/backend/models/Ride.js
const mongoose = require("mongoose");

const rideSchema = new mongoose.Schema(
  {
    driver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Driver",
      required: true
    },

    vehicle: {
      carModel: String,
      carNumber: String,
      carColor: String
    },

    route: {
      from: { type: String, required: true },
      to: { type: String, required: true },
      // optional map data (set when the driver picks places from the map search)
      fromCoords: { lat: Number, lng: Number },
      toCoords: { lat: Number, lng: Number }
    },
    distanceKm: { type: Number, min: 0 },

    departureTime: { type: Date, required: true },
    arrivalTime: { type: Date },
    seatsLeft: { type: Number, required: true, min: 0 },
    totalSeats: { type: Number },
    ac: { type: Boolean, default: false },
    price: { type: Number, required: true },
    durationTime: Number,

    status: {
      type: String,
      enum: ["active", "completed", "cancelled"],
      default: "active"
    }
  },
  { timestamps: true }
);

rideSchema.index({ status: 1, departureTime: 1 });
rideSchema.index({ driver: 1, departureTime: -1 });

module.exports = mongoose.model("Ride", rideSchema);
