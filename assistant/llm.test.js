import test from "node:test";
import assert from "node:assert/strict";
import { completeChat, configuredModels, isProviderConfigured } from "./llm.js";

const env = {
  OPENROUTER_API_KEY: "test-key",
  OPENROUTER_MODEL: "provider/primary",
  OPENROUTER_FALLBACK_MODELS: "provider/backup,provider/backup-2",
};

test("requires explicit model configuration and resolves the configured fallback order", () => {
  assert.equal(isProviderConfigured({ OPENROUTER_API_KEY: "key" }), true);
  assert.deepEqual(configuredModels({}), ["deepseek/deepseek-chat"]);
  assert.equal(isProviderConfigured(env), true);
  assert.deepEqual(configuredModels(env), [
    "provider/primary",
    "provider/backup",
    "provider/backup-2",
  ]);
});

test("sends the configured fallback chain and returns the model response", async () => {
  let requestBody;
  const fetchImpl = async (_url, options) => {
    requestBody = JSON.parse(options.body);
    return new Response(JSON.stringify({
      choices: [{ message: { content: '{"assistantText":"Hello","actions":[]}' } }],
    }), { status: 200 });
  };
  const output = await completeChat([{ role: "user", content: "Hi" }], env, fetchImpl);
  assert.equal(output, '{"assistantText":"Hello","actions":[]}');
  assert.deepEqual(requestBody.models, [
    "provider/primary",
    "provider/backup",
    "provider/backup-2",
  ]);
  assert.equal(requestBody.model, "provider/primary");
  assert.equal(requestBody.response_format.type, "json_schema");
  assert.equal(requestBody.provider.require_parameters, true);
});

test("surfaces provider status failures without exposing provider messages", async () => {
  await assert.rejects(
    completeChat([], env, async () => new Response("secret provider error", { status: 429 })),
    /openrouter_http_429/,
  );
});
