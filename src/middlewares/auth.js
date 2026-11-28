const { default: rateLimit } = require("express-rate-limit");
const passport = require("../config/passport");
const { BadRequestError, UnauthorizedError } = require("../utils/app.errors");
const { cookieOptions, signToken } = require("../utils/token");
const { verify } = require("jsonwebtoken");
const { Users } = require("../migrations");
const env = require("../config/env");

// Use on any route that needs a logged-in user: router.get("/x", authenticate, handler)
const authenticate = (req, res, next) => {
  passport.authenticate("jwt", { session: false }, async (err, user, info) => {
    try {
      // 1. Unexpected server/Passport error
      if (err) return next(err);

      // 2. Access token is still valid -> proceed immediately
      if (user) {
        req.user = user; // { id: payload.sub, role: payload.role }
        return next();
      }

      // 3. Access token expired -> attempt silent refresh
      if (info && info.name === "TokenExpiredError") {
        const refreshToken = req.cookies?.refreshToken;

        if (!refreshToken) {
          return next(info);
        }

        // Verify the refresh token
        const decoded = verify(refreshToken, env.REFRESH_TOKEN_SECRET);

        // Confirm user still exists (and optionally check if account is active)
        const existingUser = await Users.findOne({
          userId: decoded.sub || decoded.id,
        }).select("userId role");
        if (!existingUser) {
          const error = new Error("User not found.");
          error.statusCode = 401;
          return next(error);
        }

        // Generate a new access token matching your passport.js payload ({ sub, role })
        const newAccessToken = signToken(existingUser);

        // Update the "token" cookie (matches req.cookies.token in your passport.js)
        res.cookie("token", newAccessToken, cookieOptions);

        // Also expose it in a header in case a client/Postman uses Bearer tokens
        res.setHeader("x-access-token", newAccessToken);

        // Attach req.user in the exact format your controllers expect
        req.user = { id: existingUser.userId, role: existingUser.role };
        return next();
      }

      // 4. Missing token or invalid signature
      throw new UnauthorizedError(
        "Error session expired or no acces token try Again ",
      );
    } catch (refreshErr) {
      return next(refreshErr);
    }
  })(req, res, next);
};
// Use after authenticate: router.delete("/x", authenticate, requireRole("admin"), handler)
const requireRole =
  (...roles) =>
  (req, res, next) => {
    if (req.user && roles.includes(req.user.role)) return next();
    throw new BadRequestError(
      "You do not have permission to perform this action",
    );
  };
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
});
const registrationLimter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: true,
  legacyHeaders: false,
});
const chekinLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
});
module.exports = {
  authenticate,
  requireRole,
  loginLimiter,
  chekinLimiter,
  registrationLimter,
};
