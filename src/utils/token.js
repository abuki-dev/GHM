const { sign } = require("jsonwebtoken");
const env = require("../config/env");

function signToken(user) {
  return sign({ sub: user.userId, role: user.role }, env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "15m",
  });
}
function signRefreshToken(user) {
  return sign({ sub: user.userId, role: user.role }, env.REFRESH_TOKEN_SECRET, {
    algorithm: "HS256",
    expiresIn: "7d",
  });
}
const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: env.isProd,
  maxAge: 15 * 60 * 1000,
};
const refreshCookiesOpts = {
  httpOnly: true,
  sameSite: "lax",
  secure: env.isProd,
  maxAge: 1000 * 60 * 60 * 24 * 7,
};

module.exports = {
  signToken,
  cookieOptions,
  signRefreshToken,
  refreshCookiesOpts,
};
