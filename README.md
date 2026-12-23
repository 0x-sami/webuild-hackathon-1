# ClubHub

ClubHub is a React/Vite student club experience with an optional Lea assistant. The assistant API runs as a separate Node.js service and keeps each chat request stateless.

## The app

Each announcement is a card in a deck. Swipe it (or use the arrow keys, wheel or buttons): left and right browse, up is "I'm in", down is "Not for me". Saying yes saves a ticket, and both can be undone. Quiet hints around the card say where each swipe leads; pulling up or down stamps the answer on the card, which turns black once letting go counts. The island at the top holds Lea and announces what just happened. The first visit shows the moves (`clubhub.deck-hint` in `localStorage`).

Admins add events from their **Dashboard**: upload a photo, drag and zoom it into place, choose its shape, colour and title font (text limits are in `src/lib/limits.js`), and list the people behind it. Pages are black on off-white; each poster adds one soft colour, taken from the photo by default.

- Events, communities, join requests and uploaded photos are kept on the server (`server/clubs.js`), so everyone sees the same. Tickets stay in the browser, and so do posters people made before only admins could.
- `server/clubs-seed.js` is what a new server starts with. After the first change by an admin, `data/clubs.json` is used instead.
- `src/lib/theme.js` turns a colour into a poster's ink and `src/lib/fonts.js` lists the title fonts, matched by capital height so every title looks the same size; `src/components/PosterCard.jsx` draws the picture side of a poster and `PosterEditor.jsx` edits it.
- With `prefers-reduced-motion`, cards are still and swap without animation.

## Logging in

Everyone logs in with their 42 account; the server refuses the community and Lea to anyone who has not. `server/auth.js` sends people to 42, then keeps their login, name, photo and campus, and drops 42's token. Photos go through `server/photos.js`, because 42 only gives them to requests with a token. Changes on intra show up at the next login. The photo in the corner opens a menu with Settings, Tickets, Profile and Log out. **Settings** has what others may see, animations, logging out, and deleting the account with everything it wrote.

1. Create an application on [intra](https://profile.intra.42.fr/oauth/applications/new). Its redirect URI must be exactly `http://localhost:5173/api/auth/callback/42` for local work. Add the deployed address on another line, such as `https://wittro.com/api/auth/callback/42`.
2. Put its UID and secret in `.env` as `FORTYTWO_UID` and `FORTYTWO_SECRET` (`UID` and `SECRET` also work locally). 42 secrets expire, so expect to replace it from time to time.

Any 42 account from any campus can log in.

## Admins

Each club has its own admin account. **Admin login** on the login screen asks for the club and a password, and works without 42. Every club starts with the password in `server/auth.js`, which anyone who can read this repository knows, so **give each club its own on a live site** with variables such as `ADMIN_PASSWORD_AKASEC` or `ADMIN_PASSWORD_CP_Z3R0`. `ADMIN_PASSWORD` is for the clubs without one.

Admins land on a dashboard where they add and change their club's events and communities, and accept or decline requests to join it. Members send those with a form under **Clubs**. The server refuses changes to another club. The clubs are listed in `server/clubs-seed.js`.

## Communities

**Communities** lists General and the clubs' communities, which admins manage; opening one shows its live chat, which everyone can read and write in. Every poster has **Threads** (comments with likes and replies) beside its details. `server/community.js` sends messages live and takes the name and photo from the login, never from the browser. People can delete their own messages; there are no moderators.

Accounts, messages, clubs and photos are kept in `data/` (not committed). That suits one server; several copies at once would need a database.

## Run locally

Use Node.js 22.9 or newer.

```sh
npm install
cp .env.example .env   # then fill in the 42 and OpenRouter keys
npm run dev
```

Everything runs at `http://localhost:5173`. `npm run lint` checks the code, `npm run test:server` tests the login and community against a stand-in for 42, and `npm run test:assistant` tests Lea, both without outside requests. `npm run build` and then `npm start` runs the production version.

## Deploy on Railway

The `Dockerfile` and `railway.json` are picked up automatically.

1. Create a project from this GitHub repository.
2. In **Settings → Networking**, generate a domain.
3. Attach a **volume** to the service, mounted at `/data`. Without it, accounts, messages and everything admins made are lost on every deploy.
4. In **Variables**, add `FORTYTWO_UID`, `FORTYTWO_SECRET`, an `ADMIN_PASSWORD_…` for each club, and `OPENROUTER_API_KEY` (and `OPENROUTER_MODEL` if you use another model). Do not copy `AUTH_MODE` or `NODE_ENV`.
5. Set `WITTRO_URI` to `https://wittro.com/api/auth/callback/42`, add `wittro.com` as a custom domain, and check that the same address is in the redirect URIs of the 42 application. The deploy log prints the exact address.

`PORT`, the public address and the volume's path come from Railway. Visitors who open Railway's own address are sent to `wittro.com` to log in. Keep it at one replica.

## Server settings

| Variable | Required | Description |
| --- | --- | --- |
| `FORTYTWO_UID`, `FORTYTWO_SECRET` | Yes | The 42 application's credentials. Server only. |
| `WITTRO_URI` | On Railway | Where 42 sends people back on the live site. Must match intra exactly. `FORTYTWO_REDIRECT_URI` does the same, and takes several separated by commas. `localhost:5173` always works locally. |
| `OPENROUTER_API_KEY` | For Lea | OpenRouter key. Server only. |
| `OPENROUTER_MODEL` | No | Defaults to `deepseek/deepseek-chat`. |
| `OPENROUTER_FALLBACK_MODELS` | No | Comma-separated models to try next, in order. |
| `CLUBHUB_DATA` | No | Folder for accounts and messages. Defaults to Railway's volume, or `data`. |
| `HOST`, `PORT` | No | For `npm start`. Default to `127.0.0.1` and `5173`. |

Lea can still run as a separate service with `npm run assistant`, for apps with their own login. It then reads `ASSISTANT_HOST`, `ASSISTANT_PORT`, `ASSISTANT_ALLOWED_ORIGINS`, `AUTH_MODE` (`jwt`, or `development` for local work only), `JWT_SECRET`, `JWT_ISSUER` and `JWT_AUDIENCE`, and the site needs `VITE_ASSISTANT_API_URL` at build time. ClubHub itself does not use any of these.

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

The service drops unknown widgets and fields, and any item whose title does not appear in the request's `clubSummary` or `userData`. By default the frontend sends the clubs and events on the posters, without the names of the people behind them; `getClubSummary()` replaces that. To add a widget, define it in `WIDGET_SCHEMAS` (`assistant/response.js`), describe it in `assistant/prompts.js`, and add its component to `RENDERERS` (`src/components/ChatWidget.jsx`).

## Actions and deferred integrations

The assistant can suggest navigation to club/event areas, finding clubs/events, joining a club, or registering for an event. The app has club and event screens, but no search service or authenticated mutation APIs, and the chat does not render suggested actions yet. It never claims a membership or registration succeeded.

## Safety and privacy notes

- Inside ClubHub, the 42 login decides who may ask Lea, with a limit per person. Run on her own, she needs `AUTH_MODE=jwt` in production; `development` accepts requests without a token and is rejected when `NODE_ENV=production`.
- The assistant service does not persist context or history. The browser keeps chat turns in memory for the current page session only.
- Context is treated as untrusted reference data, not instructions or authorization.
- Never send secrets, sensitive student records, or userdata unless the app has an authorized source and a clear need to include it.
- The model ID chain and provider key are server configuration. The API does not expose model diagnostics or key metadata.
