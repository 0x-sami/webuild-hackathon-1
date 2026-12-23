import { createHash, randomUUID } from "node:crypto";
import { createServer } from "node:http";

// A stand-in for 42's login, for tests only. `/oauth/authorize` logs in whoever `next.login` names.
export async function startFake42({ port = 0, uid, secret }) {
  const codes = new Map();
  const tokens = new Map();
  const next = { login: "samriver", deny: false, image: Buffer.from("a picture") };
  const photo = (login) => `http://127.0.0.1:${server.address().port}/photos/${login}.jpg`;
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, "http://localhost");
    const json = (status, body) => response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
    if (url.pathname === "/oauth/authorize") {
      const query = url.searchParams;
      const back = new URL(query.get("redirect_uri"));
      back.searchParams.set("state", query.get("state"));
      if (next.deny) back.searchParams.set("error", "access_denied");
      else {
        const code = randomUUID();
        codes.set(code, { login: next.login, challenge: query.get("code_challenge"), redirect: query.get("redirect_uri") });
        back.searchParams.set("code", code);
      }
      return response.writeHead(302, { Location: back.href }).end();
    }
    if (url.pathname === "/oauth/token") {
      let text = "";
      for await (const chunk of request) text += chunk;
      const body = new URLSearchParams(text);
      if (body.get("grant_type") === "client_credentials" && body.get("client_secret") === secret) {
        const token = randomUUID();
        tokens.set(token, null);
        return json(200, { access_token: token, token_type: "bearer", expires_in: 7200, scope: "public" });
      }
      const grant = codes.get(body.get("code"));
      codes.delete(body.get("code"));
      if (body.get("client_id") !== uid || body.get("client_secret") !== secret) return json(401, { error: "invalid_client" });
      const proof = createHash("sha256").update(body.get("code_verifier") ?? "").digest("base64url");
      if (!grant || grant.challenge !== proof || grant.redirect !== body.get("redirect_uri")) return json(401, { error: "invalid_grant" });
      const token = randomUUID();
      tokens.set(token, grant.login);
      return json(200, { access_token: token, token_type: "bearer", expires_in: 7200, scope: "public" });
    }
    const token = request.headers.authorization?.slice("Bearer ".length);
    // Like 42, photos are refused without a token.
    if (url.pathname.startsWith("/photos/")) {
      if (!tokens.has(token)) return json(403, {});
      if (url.pathname.includes("nophoto")) return json(404, {});
      return response.writeHead(200, { "Content-Type": "image/png" }).end(next.image);
    }
    const login = tokens.get(token);
    if (url.pathname !== "/v2/me" || !login) return json(401, { error: "The access token is invalid" });
    json(200, {
      id: [...login].reduce((sum, letter) => sum * 31 + letter.charCodeAt(0), 7) % 1_000_000,
      login,
      email: `${login}@student.42.fr`,
      displayname: `${login} Full Name`,
      usual_full_name: `${login} Full Name`,
      image: { link: photo(login), versions: { large: photo(login), medium: photo(login), small: photo(login), micro: photo(login) } },
      campus: [{ id: 1, name: "Paris" }, { id: 2, name: "Lyon" }],
      campus_users: [{ campus_id: 2, is_primary: true }],
    });
  });
  await new Promise((done) => server.listen(port, "127.0.0.1", done));
  return { url: `http://127.0.0.1:${server.address().port}`, next, close: () => { server.closeAllConnections(); server.close(); } };
}
