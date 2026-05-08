import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getSpotifyClient } from "../spotify/client.js";
import { toolError, tryCatch } from "./utils.js";

export function registerLibraryTools(server: McpServer, clientId: string): void {
  server.tool(
    "get_recently_played",
    "Get the user's recently played Spotify tracks. Use when the user asks 'what did I listen to recently', 'show my history', or similar.",
    {
      limit: z
        .number()
        .int()
        .min(1)
        .max(50)
        .default(20)
        .describe("Number of recent tracks to return (1–50). Defaults to 20."),
    },
    async ({ limit }) =>
      tryCatch(async () => {
        const spotify = await getSpotifyClient(clientId);
        const result = await spotify.player.getRecentlyPlayedTracks(limit as never);

        if (!result.items.length) {
          return toolError("No recently played tracks found.");
        }

        const lines = result.items.map((item, i) => {
          const track = item.track;
          const artists = track.artists.map((a) => a.name).join(", ");
          const playedAt = new Date(item.played_at).toLocaleString();
          return `${i + 1}. "${track.name}" by ${artists} — played ${playedAt} — ${track.uri}`;
        });

        return { content: [{ type: "text" as const, text: lines.join("\n") }] };
      })
  );

  server.tool(
    "get_top_tracks",
    "Get the user's top Spotify tracks for a given time period. Use when the user asks 'what are my most played songs', 'show my top tracks', or similar.",
    {
      time_range: z
        .enum(["short_term", "medium_term", "long_term"])
        .default("medium_term")
        .describe(
          "Time range: 'short_term' = last 4 weeks, 'medium_term' = last 6 months, 'long_term' = all time. Defaults to 'medium_term'."
        ),
      limit: z
        .number()
        .int()
        .min(1)
        .max(50)
        .default(20)
        .describe("Number of top tracks to return (1–50). Defaults to 20."),
    },
    async ({ time_range, limit }) =>
      tryCatch(async () => {
        const spotify = await getSpotifyClient(clientId);
        const result = await spotify.currentUser.topItems("tracks", time_range, limit as never);

        if (!result.items.length) {
          return toolError("No top tracks found for this time range.");
        }

        const lines = result.items.map((track, i) => {
          const artists = track.artists.map((a) => a.name).join(", ");
          return `${i + 1}. "${track.name}" by ${artists} — ${track.uri}`;
        });

        return { content: [{ type: "text" as const, text: lines.join("\n") }] };
      })
  );

  server.tool(
    "get_top_artists",
    "Get the user's top Spotify artists for a given time period. Use when the user asks 'who do I listen to most', 'show my top artists', or similar.",
    {
      time_range: z
        .enum(["short_term", "medium_term", "long_term"])
        .default("medium_term")
        .describe(
          "Time range: 'short_term' = last 4 weeks, 'medium_term' = last 6 months, 'long_term' = all time. Defaults to 'medium_term'."
        ),
      limit: z
        .number()
        .int()
        .min(1)
        .max(50)
        .default(20)
        .describe("Number of top artists to return (1–50). Defaults to 20."),
    },
    async ({ time_range, limit }) =>
      tryCatch(async () => {
        const spotify = await getSpotifyClient(clientId);
        const result = await spotify.currentUser.topItems("artists", time_range, limit as never);

        if (!result.items.length) {
          return toolError("No top artists found for this time range.");
        }

        const lines = result.items.map((artist, i) => {
          return `${i + 1}. ${artist.name} — ${artist.uri}`;
        });

        return { content: [{ type: "text" as const, text: lines.join("\n") }] };
      })
  );

  server.tool(
    "save_tracks",
    "Save tracks to the user's Spotify library (Liked Songs). Use when the user says 'like this song', 'save this track', or 'add to my library'.",
    {
      uris: z
        .array(z.string())
        .min(1)
        .describe("Array of Spotify track URIs to save (e.g. ['spotify:track:...']). Get URIs from the search tool or get_playback_state."),
    },
    async ({ uris }) =>
      tryCatch(async () => {
        const spotify = await getSpotifyClient(clientId);
        const ids = uris.map((uri) => uri.split(":").pop()!);
        await spotify.currentUser.tracks.saveTracks(ids);
        return {
          content: [{ type: "text" as const, text: `Saved ${uris.length} track(s) to your library.` }],
        };
      })
  );

  server.tool(
    "remove_saved_tracks",
    "Remove tracks from the user's Spotify library (Liked Songs). Use when the user says 'unlike', 'remove from library', or 'unsave'. Confirm before removing if there is any ambiguity.",
    {
      uris: z
        .array(z.string())
        .min(1)
        .describe("Array of Spotify track URIs to remove from the library."),
    },
    async ({ uris }) =>
      tryCatch(async () => {
        const spotify = await getSpotifyClient(clientId);
        const ids = uris.map((uri) => uri.split(":").pop()!);
        await spotify.currentUser.tracks.removeSavedTracks(ids);
        return {
          content: [{ type: "text" as const, text: `Removed ${uris.length} track(s) from your library.` }],
        };
      })
  );

  server.tool(
    "get_saved_tracks",
    "Get tracks saved in the user's Spotify library (Liked Songs). Use when the user asks 'show my liked songs', 'what's in my library', or similar.",
    {
      limit: z
        .number()
        .int()
        .min(1)
        .max(50)
        .default(20)
        .describe("Number of saved tracks to return (1–50). Defaults to 20."),
      offset: z
        .number()
        .int()
        .min(0)
        .default(0)
        .describe("Pagination offset. Defaults to 0."),
    },
    async ({ limit, offset }) =>
      tryCatch(async () => {
        const spotify = await getSpotifyClient(clientId);
        const result = await spotify.currentUser.tracks.savedTracks(limit as never, offset);

        if (!result.items.length) {
          return toolError("No saved tracks found.");
        }

        const lines = result.items.map((item, i) => {
          const track = item.track;
          const artists = track.artists.map((a) => a.name).join(", ");
          return `${offset + i + 1}. "${track.name}" by ${artists} — ${track.uri}`;
        });

        if (result.total > offset + limit) {
          lines.push(`\n(${result.total - offset - limit} more — use offset=${offset + limit} to see more)`);
        }

        return { content: [{ type: "text" as const, text: lines.join("\n") }] };
      })
  );
}
