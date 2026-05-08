import { createServer } from "node:http";
import { execSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { generateCodeVerifier, generateCodeChallenge } from "./pkce.js";
import { writeTokens, type Tokens } from "./tokens.js";

const SCOPES = [
  "user-read-playback-state",
  "user-modify-playback-state",
  "user-read-currently-playing",
  "playlist-read-private",
  "playlist-modify-public",
  "playlist-modify-private",
  "user-library-read",
  "user-library-modify",
  "user-top-read",
  "user-read-recently-played",
].join(" ");

async function findFreePort(start = 8888, end = 8898): Promise<number> {
  for (let port = start; port <= end; port++) {
    const free = await new Promise<boolean>((resolve) => {
      const server = createServer();
      server.listen(port, "127.0.0.1", () => {
        server.close(() => resolve(true));
      });
      server.on("error", () => resolve(false));
    });
    if (free) return port;
  }
  throw new Error(`No free port found between ${start} and ${end}`);
}

function waitForCallback(port: number): Promise<{ code: string; state: string }> {
  return new Promise((resolve, reject) => {
    const server = createServer((req, res) => {
      const url = new URL(req.url ?? "/", `http://127.0.0.1:${port}`);
      const code = url.searchParams.get("code");
      const state = url.searchParams.get("state");
      const error = url.searchParams.get("error");

      res.writeHead(200, { "Content-Type": "text/html" });
      if (code && state) {
        res.end("<html><body><h2>Spotify authorization successful. You can close this tab.</h2></body></html>");
        server.close();
        resolve({ code, state });
      } else {
        res.end(`<html><body><h2>Authorization failed: ${error ?? "unknown error"}</h2></body></html>`);
        server.close();
        reject(new Error(`OAuth error: ${error ?? "missing code"}`));
      }
    });

    server.listen(port, "127.0.0.1");
    server.on("error", reject);
  });
}

async function exchangeCodeForTokens(
  clientId: string,
  code: string,
  verifier: string,
  redirectUri: string
): Promise<Tokens> {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri,
    client_id: clientId,
    code_verifier: verifier,
  });

  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  if (!res.ok) {
    throw new Error(`Token exchange failed: ${res.status} ${await res.text()}`);
  }

  const data = (await res.json()) as {
    access_token: string;
    refresh_token: string;
    expires_in: number;
  };

  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + data.expires_in * 1000,
  };
}

export async function startAuthFlow(clientId: string): Promise<void> {
  const verifier = generateCodeVerifier();
  const challenge = generateCodeChallenge(verifier);
  const state = randomBytes(16).toString("hex");
  const port = await findFreePort();
  const redirectUri = `http://127.0.0.1:${port}/callback`;

  const authUrl = new URL("https://accounts.spotify.com/authorize");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("scope", SCOPES);
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("code_challenge_method", "S256");
  authUrl.searchParams.set("code_challenge", challenge);

  process.stderr.write(`\nSpotify authorization required.\nOpen this URL in your browser:\n\n${authUrl.toString()}\n\n`);

  try {
    execSync(`open "${authUrl.toString()}"`, { stdio: "ignore" });
  } catch {
    // Non-macOS or open failed — user must open manually
  }

  const { code, state: returnedState } = await waitForCallback(port);

  if (returnedState !== state) {
    throw new Error("OAuth state mismatch — possible CSRF attack");
  }

  const tokens = await exchangeCodeForTokens(clientId, code, verifier, redirectUri);
  writeTokens(tokens);

  process.stderr.write("Authorization complete. Tokens saved.\n\n");
}
