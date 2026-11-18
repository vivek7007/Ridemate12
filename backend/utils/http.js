// Small response helpers + central error handler.

// The original code answered errors with {message}, {error} and {msg} in
// different routes. Sending all three keeps any existing frontend code working;
// once the frontend reads only one of them, trim this down.
const fail = (res, status, message, extra = {}) =>
  res.status(status).json({ message, error: message, msg: message, ...extra });

// Express 5 forwards rejected promises from async handlers here automatically.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err.type === "entity.parse.failed") return fail(res, 400, "Invalid JSON body");
  if (err.type === "entity.too.large") return fail(res, 413, "Request body too large");
  if (err.name === "ValidationError") {
    return fail(res, 400, Object.values(err.errors).map((e) => e.message).join(", "));
  }
  if (err.name === "CastError") return fail(res, 400, `Invalid ${err.path}`);
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || "value";
    return fail(res, 409, `${field} is already in use`);
  }
  console.error(err);
  return fail(res, 500, "Server error");
}

module.exports = { fail, errorHandler };
