import { randomBytes, timingSafeEqual } from "node:crypto";
import session from "express-session";

export const randomToken = () => randomBytes(32).toString("base64url");
export function sameToken(left, right) {
  if (typeof left !== "string" || typeof right !== "string") return false;
  const a = Buffer.from(left),
    b = Buffer.from(right);
  return a.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}

export function createSessionSecurity({ config, storage }) {
  const cookieName = config.production ? "__Host-3dprice.sid" : "3dprice.sid";
  const cookieOptions = {
    httpOnly: true,
    secure: config.production,
    sameSite: "lax",
    path: "/",
  };
  // Sessions belong only to the API; static files never create or extend them.
  const middleware = session({
    name: cookieName,
    secret: config.secret,
    store: storage.sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: { ...cookieOptions, maxAge: config.sessionMaxAge },
  });
  const currentUser = (request) =>
    request.session?.userId ? storage.getUser(request.session.userId) : null;
  const validCsrf = (request) =>
    request.get("origin") === config.origin &&
    sameToken(request.get("x-csrf-token"), request.session.csrfToken);
  return { middleware, cookieName, cookieOptions, currentUser, validCsrf };
}
