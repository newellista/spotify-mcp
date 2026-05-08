import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerPlaybackTools } from "./tools/playback.js";
import { registerSearchTools } from "./tools/search.js";
import { registerPlaylistTools } from "./tools/playlists.js";
import { registerLibraryTools } from "./tools/library.js";

const clientId = process.env.SPOTIFY_CLIENT_ID;
if (!clientId) {
  process.stderr.write("Error: SPOTIFY_CLIENT_ID environment variable is required.\n");
  process.exit(1);
}

const server = new McpServer({
  name: "spotify-mcp",
  version: "1.0.0",
});

registerPlaybackTools(server, clientId);
registerSearchTools(server, clientId);
registerPlaylistTools(server, clientId);
registerLibraryTools(server, clientId);

const transport = new StdioServerTransport();
await server.connect(transport);
