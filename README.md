# spotify-mcp

An MCP server that gives AI assistants (Claude, Cursor, etc.) full control of Spotify.

## Prerequisites

- Node.js 20+
- A Spotify account with **Premium** (required for all playback control)
- A Spotify Developer app (free to create)

## Spotify App Setup

1. Go to [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard) and create a new app
2. In the app settings, add all of these as Redirect URIs:
   ```
   http://127.0.0.1:8888/callback
   http://127.0.0.1:8889/callback
   http://127.0.0.1:8890/callback
   ```
   (The server tries ports 8888–8898 until it finds a free one)
3. Copy the **Client ID** — you'll need it below

## Installation

```bash
npm install
npm run build
```

## Claude Desktop Configuration

Add to `~/Library/Application Support/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "spotify": {
      "command": "node",
      "args": ["/absolute/path/to/spotify-mcp/dist/index.js"],
      "env": {
        "SPOTIFY_CLIENT_ID": "your_client_id_here"
      }
    }
  }
}
```

## First Run

On first use, the server will print a Spotify authorization URL to stderr. Open it in your browser and authorize the app. Tokens are stored at `~/.config/spotify-mcp/tokens.json` and auto-refreshed — you only need to authorize once.

To re-authorize: delete `~/.config/spotify-mcp/tokens.json` and restart.

## Tools

### Playback
| Tool | Description |
|------|-------------|
| `get_playback_state` | What's currently playing |
| `play` | Start/resume playback |
| `pause` | Pause playback |
| `skip_to_next` | Skip to next track |
| `skip_to_previous` | Skip to previous track |
| `seek` | Jump to position in track |
| `set_volume` | Set volume (0–100) |
| `set_repeat` | Set repeat mode (track/context/off) |
| `set_shuffle` | Toggle shuffle |
| `get_devices` | List available devices |
| `transfer_playback` | Switch to a different device |
| `get_queue` | View the playback queue |
| `add_to_queue` | Add a track to the queue |

### Search
| Tool | Description |
|------|-------------|
| `search` | Search for tracks, albums, artists, or playlists |

### Playlists
| Tool | Description |
|------|-------------|
| `get_my_playlists` | List your playlists |
| `get_playlist_tracks` | Tracks in a playlist |
| `create_playlist` | Create a new playlist |
| `add_tracks_to_playlist` | Add tracks to a playlist |
| `remove_tracks_from_playlist` | Remove tracks from a playlist |

### Library
| Tool | Description |
|------|-------------|
| `get_recently_played` | Recently played tracks |
| `get_top_tracks` | Your most-played tracks |
| `get_top_artists` | Your most-played artists |
| `save_tracks` | Save tracks to Liked Songs |
| `remove_saved_tracks` | Remove tracks from Liked Songs |
| `get_saved_tracks` | Browse your Liked Songs |

## Testing with MCP Inspector

```bash
SPOTIFY_CLIENT_ID=your_id npx @modelcontextprotocol/inspector node dist/index.js
```
