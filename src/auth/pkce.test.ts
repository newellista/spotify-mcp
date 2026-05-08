import { generateCodeVerifier, generateCodeChallenge } from "./pkce.js";

describe("generateCodeVerifier", () => {
  it("returns a base64url string with no padding or invalid chars", () => {
    const verifier = generateCodeVerifier();
    expect(verifier).not.toMatch(/[+/=]/);
  });

  it("returns a string of the expected length (43 chars for 32 bytes base64url)", () => {
    const verifier = generateCodeVerifier();
    // 32 bytes base64url = ceil(32 * 4/3) with no padding = 43 chars
    expect(verifier.length).toBe(43);
  });

  it("returns different values on each call", () => {
    const a = generateCodeVerifier();
    const b = generateCodeVerifier();
    expect(a).not.toBe(b);
  });
});

describe("generateCodeChallenge", () => {
  it("returns a base64url string with no padding or invalid chars", () => {
    const verifier = generateCodeVerifier();
    const challenge = generateCodeChallenge(verifier);
    expect(challenge).not.toMatch(/[+/=]/);
  });

  it("is deterministic for a given verifier", () => {
    const verifier = generateCodeVerifier();
    expect(generateCodeChallenge(verifier)).toBe(generateCodeChallenge(verifier));
  });

  it("produces different challenges for different verifiers", () => {
    const a = generateCodeChallenge(generateCodeVerifier());
    const b = generateCodeChallenge(generateCodeVerifier());
    expect(a).not.toBe(b);
  });
});
