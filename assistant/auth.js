import { createHmac, timingSafeEqual } from "node:crypto";

const MIN_SECRET_LENGTH = 32;

function authMode(env) {
  return env.AUTH_MODE ?? "jwt";
}

export function validateAuthConfiguration(env) {
  const mode = authMode(env);
  if (mode === "development" && env.NODE_ENV === "production") {
    throw new Error("Development authentication is not allowed in production");
  }
  if (mode !== "development" && mode !== "jwt") {
    throw new Error("AUTH_MODE must be 'development' or 'jwt'");
  }
  if (mode === "jwt" && (typeof env.JWT_SECRET !== "string" || env.JWT_SECRET.length < MIN_SECRET_LENGTH)) {
    throw new Error(`JWT_SECRET must be at least ${MIN_SECRET_LENGTH} characters`);
  }
}

function decodeBase64Url(value) {
  if (!/^[\w-]+$/.test(value)) throw new Error("invalid_token");
  return Buffer.from(value, "base64url");
}

function decodeJsonSegment(value) {
  return JSON.parse(decodeBase64Url(value).toString("utf8"));
}

export function verifyJwt(token, env, now = Math.floor(Date.now() / 1000)) {
  validateAuthConfiguration({ ...env, AUTH_MODE: "jwt" });
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("invalid_token");

  let header;
  let claims;
  try {
    header = decodeJsonSegment(parts[0]);
    claims = decodeJsonSegment(parts[1]);
  } catch {
    throw new Error("invalid_token");
  }
  if (header?.alg !== "HS256" || typeof claims !== "object" || claims === null) {
    throw new Error("invalid_token");
  }

  const expected = createHmac("sha256", env.JWT_SECRET)
    .update(`${parts[0]}.${parts[1]}`)
    .digest();
  const actual = decodeBase64Url(parts[2]);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    throw new Error("invalid_token");
  }
  if (
    typeof claims.exp !== "number" ||
    !Number.isFinite(claims.exp) ||
    claims.exp <= now
  ) {
    throw new Error("invalid_token");
  }
  if (typeof claims.nbf === "number" && (!Number.isFinite(claims.nbf) || claims.nbf > now)) {
    throw new Error("invalid_token");
  }
  if (env.JWT_ISSUER && claims.iss !== env.JWT_ISSUER) throw new Error("invalid_token");

  if (env.JWT_AUDIENCE) {
    const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (!audience.includes(env.JWT_AUDIENCE)) throw new Error("invalid_token");
  }
  return claims;
}

export async function authenticateRequest(request, env) {
  const authorization = request.headers.authorization ?? "";
  const tokenMatch = authorization.match(/^Bearer ([^\s]+)$/i);
  if (tokenMatch) {
    try {
      return verifyJwt(tokenMatch[1], env);
    } catch {
      return null;
    }
  }
  return authMode(env) === "development" && env.NODE_ENV !== "production"
    ? { sub: "local-development" }
    : null;
}
