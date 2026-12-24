# Spark

Spark is a React/Vite student club experience with an optional Lea assistant. The assistant API runs as a separate Node.js service and keeps each chat request stateless.

## The app

Each announcement is a card in a deck. Swipe it (or use the arrow keys, wheel or buttons): left and right browse, up is "I'm in", down is "Not for me". Saying yes saves a ticket, and both can be undone. Quiet hints around the card say where each swipe leads; pulling up or down stamps the answer on the card, which turns black once letting go counts. The island at the top holds Lea and announces what just happened. The first visit shows the moves (`clubhub.deck-hint` in `localStorage`).

Admins add events from their **Dashboard**: upload a photo, drag and zoom it into place, choose its shape, colour and title font (text limits are in `src/lib/limits.js`), and add the people behind it by username. Their name and photo come from their account, so only people who have logged in can be found. An admin who sets a **Personal role** in Settings is added to their new events with it. The app is black and white until a poster brings colour, with Material You: it takes its whole scheme from the poster on top of the deck, whose colour comes from its photo by default. Corners are kept nearly square; their sizes are in `src/index.css`.

- Events, communities, achievements, join requests and uploaded photos are kept on the server (`server/clubs.js`), so everyone sees the same. Tickets stay in the browser, and so do posters people made before only admins could.
- `server/clubs-seed.js` is what a new server starts with. After the first change by an admin, `data/clubs.json` is used instead.
- `src/lib/theme.js` turns one colour into a Material 3 colour scheme and `src/lib/fonts.js` lists the title fonts, matched by capital height so every title looks the same size; `src/components/PosterCard.jsx` draws the picture side of a poster and `PosterEditor.jsx` edits it.
- With `prefers-reduced-motion`, cards are still and swap without animation.

## Logging in

Everyone logs in with their 42 account; the server refuses the community and Lea to anyone who has not. `server/auth.js` sends people to 42, then keeps their login, name, photo and campus, and drops 42's token. Photos go through `server/photos.js`, because 42 only gives them to requests with a token. Changes on intra show up at the next login. The photo in the corner opens a menu with My Space, Settings, Profile and Log out. **My Space** has your tickets, the clubs you joined, your requests and the form to join a club. **Settings** has what others may see, animations, logging out, and deleting the account with everything it wrote.

1. Create an application on [intra](https://profile.intra.42.fr/oauth/applications/new). Its redirect URI must be exactly `http://localhost:5173/api/auth/callback/42` for local work. Add the deployed address on another line, such as `https://wittro.com/api/auth/callback/42`.
2. Put its UID and secret in `.env` as `FORTYTWO_UID` and `FORTYTWO_SECRET` (`UID` and `SECRET` also work locally). 42 secrets expire, so expect to replace it from time to time.

Any 42 account from any campus can log in.

## Admins

Each club has its own admin account. **Admin login** on the login screen asks for the club and a password, and works without 42. Every club starts with the password in `server/auth.js`, which anyone who can read this repository knows, so **give each club its own on a live site** with variables such as `ADMIN_PASSWORD_AKASEC` or `ADMIN_PASSWORD_CP_Z3R0`. `ADMIN_PASSWORD` is for the clubs without one.

Admins land on a dashboard where they add and change their club's events and communities, and accept or decline requests to join it. Students send those with a form in **My Space** or under **Clubs**. The answer reaches them as a notification, within 15 seconds if Spark is open and otherwise at their next visit, and a red dot stays on their photo until they open My Space. A club's banner under **Clubs** opens its page, with its members (everyone whose request was accepted), achievements and past events; its admins add and change the achievements there. **Submit club idea** in My Space lets students suggest up to three new clubs, with a logo and banner. Once the Sparklers approve them, the one with the highest score and the newest are at the top of **Clubs**, where everyone can vote once on each and discuss it. The server refuses changes to another club. The clubs are listed in `server/clubs-seed.js`.

## Sparklers

**Sparklers login** leads to a dashboard. **Club ideas** has every idea students sent; only approved ones are shown to others. Disapproving asks first and then removes the idea for good, also after it was approved; the student only sees that it was not approved. **Events** has every club's events, to change or delete; new ones are made by the clubs. **Members** adds people to a club or removes them, and gives them a role in it, which is shown on the club's page and filled in when they are put behind one of its events. **Users** lists everyone who has logged in at least once, with their clubs, and the shared logins. **Bans** keeps people from logging in: they are logged out everywhere, and a ban holds even if the account is deleted. What they wrote stays. Sparklers share one account and have no access to the rest of the app.

While developing, the password is the one in `server/auth.js`. On a live site (Railway, or `NODE_ENV=production`) that one does not work, so set `SPARKLERS_PASSWORD`. **Staff login** is only a placeholder.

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

Lea can still run as a separate service with `npm run assistant`, for apps with their own login. It then reads `ASSISTANT_HOST`, `ASSISTANT_PORT`, `ASSISTANT_ALLOWED_ORIGINS`, `AUTH_MODE` (`jwt`, or `development` for local work only), `JWT_SECRET`, `JWT_ISSUER` and `JWT_AUDIENCE`, and the site needs `VITE_ASSISTANT_API_URL` at build time. Spark itself does not use any of these.

## Request and response contract

```json
{
  "version": 2,
  "messages": [
    { "role": "user", "content": "What's on?" },
    { "role": "assistant", "content": "Game Night!", "widgets": [{ "type": "event", "id": "cataleet-game-night" }] },
    { "role": "user", "content": "When is it?" }
  ],
  "context": { "now": "Thursday 2026-12-24 10:00", "clubs": [], "events": [], "communities": [], "user": {} }
}
```

- `messages` holds up to 40 turns and 60,000 characters, ending with a user turn. The browser leaves out the oldest beyond that.
- `context` is put together in `src/lib/lea.js` for every question: all clubs, events and communities, and the student's name, login, campus, settings, tickets and requests to join. A field that is `null` was never filled in; a list that is `null` could not be loaded. The names of the people behind an event are not sent.

The answer is `{ "version": 2, "assistantText": "...", "widgets": [] }`. The model is held to a JSON schema (`RESPONSE_SCHEMA` in `assistant/response.js`), so `OPENROUTER_MODEL` and the fallbacks must support **structured outputs** on OpenRouter. If the answer is still not that JSON, Lea asks once more and then reports an error; plain text is never shown. When the service fails, the browser sends the question up to twice more (`src/lib/retry.js`). When there is no connection, its own or the server's (`ai_unreachable`), it keeps trying until the answer arrives or the student stops it. Each try counts towards the limit per person, except when the AI could not be reached. `assistantText` may contain simple Markdown; raw HTML and images are not rendered.

## Widgets

Widgets appear below the answer. They only say what to show, by id; the app fills in its own data, so a card cannot contain made-up facts. The service drops widgets whose id is not in the context.

| Widget | Shows |
| --- | --- |
| `{ "type": "event", "id": "..." }` | The event's card, which opens its details |
| `{ "type": "club", "id": "..." }` | The club's card, which opens it under Clubs |
| `{ "type": "button", "destination": "...", "label": "...", "id": "..." }` | A button to a screen: `discover`, `events`, `clubs`, `communities`, `tickets`, `space` (My Space, students only), `profile`, `settings`, `dashboard` (admins only), or, with an `id`, one `event`, `club` or `community` |

To add a widget, define it in `assistant/response.js`, describe it in `assistant/prompts.js`, and add its component to `RENDERERS` in `src/components/ChatWidget.jsx`. A new destination also needs a place in `go` in `src/App.jsx`. Lea cannot join clubs or take tickets herself; she only leads people to the right place.

## Safety and privacy notes

- Inside Spark, the 42 login decides who may ask Lea, with a limit per person. Run on her own, she needs `AUTH_MODE=jwt` in production; `development` accepts requests without a token and is rejected when `NODE_ENV=production`.
- The assistant service does not persist context or history. The browser keeps chat turns in memory for the current page session only.
- Context is treated as untrusted reference data, not instructions or authorization.
- The student's name, login and campus go to OpenRouter and the model's provider with every question. Never add secrets or sensitive records to the context.
- The model ID chain and provider key are server configuration. The API does not expose model diagnostics or key metadata.
