import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getSpotifyClient } from "../spotify/client.js";
import { toolError, tryCatch } from "./utils.js";

export function registerSearchTools(server: McpServer, clientId: string): void {
  server.tool(
    "search",
    "Search the Spotify catalog for tracks, albums, artists, or playlists. Use this when the user wants to find music, look up an artist, or get a Spotify URI to use with other tools (play, add_to_queue, etc.). Returns Spotify URIs which are required by playback and playlist tools.",
    {
      query: z
        .string()
        .describe("Search query — artist name, track title, album name, or any combination."),
      type: z
        .enum(["track", "album", "artist", "playlist"])
        .default("track")
        .describe("Type of item to search for. Defaults to 'track'."),
      limit: z
        .number()
        .int()
        .min(1)
        .max(10)
        .default(10)
        .describe("Number of results to return (1–10). Defaults to 10."),
    },
    async ({ query, type, limit }) =>
      tryCatch(async () => {
        const spotify = await getSpotifyClient(clientId);
        const results = await spotify.search(query, [type], undefined, limit as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10);

        const lines: string[] = [];
        let index = 1;

        if (type === "track" && results.tracks) {
          for (const track of results.tracks.items) {
            const artists = track.artists.map((a) => a.name).join(", ");
            lines.push(`${index++}. "${track.name}" by ${artists} — ${track.uri}`);
          }
        } else if (type === "album" && results.albums) {
          for (const album of results.albums.items) {
            const artists = album.artists.map((a) => a.name).join(", ");
            const year = album.release_date?.slice(0, 4) ?? "?";
            lines.push(`${index++}. "${album.name}" by ${artists} (${year}) — ${album.uri}`);
          }
        } else if (type === "artist" && results.artists) {
          for (const artist of results.artists.items) {
            lines.push(`${index++}. ${artist.name} — ${artist.uri}`);
          }
        } else if (type === "playlist" && results.playlists) {
          for (const playlist of results.playlists.items) {
            if (!playlist) continue;
            const owner = playlist.owner?.display_name ?? playlist.owner?.id ?? "Unknown";
            const p = playlist as unknown as { tracks?: { total?: number } };
            const trackCount = p.tracks?.total ?? "?";
            lines.push(`${index++}. "${playlist.name}" by ${owner} (${trackCount} tracks) — ${playlist.uri}`);
          }
        }

        if (!lines.length) {
          return toolError(`No ${type} results found for "${query}".`);
        }

        return { content: [{ type: "text" as const, text: lines.join("\n") }] };
      })
  );
}
