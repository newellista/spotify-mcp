import { rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const testDir = join(tmpdir(), `spotify-mcp-test-${process.pid}`);
const testTokensPath = join(testDir, "tokens.json");

process.env.SPOTIFY_MCP_TOKENS_PATH = testTokensPath;

const { readTokens, writeTokens, isExpired } = await import("./tokens.js");

afterEach(() => {
  if (existsSync(testDir)) {
    rmSync(testDir, { recursive: true, force: true });
  }
});

describe("readTokens", () => {
  it("returns null when no tokens file exists", () => {
    expect(readTokens()).toBeNull();
  });
});

describe("writeTokens / readTokens round-trip", () => {
  it("persists and retrieves tokens", () => {
    const tokens = {
      access_token: "test_access",
      refresh_token: "test_refresh",
      expires_at: Date.now() + 3600_000,
    };
    writeTokens(tokens);
    expect(readTokens()).toEqual(tokens);
  });

  it("creates the config directory if it does not exist", () => {
    const tokens = {
      access_token: "x",
      refresh_token: "y",
      expires_at: Date.now() + 3600_000,
    };
    writeTokens(tokens);
    expect(existsSync(testDir)).toBe(true);
  });
});

describe("isExpired", () => {
  it("returns false when tokens expire in the future (beyond 60s buffer)", () => {
    const tokens = {
      access_token: "x",
      refresh_token: "y",
      expires_at: Date.now() + 120_000,
    };
    expect(isExpired(tokens)).toBe(false);
  });

  it("returns true when tokens are already expired", () => {
    const tokens = {
      access_token: "x",
      refresh_token: "y",
      expires_at: Date.now() - 1000,
    };
    expect(isExpired(tokens)).toBe(true);
  });

  it("returns true when tokens expire within the 60s buffer window", () => {
    const tokens = {
      access_token: "x",
      refresh_token: "y",
      expires_at: Date.now() + 30_000,
    };
    expect(isExpired(tokens)).toBe(true);
  });
});
