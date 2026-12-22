import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  authenticateRequest,
  validateAuthConfiguration,
  verifyJwt,
} from "./auth.js";

const secret = "local-test-secret-that-is-at-least-32-chars";

function makeToken(claims = {}) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "HS256", typ: "JWT" });
  const payload = encode({
    sub: "student-1",
    exp: 2_000_000_000,
    iss: "clubhub-test",
    aud: "clubhub-api",
    ...claims,
  });
  const signature = createHmac("sha256", secret)
    .update(`${header}.${payload}`)
    .digest("base64url");
  return `${header}.${payload}.${signature}`;
}

test("verifies HS256 JWTs and configured issuer/audience claims", () => {
  const env = {
    AUTH_MODE: "jwt",
    JWT_SECRET: secret,
    JWT_ISSUER: "clubhub-test",
    JWT_AUDIENCE: "clubhub-api",
  };
  assert.equal(verifyJwt(makeToken(), env).sub, "student-1");
  assert.throws(() => verifyJwt(makeToken({ aud: "other-api" }), env), /invalid_token/);
  assert.throws(() => verifyJwt(makeToken({ exp: 1 }), env), /invalid_token/);
});

test("rejects invalid signatures and production development auth", async () => {
  const env = { AUTH_MODE: "jwt", JWT_SECRET: secret };
  const token = makeToken().replace(/.$/, "x");
  const request = { headers: { authorization: `Bearer ${token}` } };
  assert.equal(await authenticateRequest(request, env), null);
  assert.throws(
    () => validateAuthConfiguration({ NODE_ENV: "production", AUTH_MODE: "development" }),
    /not allowed in production/,
  );
  assert.throws(
    () => validateAuthConfiguration({ NODE_ENV: "production", AUTH_MODE: "jwt", JWT_SECRET: "short" }),
    /at least 32 characters/,
  );
});

test("allows unauthenticated local requests only in development mode", async () => {
  const request = { headers: {} };
  assert.equal(
    (await authenticateRequest(request, { NODE_ENV: "development", AUTH_MODE: "development" })).sub,
    "local-development",
  );
  assert.equal(await authenticateRequest(request, { NODE_ENV: "production", AUTH_MODE: "jwt" }), null);
  assert.equal(await authenticateRequest(request, {}), null);
});
