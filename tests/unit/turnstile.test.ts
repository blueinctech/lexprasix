import { afterEach, describe, expect, it, vi } from "vitest";
import { verifyTurnstile } from "@/lib/security/turnstile";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function mockSiteverify(success: boolean) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success, "error-codes": success ? [] : ["invalid-input-response"] })));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("verifyTurnstile", () => {
  it("skips the check when no secret key is set", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "");
    const fetchMock = mockSiteverify(false);
    expect(await verifyTurnstile(undefined)).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a missing token without calling Cloudflare", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "secret");
    const fetchMock = mockSiteverify(true);
    expect(await verifyTurnstile("")).toBe(false);
    expect(await verifyTurnstile(null)).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the token, secret and IP to siteverify", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "secret");
    const fetchMock = mockSiteverify(true);
    expect(await verifyTurnstile("tok", "203.0.113.9")).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
    const body = init.body as URLSearchParams;
    expect(body.get("secret")).toBe("secret");
    expect(body.get("response")).toBe("tok");
    expect(body.get("remoteip")).toBe("203.0.113.9");
  });

  it("fails when Cloudflare rejects the token or is unreachable", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "secret");
    mockSiteverify(false);
    expect(await verifyTurnstile("bad")).toBe(false);
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("offline"))));
    expect(await verifyTurnstile("tok")).toBe(false);
  });
});
