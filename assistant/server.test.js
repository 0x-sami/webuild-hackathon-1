import test from "node:test";
import assert from "node:assert/strict";
import { createAssistantServer } from "./index.js";

const env = {
  NODE_ENV: "test",
  AUTH_MODE: "development",
  ASSISTANT_ALLOWED_ORIGINS: "http://localhost:5173",
  OPENROUTER_API_KEY: "test-key",
  OPENROUTER_MODEL: "provider/test",
};

async function withServer(options, run) {
  const server = createAssistantServer(options);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

test("serves a stateless chat response and exact-origin CORS headers", async () => {
  await withServer({
    env,
    complete: async (messages) => {
      assert.equal(messages.at(-1).content, "Can you help?");
      return JSON.stringify({ assistantText: "Welcome!", widgets: [] });
    },
  }, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/chat`, {
      method: "POST",
      headers: {
        Origin: "http://localhost:5173",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        version: 2,
        messages: [
          { role: "user", content: "Hi" },
          { role: "assistant", content: "Hello" },
          { role: "user", content: "Can you help?" },
        ],
      }),
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("access-control-allow-origin"), "http://localhost:5173");
    assert.deepEqual(await response.json(), {
      version: 2,
      assistantText: "Welcome!",
      widgets: [],
    });
  });
});

test("asks again when the answer is not JSON, and never passes plain text on", async () => {
  for (const [answers, status, body] of [
    [["Plain text.", '{"assistantText":"Hi","widgets":[]}'], 200, { version: 2, assistantText: "Hi", widgets: [] }],
    [["Plain text.", "More text.", "Not reached."], 502, { error: "ai_completion_failed" }],
  ]) {
    await withServer({ env, complete: async () => answers.shift() }, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/v1/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: 2, messages: [{ role: "user", content: "Hi" }] }),
      });
      assert.equal(response.status, status);
      assert.deepEqual(await response.json(), body);
    });
  }
});

test("says when the AI cannot be reached, apart from when it fails", async () => {
  for (const [problem, status, error] of [["openrouter_network_error", 504, "ai_unreachable"], ["openrouter_timeout", 502, "ai_completion_failed"]]) {
    await withServer({ env, complete: async () => { throw new Error(problem); } }, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/v1/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: 2, messages: [{ role: "user", content: "Hi" }] }),
      });
      assert.equal(response.status, status);
      assert.deepEqual(await response.json(), { error });
    });
  }
});

test("rejects unauthorized production requests before reading the body", async () => {
  await withServer({
    env: { ...env, NODE_ENV: "production", AUTH_MODE: "jwt", JWT_SECRET: "test-secret-at-least-32-characters" },
    authenticate: async () => null,
    complete: async () => {
      throw new Error("must not call model");
    },
  }, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "not json",
    });
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), { error: "unauthorized" });
  });
});

test("rejects disallowed origins and unsupported methods", async () => {
  await withServer({ env, complete: async () => "unused" }, async (baseUrl) => {
    const forbiddenOrigin = await fetch(`${baseUrl}/api/v1/chat`, {
      method: "POST",
      headers: {
        Origin: "https://unexpected.example",
        "Content-Type": "application/json",
      },
      body: "{}",
    });
    assert.equal(forbiddenOrigin.status, 403);
    assert.deepEqual(await forbiddenOrigin.json(), { error: "origin_not_allowed" });

    const unsupportedMethod = await fetch(`${baseUrl}/api/v1/chat`, { method: "GET" });
    assert.equal(unsupportedMethod.status, 405);
    assert.deepEqual(await unsupportedMethod.json(), { error: "method_not_allowed" });
  });
});
