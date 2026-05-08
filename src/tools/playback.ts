import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getSpotifyClient } from "../spotify/client.js";
import { toolError, tryCatch } from "./utils.js";

function msToTime(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, "0")}`;
}

export function registerPlaybackTools(server: McpServer, clientId: string): void {
  server.tool(
    "get_playback_state",
    "Get the current Spotify playback state including track, artist, album, progress, device, volume, shuffle, and repeat. Use this when the user asks what's playing, or when you need current playback context before making changes.",
    {},
    async () =>
      tryCatch(async () => {
        const spotify = await getSpotifyClient(clientId);
        const state = await spotify.player.getPlaybackState();

        if (!state || !state.item) {
          return toolError("Nothing is currently playing on Spotify.");
        }

        const track = state.item;
        const isTrack = track.type === "track";
        const artists = isTrack && "artists" in track
          ? track.artists.map((a) => a.name).join(", ")
          : "Unknown";
        const album = isTrack && "album" in track ? track.album.name : "";
        const progress = msToTime(state.progress_ms ?? 0);
        const duration = msToTime(track.duration_ms);
        const device = state.device;

        const lines = [
          `Now playing: "${track.name}" by ${artists}`,
          album ? `Album: ${album}` : null,
          `Progress: ${progress} / ${duration}`,
          `Device: ${device.name} (${device.type?.toLowerCase()}) — volume ${device.volume_percent ?? "?"}%`,
          `Shuffle: ${state.shuffle_state ? "on" : "off"} | Repeat: ${state.repeat_state}`,
        ].filter(Boolean);

        return { content: [{ type: "text" as const, text: lines.join("\n") }] };
      })
  );

  server.tool(
    "play",
    "Start or resume Spotify playback. Use when the user says 'play', 'resume', or wants to start a specific track, album, playlist, or artist. Requires Spotify Premium. If no arguments are given, resumes current playback.",
    {
      context_uri: z
        .string()
        .optional()
        .describe(
          "Spotify URI of an album, playlist, or artist to play (e.g. 'spotify:album:...'). Mutually exclusive with uris — do not provide both."
        ),
      uris: z
        .array(z.string())
        .optional()
        .describe(
          "One or more Spotify track URIs to play directly (e.g. ['spotify:track:...']). Mutually exclusive with context_uri."
        ),
      offset: z
        .number()
        .int()
        .optional()
        .describe(
          "Zero-based index of the track within the context to start from. Only valid when context_uri is provided."
        ),
      device_id: z
        .string()
        .optional()
        .describe(
          "ID of the device to play on (from get_devices). Omit to use the currently active device."
        ),
    },
    async ({ context_uri, uris, offset, device_id }) =>
      tryCatch(async () => {
        const spotify = await getSpotifyClient(clientId);
        await spotify.player.startResumePlayback(
          device_id ?? "",
          context_uri,
          uris,
          offset !== undefined ? { position: offset } : undefined
        );
        return { content: [{ type: "text" as const, text: "Playback started." }] };
      })
  );

  server.tool(
    "pause",
    "Pause Spotify playback. Use when the user asks to pause or stop the music. Requires Spotify Premium.",
    {
      device_id: z
        .string()
        .optional()
        .describe("ID of the device to pause. Omit to use the currently active device."),
    },
    async ({ device_id }) =>
      tryCatch(async () => {
        const spotify = await getSpotifyClient(clientId);
        await spotify.player.pausePlayback(device_id ?? "");
        return { content: [{ type: "text" as const, text: "Playback paused." }] };
      })
  );

  server.tool(
    "skip_to_next",
    "Skip to the next track in the queue or playlist. Use when the user says 'next', 'skip', or 'skip this song'. Requires Spotify Premium.",
    {
      device_id: z
        .string()
        .optional()
        .describe("ID of the device. Omit to use the currently active device."),
    },
    async ({ device_id }) =>
      tryCatch(async () => {
        const spotify = await getSpotifyClient(clientId);
        await spotify.player.skipToNext(device_id ?? "");
        return { content: [{ type: "text" as const, text: "Skipped to next track." }] };
      })
  );

  server.tool(
    "skip_to_previous",
    "Skip to the previous track. Use when the user says 'previous', 'back', or 'go back'. Requires Spotify Premium.",
    {
      device_id: z
        .string()
        .optional()
        .describe("ID of the device. Omit to use the currently active device."),
    },
    async ({ device_id }) =>
      tryCatch(async () => {
        const spotify = await getSpotifyClient(clientId);
        await spotify.player.skipToPrevious(device_id ?? "");
        return { content: [{ type: "text" as const, text: "Skipped to previous track." }] };
      })
  );

  server.tool(
    "seek",
    "Seek to a position in the currently playing track. Use when the user wants to jump to a specific time (e.g. 'go to 1 minute 30 seconds'). Requires Spotify Premium.",
    {
      position_ms: z
        .number()
        .int()
        .min(0)
        .describe("Position in milliseconds to seek to. Convert from seconds: multiply by 1000."),
      device_id: z
        .string()
        .optional()
        .describe("ID of the device. Omit to use the currently active device."),
    },
    async ({ position_ms, device_id }) =>
      tryCatch(async () => {
        const spotify = await getSpotifyClient(clientId);
        await spotify.player.seekToPosition(position_ms, device_id ?? "");
        return { content: [{ type: "text" as const, text: `Seeked to ${msToTime(position_ms)}.` }] };
      })
  );

  server.tool(
    "set_volume",
    "Set the Spotify playback volume. Use when the user asks to change, increase, or decrease volume. Requires Spotify Premium.",
    {
      volume_percent: z
        .number()
        .int()
        .min(0)
        .max(100)
        .describe("Volume level from 0 (mute) to 100 (maximum)."),
      device_id: z
        .string()
        .optional()
        .describe("ID of the device. Omit to use the currently active device."),
    },
    async ({ volume_percent, device_id }) =>
      tryCatch(async () => {
        const spotify = await getSpotifyClient(clientId);
        await spotify.player.setPlaybackVolume(volume_percent, device_id ?? "");
        return { content: [{ type: "text" as const, text: `Volume set to ${volume_percent}%.` }] };
      })
  );

  server.tool(
    "set_repeat",
    "Set the repeat mode for Spotify playback. 'track' repeats the current track, 'context' repeats the current album/playlist, 'off' disables repeat. Requires Spotify Premium.",
    {
      state: z
        .enum(["track", "context", "off"])
        .describe("Repeat mode: 'track' (repeat current song), 'context' (repeat album/playlist), 'off' (no repeat)."),
      device_id: z
        .string()
        .optional()
        .describe("ID of the device. Omit to use the currently active device."),
    },
    async ({ state, device_id }) =>
      tryCatch(async () => {
        const spotify = await getSpotifyClient(clientId);
        await spotify.player.setRepeatMode(state, device_id ?? "");
        return { content: [{ type: "text" as const, text: `Repeat set to '${state}'.` }] };
      })
  );

  server.tool(
    "set_shuffle",
    "Enable or disable shuffle for Spotify playback. Requires Spotify Premium.",
    {
      state: z.boolean().describe("true to enable shuffle, false to disable it."),
      device_id: z
        .string()
        .optional()
        .describe("ID of the device. Omit to use the currently active device."),
    },
    async ({ state, device_id }) =>
      tryCatch(async () => {
        const spotify = await getSpotifyClient(clientId);
        await spotify.player.togglePlaybackShuffle(state, device_id ?? "");
        return { content: [{ type: "text" as const, text: `Shuffle ${state ? "enabled" : "disabled"}.` }] };
      })
  );

  server.tool(
    "get_devices",
    "List all available Spotify Connect devices (speakers, computers, phones, etc.). Use this when the user asks which devices are available, or when you need a device_id to transfer playback.",
    {},
    async () =>
      tryCatch(async () => {
        const spotify = await getSpotifyClient(clientId);
        const { devices } = await spotify.player.getAvailableDevices();

        if (!devices.length) {
          return toolError("No active Spotify devices found. Open Spotify on a device first.");
        }

        const lines = devices.map(
          (d) =>
            `${d.name} (${d.type?.toLowerCase()}) [${d.id}]${d.is_active ? " — active" : ""}`
        );
        return { content: [{ type: "text" as const, text: lines.join("\n") }] };
      })
  );

  server.tool(
    "transfer_playback",
    "Transfer Spotify playback to a different device. Use when the user wants to switch which device is playing (e.g. 'play on my TV', 'switch to my phone'). Requires Spotify Premium.",
    {
      device_id: z
        .string()
        .describe("ID of the device to transfer playback to. Get device IDs from get_devices."),
      play: z
        .boolean()
        .optional()
        .describe(
          "If true, start playing immediately after transfer. If false (default), keep current play/pause state."
        ),
    },
    async ({ device_id, play }) =>
      tryCatch(async () => {
        const spotify = await getSpotifyClient(clientId);
        await spotify.player.transferPlayback([device_id], play ?? false);
        return { content: [{ type: "text" as const, text: `Playback transferred to device ${device_id}.` }] };
      })
  );

  server.tool(
    "get_queue",
    "Get the current Spotify playback queue — what's playing now and what's coming next. Use when the user asks 'what's up next', 'show me the queue', or similar.",
    {},
    async () =>
      tryCatch(async () => {
        const spotify = await getSpotifyClient(clientId);
        const queue = await spotify.player.getUsersQueue();

        const lines: string[] = [];

        if (queue.currently_playing) {
          const current = queue.currently_playing;
          const artists =
            "artists" in current
              ? current.artists.map((a) => a.name).join(", ")
              : "Unknown";
          lines.push(`Now playing: "${current.name}" by ${artists}`);
        }

        const next = queue.queue.slice(0, 10);
        if (next.length) {
          lines.push("\nUp next:");
          next.forEach((item, i) => {
            const artists =
              "artists" in item ? item.artists.map((a) => a.name).join(", ") : "Unknown";
            lines.push(`${i + 1}. "${item.name}" by ${artists}`);
          });
        }

        if (!lines.length) {
          return toolError("Queue is empty.");
        }

        return { content: [{ type: "text" as const, text: lines.join("\n") }] };
      })
  );

  server.tool(
    "add_to_queue",
    "Add a track or episode to the Spotify playback queue. Use when the user says 'queue this song', 'add X to queue', or 'play X after this'. Requires Spotify Premium.",
    {
      uri: z
        .string()
        .describe(
          "Spotify URI of the track or episode to add (e.g. 'spotify:track:...'). Get URIs from the search tool."
        ),
      device_id: z
        .string()
        .optional()
        .describe("ID of the device. Omit to use the currently active device."),
    },
    async ({ uri, device_id }) =>
      tryCatch(async () => {
        const spotify = await getSpotifyClient(clientId);
        await spotify.player.addItemToPlaybackQueue(uri, device_id ?? "");
        return { content: [{ type: "text" as const, text: `Added to queue: ${uri}` }] };
      })
  );
}
