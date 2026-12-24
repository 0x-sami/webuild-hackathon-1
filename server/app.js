import { resolve } from "node:path";
import { createAssistantServer } from "../assistant/index.js";
import { createAuth } from "./auth.js";
import { createClubs } from "./clubs.js";
import { createCommunity } from "./community.js";
import { rateLimit, sendError } from "./http.js";

const CHAT_PATH = "/api/v1/chat";
const LOCAL_ORIGINS = "http://localhost:5173,http://127.0.0.1:5173";

// Everything Spark does on the server: the logins, the clubs, the community and Lea. `handle` works as
// middleware, so `npm run dev` and `npm start` run exactly the same thing.
export function createApp({ env }) {
  const data = resolve(env.CLUBHUB_DATA || env.RAILWAY_VOLUME_MOUNT_PATH || "data");
  const auth = createAuth({ env, file: `${data}/accounts.json` });
  const clubs = createClubs({ folder: data, auth });
  const community = createCommunity({ file: `${data}/community.json`, auth });

  // Lea is asked in-process, after the login check below, so her own token check is not used.
  const checkQuestions = rateLimit(30, 10 * 60_000);
  const lea = createAssistantServer({
    env: {
      ...env,
      AUTH_MODE: "development",
      NODE_ENV: "development",
      ASSISTANT_ALLOWED_ORIGINS: `${env.ASSISTANT_ALLOWED_ORIGINS || LOCAL_ORIGINS},${auth.origins}`,
    },
    authenticate: async (request) => auth.userOf(request),
  });
  const chat = (request, response, next) => {
    if (new URL(request.url ?? "/", "http://localhost").pathname !== CHAT_PATH) return next();
    try {
      // Every answer costs money, so there is a limit per person.
      const takeBack = checkQuestions(auth.requireUser(request).id);
      // Unless the AI could not be reached: that cost nothing, and the browser keeps trying.
      response.on("finish", () => { if (response.statusCode === 504) takeBack(); });
    } catch (error) {
      return sendError(response, error);
    }
    lea.emit("request", request, response);
  };

  return {
    configured: auth.configured,
    redirects: auth.redirects,
    handle: (request, response, next) =>
      auth.handle(request, response, () =>
        clubs.handle(request, response, () => community.handle(request, response, () => chat(request, response, next)))),
    close: () => community.close(),
  };
}
