# ClubHub

ClubHub is a React/Vite student club experience with an optional Lea assistant. The assistant API runs as a separate Node.js service and keeps each chat request stateless.

## Run locally

Use Node.js 20.6 or newer. Install the project dependencies, copy `.env.example` to `.env`, configure the provider key and model IDs, then run the frontend and assistant in separate terminals:

```sh
npm install
cp .env.example .env
npm run dev
npm run assistant
```

The Vite app runs at `http://localhost:5173`, and the assistant listens at `http://127.0.0.1:8787`. `npm run test:assistant` runs the API, contract, authentication, and provider tests without external model requests. `npm run lint` and `npm run build` check the frontend.

## Assistant service configuration

The assistant service is deployed independently from Vite. Its environment variables are:

| Variable | Required | Description |
| --- | --- | --- |
| `ASSISTANT_HOST` | No | Bind address; defaults to `127.0.0.1`. Set an appropriate interface for your deployment. |
| `ASSISTANT_PORT` | No | Port; defaults to `8787`. |
| `ASSISTANT_ALLOWED_ORIGINS` | No | Comma-separated exact browser origins. Defaults to the local Vite origins (`localhost` and `127.0.0.1` on port 5173). |
| `OPENROUTER_API_KEY` | Yes for chat | Server-only OpenRouter API key. Never expose this to Vite or the browser. |
| `OPENROUTER_MODEL` | No | Primary OpenRouter model ID. Defaults to `deepseek/deepseek-chat`. |
| `OPENROUTER_FALLBACK_MODELS` | No | Comma-separated fallback model IDs in priority order. |
| `AUTH_MODE` | Yes | `jwt` for deployment, `development` for local work only. Defaults to `jwt` if omitted. |
| `JWT_SECRET` | Production | At least 32 characters; the private HS256 signing secret used by the app's auth system. Do not generate an unrelated secret and expect it to verify the app's tokens. |
| `JWT_ISSUER` | Recommended | Expected `iss` claim when the app issues JWTs. |
| `JWT_AUDIENCE` | Recommended | Expected `aud` claim when the app issues JWTs. |
| `NODE_ENV` | Deployment | Set to `production` for deployed instances. Development auth is rejected in production. |
| `VITE_ASSISTANT_API_URL` | No | Frontend URL for `POST /api/v1/chat`; defaults to the local service URL. |

The API accepts version 1 requests at `POST /api/v1/chat`. Production requires an `Authorization: Bearer <JWT>` token signed with HS256, with a valid `exp` claim and any configured issuer/audience claims. Align the signing secret and claims with the app's real identity provider before deployment. The repository does not yet include an auth issuer or signing-key integration; if the app uses a different signing algorithm or an external key set, production auth integration must be completed rather than bypassed.

## Request and response contract

```json
{
  "version": 1,
  "messages": [
    { "role": "user", "content": "How can I find a club?" }
  ],
  "context": {
    "clubSummary": "Optional upstream-generated summary.",
    "userData": { "optional": "authorized student context" }
  }
}
```

`messages` contains up to 20 user/assistant turns; the latest must be a user turn. `context` is optional and its fields are kept separate: `clubSummary` is a string, and `userData` is bounded JSON supplied only by the owning app after authorization. The frontend integration may expose `window.clubhubAssistant.getAccessToken()`, `getClubSummary()`, and `getAssistantUserData()`; the latter should only return data the user has authorized for this use. No summary, userdata, or history is fabricated by the assistant.

Responses have `{ "version": 1, "assistantText": "...", "actions": [], "widgets": [] }`. The service validates suggested actions against a small allowlist. It does not persist requests or log conversation/context contents. Request bodies and context fields have size and shape limits.

`assistantText` may contain simple Markdown, which the chat renders; raw HTML and images are not rendered.

Pass `sendAssistantMessage` to the chat component:

```jsx
import { sendAssistantMessage } from "./assistantApi";

<DynamicIsland onSend={sendAssistantMessage} />
```

It takes the conversation as `{ role: "user" | "assistant", content: string }` turns, ending with a user message, and resolves to `{ assistantText, actions, widgets }`.

## Widgets

Lea can show clubs and events as cards below its answer. Each widget has the shape `{ "type": "widget", "name": "...", "payload": { ... } }`:

| Name | Payload | Item fields (only `title` is required) |
| --- | --- | --- |
| `club_list` | `{ "clubs": [...] }` | `title`, `description`, `details` |
| `event_list` | `{ "events": [...] }` | `title`, `description`, `date`, `time`, `location`, `clubName`, `details` |

The service drops unknown widgets and fields, and any item whose title does not appear in the request's `clubSummary` or `userData`. **No cards appear until the app supplies that context.** To add a widget, define it in `WIDGET_SCHEMAS` (`assistant/response.js`), describe it in `assistant/prompts.js`, and add its component to `RENDERERS` (`src/components/ChatWidget.jsx`).

## Actions and deferred integrations

The assistant can suggest navigation to club/event areas, finding clubs/events, joining a club, or registering for an event. This repository does not yet have those screens, search services, or authenticated mutation APIs. The UI therefore renders only recognized suggestions and clearly reports that these actions are not connected; it does not navigate to nonexistent pages or claim a membership/registration succeeded.

## Safety and privacy notes

- Production must use `AUTH_MODE=jwt`; the local development mode accepts requests without a token and is rejected when `NODE_ENV=production`. Set `AUTH_MODE=development` explicitly in a local `.env` file.
- The assistant service does not persist context or history. The browser keeps chat turns in memory for the current page session only.
- Context is treated as untrusted reference data, not instructions or authorization.
- Never send secrets, sensitive student records, or userdata unless the app has an authorized source and a clear need to include it.
- The model ID chain and provider key are server configuration. The API does not expose model diagnostics or key metadata.
