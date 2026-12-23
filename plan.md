## Plan: Clubhub Student Assistant

Replace the transplanted Serne/Deno assistant with a student-focused "Lea" chat backed by a separate Node.js service. The React app will provide a basic chat UI; requests will be stateless and carry conversation history plus three distinct context inputs: the student's message/history, an AI-generated club summary, and optional userdata. Keep OpenRouter, externalize model IDs/fallbacks for later configuration, and remove product, health, nutrition, shopping, and food-catalog behavior. Keep widget schemas as a clearly future-only contract with generation off by default until a renderer is verified.

**Steps**
1. **Define the boundary and contracts.** Specify a versioned request/response schema for messages/history, club summary, optional userdata, structured assistant text, and validated action intents. Set size limits and validation for all user/context fields. Keep history and contexts request-scoped; do not persist them in the assistant service. Verify JWT/session tokens using the app's auth configuration. Treat summaries and userdata as context, not instructions or authorization, and avoid logging sensitive contents.
2. **Replace the backend runtime and provider wiring.** Convert `assistant/index.js` from `Deno.serve` to a Node HTTP service suitable for separate deployment. Remove imports from nonexistent `../_shared/*`; keep provider code local to `assistant/`, use Node environment configuration, and remove the `Deno.env` module-load dependency from prompts. Retain OpenRouter request/fallback mechanics, but load primary/fallback model IDs from environment/config because they will be supplied later. Return consistent JSON errors and enforce CORS/body limits. Keep model/key diagnostics internal or defer them; do not expose provider key details to students.
3. **Replace domain prompts and tasks.** Rework `assistant/prompts.js` around Lea and student/club Q&A. Explicitly separate the user request, club summary, and optional student userdata; instruct the model not to invent club facts and to identify missing context. Remove the product insight, shopping optimizer, manual item parser, food safety, product lookup, and Serne navigation/action instructions. Reduce the initial API to conversational Q&A and typed app-action intents; defer unrelated task endpoints.
4. **Create the initial React chat experience.** Add a compact, accessible chat UI to `src/App.jsx` (and styles in `src/index.css`) with message history, submit/loading/error states, and a client API adapter configured for the separate Node service. Send prior turns from the client on each request; keep server stateless. Include auth token forwarding and only send userdata when available/authorized. The club summary is passed in the agreed structured context field from its upstream source; do not fabricate one in this implementation.
5. **Add guarded action handling.** Define an allowlisted action-intent schema for club/section navigation, finding clubs/events, and join/register flows. The client should render only recognized intents and route navigation where a real destination exists. Search and join/register may be surfaced as intents, but must not claim success or mutate records until corresponding authenticated app APIs/screens exist. Keep these integrations isolated behind action handlers so the future app sections can plug in.
6. **Quarantine widgets for later.** Preserve a concise widget schema/reference section marked "PLACEHOLDER - NOT IMPLEMENTED". Gate generation behind a feature flag defaulting off; when off, prompts must explicitly prohibit `serne-widget`/widget blocks and the response parser must treat output as plain text plus validated action intents. Do not build a widget renderer in this scope.
7. **Add focused tests and operating notes.** Add Node tests for request validation, prompt composition and context separation, auth rejection, provider configuration/fallback response handling, action allowlisting, and widgets-off behavior. Update README with local startup, separate deployment/environment variables, auth expectations, context contract, and currently unsupported actions. No real user data or external model calls in tests.

**Relevant files**
- `assistant/index.js` - replace Deno handler with the Node API entry point and validated task routing.
- `assistant/llm.js` - retain/refactor OpenRouter completion and fallbacks; configure models externally and remove assumptions about missing files.
- `assistant/prompts.js` - replace Serne/food prompts and mark widget specification as future-only.
- `assistant/aiModels.js` - currently absent; do not add a hardcoded model chain. Remove the unresolved import from `assistant/llm.js` and read model IDs from server configuration/env.
- `assistant/` - add focused Node modules for schemas/auth/action validation and tests as justified by local design.
- `src/App.jsx` and `src/index.css` - add the chat surface and action-intent UI.
- `package.json` - add Node server/test scripts and only required server/test dependencies; keep Vite frontend scripts intact.
- `README.md` - document API deployment, configuration, request contexts, auth, and deferred functionality.

**Verification**
1. Run the Node test suite against valid/invalid requests, absent optional userdata, prompt-injection-like content in club summaries, and widgets disabled by default.
2. Run `npm run lint` and `npm run build`; add a dedicated assistant test script and run it independently.
3. Start the Node service and Vite frontend locally with a stubbed OpenRouter response; verify a chat turn, history round-trip, loading/error handling, auth rejection, recognized navigation intent, and safe handling of unsupported join/register actions.
4. Confirm no secrets are exposed to the client, no request context is persisted/logged, and the default prompt emits neither widget blocks nor legacy food/shopping behavior.

**Decisions**
- Product/domain: Clubhub student assistant named Lea; remove all food, health, product, and shopping-specific behavior.
- Runtime/provider: separate Node.js API; retain OpenRouter but receive model IDs/fallbacks later through configuration.
- Inputs: structured JSON with separate user message/history, AI-generated club summary, and optional userdata. Stateless service; the client supplies history per request.
- Auth: verify the app's JWT/session server-side; never trust a client-supplied identity for authorization.
- UI/actions: include a usable React chat UI. Support navigation, find clubs/events, and join/register as validated intents; actual data-changing flows require real app APIs and must not be simulated.
- Widgets: retain a clearly labeled future schema reference; feature flag defaults off and no renderer is included.
- Scope excluded: persistent assistant storage, real registration/search mutations absent app endpoints, widget rendering, product/health/shopping task types, and model/key diagnostics exposed to end users.

**Further Considerations**
1. The repository has no auth implementation or club/event screens/APIs yet. During implementation, identify the app's real JWT issuer/audience/verification keys; if they are not available, auth integration is a blocker and the local chat must use a development-only stub that cannot be deployed.
2. The exact club-summary and userdata object fields should be aligned with their owning app services before coding; the assistant plan defines an envelope, not invented domain fields.
3. The current repository has no test files or test script, so the first implementation should establish the smallest Node test setup that works with the chosen Node version.