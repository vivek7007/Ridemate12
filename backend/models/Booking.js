// models/Booking.js
const mongoose =require ("mongoose");

const bookingSchema = new mongoose.Schema({
  ride: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Ride",
    required: true,
  },
passenger: {
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Customer", // better than "User"
    required: true
  },
  name: String,
  phoneNumber: String
}
,
driver: {
  driverId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Driver",   // 🔥 FIX
    required: true
  },
  name: { type: String, required: true },
  phoneNumber: { type: String, required: true }
},
  vehicle: {
    carModel: { type: String, required: true },
    carColor: { type: String },
    carNumber: { type: String, required: true },
  },
  route: {
    from: { type: String, required: true },
    fromAddress: { type: String },
    to: { type: String, required: true },
    toAddress: { type: String },
  },
  passengersCount: {
    type: Number,
    required: true,
    min: 1,
  },
  pricePerSeat: {
    type: Number,
    required: true,
  },
  totalPrice: {
    type: Number,
    required: true,
  },
  status: {
    type: String,
    enum: ["pending", "confirmed", "completed", "cancelled"],
    default: "pending",
  },
  // payment (passenger pays online once the driver has confirmed)
  paymentStatus: { type: String, enum: ["unpaid", "paid", "refunded"], default: "unpaid" },
  paymentMode: { type: String, enum: ["razorpay", "demo"] },
  paymentId: String,
  orderId: String,
  paidAt: Date,
  refundedAt: Date,
  // true when seats were actually taken from the ride (older bookings: false)
  seatsReserved: { type: Boolean, default: false },
  rating: {
    overall: { type: Number, min: 1, max: 5 },
    drivingSkill: { type: Number, min: 1, max: 5 },
  },
  feedback: { type: String, maxlength: 500 },
  bookedAt: {
    type: Date,
    default: Date.now,
  },
});

bookingSchema.index({ "passenger.userId": 1, status: 1 });
bookingSchema.index({ "driver.driverId": 1, status: 1 });
bookingSchema.index({ ride: 1 });
module.exports= mongoose.model("Booking", bookingSchema);

