import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";

export interface Tokens {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

export function getTokenPath(): string {
  return process.env.SPOTIFY_MCP_TOKENS_PATH ?? join(homedir(), ".config", "spotify-mcp", "tokens.json");
}

export function readTokens(): Tokens | null {
  try {
    return JSON.parse(readFileSync(getTokenPath(), "utf-8")) as Tokens;
  } catch {
    return null;
  }
}

export function writeTokens(tokens: Tokens): void {
  const path = getTokenPath();
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(tokens, null, 2), "utf-8");
}

export function isExpired(tokens: Tokens): boolean {
  return tokens.expires_at - Date.now() < 60_000;
}

export async function refreshAccessToken(
  clientId: string,
  refreshToken: string
): Promise<Tokens> {
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
    client_id: clientId,
  });

  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  if (!res.ok) {
    throw new Error(`Token refresh failed: ${res.status} ${await res.text()}`);
  }

  const data = (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in: number;
  };

  const tokens: Tokens = {
    access_token: data.access_token,
    refresh_token: data.refresh_token ?? refreshToken,
    expires_at: Date.now() + data.expires_in * 1000,
  };

  writeTokens(tokens);
  return tokens;
}
