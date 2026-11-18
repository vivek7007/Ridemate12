const jwt = require("jsonwebtoken");
const { fail } = require("../utils/http");

// Expects:  Authorization: Bearer <token>   (token comes from /login or signup)
function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) return fail(res, 401, "Authentication required");
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET); // { id, role, email }
    return next();
  } catch {
    return fail(res, 401, "Invalid or expired token");
  }
}

const requireRole = (role) => (req, res, next) =>
  req.user && req.user.role === role ? next() : fail(res, 403, `Only a ${role} can do this`);

module.exports = { requireAuth, requireRole };
