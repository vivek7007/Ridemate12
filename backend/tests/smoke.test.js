// Runs without MongoDB: covers wiring, auth gates and request validation
// (everything that is rejected before a database query is made).
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret";

const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const request = require("supertest");
const app = require("../app");
const { escapeRegex, verifyPassword, hashPassword } = require("../utils/helpers");

const token = (role) => jwt.sign({ id: "64b000000000000000000001", role, email: "a@b.com" }, "test-secret");
const auth = (role) => ({ Authorization: `Bearer ${token(role)}` });

test("health check", async () => {
  const res = await request(app).get("/api/health");
  assert.equal(res.status, 200);
});

test("unknown route -> 404 JSON", async () => {
  assert.equal((await request(app).get("/api/nope")).status, 404);
});

test("protected routes reject missing / bad tokens", async () => {
  for (const [method, path] of [
    ["post", "/api/bookings"], ["get", "/api/bookings/passenger/a@b.com"],
    ["post", "/api/rides/publish"], ["get", "/api/rides/mine"],
    ["put", "/api/profile/driver/1"], ["get", "/api/profile/customer/email/a@b.com"],
  ]) {
    assert.equal((await request(app)[method](path)).status, 401, `${method} ${path}`);
  }
  const bad = await request(app).get("/api/rides/mine").set("Authorization", "Bearer nonsense");
  assert.equal(bad.status, 401);
});

test("role checks", async () => {
  assert.equal((await request(app).post("/api/rides/publish").set(auth("customer")).send({})).status, 403);
  assert.equal((await request(app).patch("/api/bookings/x/accept").set(auth("customer"))).status, 403);
});

test("cannot read or edit someone else's profile", async () => {
  const r1 = await request(app).get("/api/profile/customer/email/other@x.com").set(auth("customer"));
  assert.equal(r1.status, 403);
  const r2 = await request(app).put("/api/profile/customer/64b0000000000000000000ff").set(auth("customer")).send({});
  assert.equal(r2.status, 403);
});

test("search validates input instead of crashing", async () => {
  assert.equal((await request(app).get("/api/rides/search")).status, 400);
  assert.equal((await request(app).get("/api/rides/search?departure=Pune&destination=Kolhapur&date=25-02-2026")).status, 400);
});

test("publish validation", async () => {
  const post = (body) => request(app).post("/api/rides/publish").set(auth("driver")).send(body);
  assert.equal((await post({})).status, 400);
  assert.equal((await post({ route: { from: "A", to: "B" }, departureTime: "2000-01-01", seatsLeft: 2, price: 100 })).status, 400);
  const future = new Date(Date.now() + 864e5).toISOString();
  assert.equal((await post({ route: { from: "A", to: "B" }, departureTime: future, seatsLeft: 99, price: 100 })).status, 400);
  assert.equal((await post({ route: { from: "A", to: "B" }, departureTime: future, seatsLeft: 2, price: -5 })).status, 400);
});

test("signup validation", async () => {
  const bad = await request(app).post("/api/profile/customer").send({ email: "nope", password: "123456" });
  assert.equal(bad.status, 400);
  const short = await request(app).post("/api/profile/customer").send({ email: "a@b.com", password: "123" });
  assert.equal(short.status, 400);
});

test("login validation", async () => {
  assert.equal((await request(app).post("/api/auth/login").send({})).status, 400);
});

test("booking + rating validation", async () => {
  assert.equal((await request(app).post("/api/bookings").set(auth("customer")).send({ rideId: "bad" })).status, 400);
  assert.equal((await request(app).patch("/api/bookings/64b0000000000000000000aa/rate").set(auth("customer")).send({ overallRating: 9 })).status, 400);
});

test("malformed JSON -> 400", async () => {
  const res = await request(app).post("/api/auth/login").set("Content-Type", "application/json").send("{bad");
  assert.equal(res.status, 400);
});

test("escapeRegex makes '+' emails safe", () => {
  assert.ok(new RegExp(`^${escapeRegex("a+b@x.com")}$`).test("a+b@x.com"));
  assert.ok(!new RegExp(`^${escapeRegex("a+b@x.com")}$`).test("aab@x.com"));
});

test("verifyPassword handles hashes and legacy plaintext", async () => {
  const hash = await hashPassword("secret1");
  assert.deepEqual(await verifyPassword("secret1", hash), { ok: true, legacy: false });
  assert.equal((await verifyPassword("wrong", hash)).ok, false);
  assert.deepEqual(await verifyPassword("plain", "plain"), { ok: true, legacy: true });
  assert.equal((await verifyPassword("x", "plain")).ok, false);
});

test("payment routes need a token", async () => {
  assert.equal((await request(app).get("/api/payments/config")).status, 401);
  assert.equal((await request(app).post("/api/payments/order").send({})).status, 401);
});

test("payment config runs in demo mode without Razorpay keys", async () => {
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
  const res = await request(app).get("/api/payments/config").set(auth("customer"));
  assert.equal(res.status, 200);
  assert.equal(res.body.mode, "demo");
});

test("payment order rejects an invalid booking id", async () => {
  const res = await request(app).post("/api/payments/order").set(auth("customer")).send({ bookingId: "nope" });
  assert.equal(res.status, 400);
});

test("razorpay signature check accepts the right signature only", () => {
  process.env.RAZORPAY_KEY_SECRET = "secret";
  const { verifySignature } = require("../utils/payments");
  const good = require("crypto").createHmac("sha256", "secret").update("order_1|pay_1").digest("hex");
  assert.equal(verifySignature("order_1", "pay_1", good), true);
  assert.equal(verifySignature("order_1", "pay_1", "bad"), false);
  delete process.env.RAZORPAY_KEY_SECRET;
});

test("driver earnings is driver-only", async () => {
  assert.equal((await request(app).get("/api/bookings/driver-earnings").set(auth("customer"))).status, 403);
});
