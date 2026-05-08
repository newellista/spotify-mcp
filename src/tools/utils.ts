type ToolResult = {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
};

export function toolError(message: string): ToolResult {
  return { isError: true, content: [{ type: "text", text: message }] };
}

export async function tryCatch(fn: () => Promise<ToolResult>): Promise<ToolResult> {
  try {
    return await fn();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes("429")) {
      return toolError("Rate limited by Spotify. Wait a moment and try again.");
    }
    if (message.includes("401") || message.includes("403")) {
      return toolError(
        `Spotify auth error: ${message}. Delete ~/.config/spotify-mcp/tokens.json and restart the server to re-authenticate.`
      );
    }
    return toolError(`Spotify error: ${message}`);
  }
}
