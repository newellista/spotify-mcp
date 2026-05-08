import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getSpotifyClient } from "../spotify/client.js";
import { toolError, tryCatch } from "./utils.js";

function extractPlaylistId(idOrUri: string): string {
  if (idOrUri.startsWith("spotify:playlist:")) {
    return idOrUri.split(":")[2];
  }
  return idOrUri;
}

export function registerPlaylistTools(server: McpServer, clientId: string): void {
  server.tool(
    "get_my_playlists",
    "List the current user's Spotify playlists. Use when the user asks 'show my playlists', 'what playlists do I have', or when you need a playlist URI to use with other tools.",
    {
      limit: z
        .number()
        .int()
        .min(1)
        .max(50)
        .default(20)
        .describe("Number of playlists to return (1–50). Defaults to 20."),
      offset: z
        .number()
        .int()
        .min(0)
        .default(0)
        .describe("Pagination offset — number of playlists to skip. Defaults to 0."),
    },
    async ({ limit, offset }) =>
      tryCatch(async () => {
        const spotify = await getSpotifyClient(clientId);
        const result = await spotify.currentUser.playlists.playlists(limit as never, offset);

        if (!result.items.length) {
          return toolError("No playlists found.");
        }

        const lines = result.items.map(
          (p, i) =>
            `${offset + i + 1}. "${p.name}" — ${p.tracks?.total ?? "?"} tracks — ${p.uri}`
        );

        if (result.total > offset + limit) {
          lines.push(`\n(${result.total - offset - limit} more — use offset=${offset + limit} to see more)`);
        }

        return { content: [{ type: "text" as const, text: lines.join("\n") }] };
      })
  );

  server.tool(
    "get_playlist_tracks",
    "Get the tracks in a specific Spotify playlist. Use when the user asks what's in a playlist, or when you need track URIs from a playlist.",
    {
      playlist_id: z
        .string()
        .describe(
          "Spotify playlist ID or URI (e.g. '37i9dQZF1DXcBWIGoYBM5M' or 'spotify:playlist:...')."
        ),
      limit: z
        .number()
        .int()
        .min(1)
        .max(50)
        .default(20)
        .describe("Number of tracks to return (1–50). Defaults to 20."),
      offset: z
        .number()
        .int()
        .min(0)
        .default(0)
        .describe("Pagination offset. Defaults to 0."),
    },
    async ({ playlist_id, limit, offset }) =>
      tryCatch(async () => {
        const spotify = await getSpotifyClient(clientId);
        const id = extractPlaylistId(playlist_id);
        const result = await spotify.playlists.getPlaylistItems(id, undefined, undefined, limit as never, offset);

        if (!result.items.length) {
          return toolError("Playlist is empty or not found.");
        }

        const lines = result.items
          .filter((item) => item.track)
          .map((item, i) => {
            const track = item.track!;
            const artists =
              "artists" in track ? track.artists.map((a) => a.name).join(", ") : "Unknown";
            return `${offset + i + 1}. "${track.name}" by ${artists} — ${track.uri}`;
          });

        if (result.total > offset + limit) {
          lines.push(`\n(${result.total - offset - limit} more — use offset=${offset + limit} to see more)`);
        }

        return { content: [{ type: "text" as const, text: lines.join("\n") }] };
      })
  );

  server.tool(
    "create_playlist",
    "Create a new Spotify playlist for the current user. Use when the user asks to create or make a new playlist.",
    {
      name: z.string().describe("Name for the new playlist."),
      description: z
        .string()
        .optional()
        .describe("Optional description for the playlist."),
      public: z
        .boolean()
        .optional()
        .default(false)
        .describe("Whether the playlist is public. Defaults to false (private)."),
    },
    async ({ name, description, public: isPublic }) =>
      tryCatch(async () => {
        const spotify = await getSpotifyClient(clientId);
        const me = await spotify.currentUser.profile();
        const playlist = await spotify.playlists.createPlaylist(me.id, {
          name,
          description: description ?? "",
          public: isPublic ?? false,
        });
        return {
          content: [
            {
              type: "text" as const,
              text: `Playlist created: "${playlist.name}" — ${playlist.uri}`,
            },
          ],
        };
      })
  );

  server.tool(
    "add_tracks_to_playlist",
    "Add tracks to a Spotify playlist. Use when the user asks to add songs to a playlist. Get track URIs from the search tool first.",
    {
      playlist_id: z
        .string()
        .describe(
          "Spotify playlist ID or URI. Get playlist URIs from get_my_playlists."
        ),
      uris: z
        .array(z.string())
        .min(1)
        .describe("Array of Spotify track URIs to add (e.g. ['spotify:track:...']). Get URIs from the search tool."),
      position: z
        .number()
        .int()
        .min(0)
        .optional()
        .describe(
          "Zero-based position to insert tracks at. Omit to append to the end of the playlist."
        ),
    },
    async ({ playlist_id, uris, position }) =>
      tryCatch(async () => {
        const spotify = await getSpotifyClient(clientId);
        const id = extractPlaylistId(playlist_id);
        await spotify.playlists.addItemsToPlaylist(id, uris, position);
        return {
          content: [
            {
              type: "text" as const,
              text: `Added ${uris.length} track(s) to playlist.`,
            },
          ],
        };
      })
  );

  server.tool(
    "remove_tracks_from_playlist",
    "Remove tracks from a Spotify playlist. Use when the user asks to delete or remove songs from a playlist. This action is irreversible — confirm with the user before calling if there is any ambiguity.",
    {
      playlist_id: z
        .string()
        .describe("Spotify playlist ID or URI."),
      uris: z
        .array(z.string())
        .min(1)
        .describe("Array of Spotify track URIs to remove from the playlist."),
    },
    async ({ playlist_id, uris }) =>
      tryCatch(async () => {
        const spotify = await getSpotifyClient(clientId);
        const id = extractPlaylistId(playlist_id);
        await spotify.playlists.removeItemsFromPlaylist(id, {
          tracks: uris.map((uri) => ({ uri })),
        });
        return {
          content: [
            {
              type: "text" as const,
              text: `Removed ${uris.length} track(s) from playlist.`,
            },
          ],
        };
      })
  );
}
