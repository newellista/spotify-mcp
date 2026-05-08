import { SpotifyApi } from "@spotify/web-api-ts-sdk";
import { readTokens, isExpired, refreshAccessToken } from "../auth/tokens.js";
import { startAuthFlow } from "../auth/callback.js";

export async function getSpotifyClient(clientId: string): Promise<SpotifyApi> {
  let tokens = readTokens();

  if (!tokens) {
    await startAuthFlow(clientId);
    tokens = readTokens();
    if (!tokens) throw new Error("Auth flow completed but no tokens found");
  }

  if (isExpired(tokens)) {
    tokens = await refreshAccessToken(clientId, tokens.refresh_token);
  }

  return SpotifyApi.withAccessToken(clientId, {
    access_token: tokens.access_token,
    token_type: "Bearer",
    expires_in: Math.floor((tokens.expires_at - Date.now()) / 1000),
    refresh_token: tokens.refresh_token,
  });
}
