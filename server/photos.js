const TYPES = new Set(["image/gif", "image/jpeg", "image/png", "image/webp"]);
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_KEPT = 300;
const RETRY_MS = 60_000;
const TIMEOUT_MS = 10_000;

// 42 only gives photos to requests that carry a 42 token, so browsers cannot load them directly. This
// fetches them with the app's own token and keeps the recent ones in memory.
export function createPhotos({ api, clientId, clientSecret }) {
  const hosts = new Set(["cdn.intra.42.fr", new URL(api).host]);
  const kept = new Map();
  let token = null;

  const getToken = async () => {
    if (token && token.expires > Date.now()) return token.value;
    const response = await fetch(new URL("/oauth/token", api), {
      method: "POST",
      body: new URLSearchParams({ grant_type: "client_credentials", client_id: clientId, client_secret: clientSecret }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`42 answered ${response.status} to the photo token request`);
    const { access_token: value, expires_in: seconds } = await response.json();
    token = { value, expires: Date.now() + (seconds - 60) * 1000 };
    return value;
  };

  const download = async (url, again = true) => {
    // A redirect could lead anywhere, and the token must only ever reach 42.
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${await getToken()}` },
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if ((response.status === 401 || response.status === 403) && again) {
      token = null;
      return download(url, false);
    }
    const type = response.headers.get("content-type")?.split(";")[0].trim();
    if (!response.ok || !TYPES.has(type)) throw new Error(`42 answered ${response.status} (${type}) to a photo request`);
    const body = Buffer.from(await response.arrayBuffer());
    if (body.length > MAX_BYTES) throw new Error("a photo from 42 is too large");
    return { type, body };
  };

  return {
    accepts(url) {
      try {
        return hosts.has(new URL(url).host);
      } catch {
        return false;
      }
    },
    // Resolves to { type, body }, or null when 42 has no usable photo.
    get(url) {
      const found = kept.get(url);
      if (found && found.retryAt > Date.now()) return found.photo;
      const entry = { retryAt: Infinity };
      entry.photo = download(url).catch((error) => {
        console.error(`Photo not loaded: ${error.message}`);
        entry.retryAt = Date.now() + RETRY_MS;
        return null;
      });
      kept.delete(url);
      kept.set(url, entry);
      if (kept.size > MAX_KEPT) kept.delete(kept.keys().next().value);
      return entry.photo;
    },
  };
}
