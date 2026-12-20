import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockLimit, mockRatelimitCtor, mockRedisCtor } = vi.hoisted(() => ({
  mockLimit: vi.fn(),
  mockRatelimitCtor: vi.fn(),
  mockRedisCtor: vi.fn(),
}));

vi.mock("@upstash/redis", () => {
  class MockRedis {
    static fromEnv = vi.fn(() => new MockRedis());
    constructor(...args: unknown[]) {
      mockRedisCtor(...args);
    }
  }
  return { Redis: MockRedis };
});

vi.mock("@upstash/ratelimit", () => {
  class MockRatelimit {
    static slidingWindow = vi.fn(() => "sliding-window");
    static fixedWindow = vi.fn(() => "fixed-window");
    static tokenBucket = vi.fn(() => "token-bucket");
    limit = mockLimit;
    constructor(...args: unknown[]) {
      mockRatelimitCtor(...args);
    }
  }
  return { Ratelimit: MockRatelimit };
});

import { checkRateLimit, getClientIp } from "@/lib/ratelimit";

describe("getClientIp", () => {
  it("prioritizes cf-connecting-ip over x-forwarded-for and x-real-ip", () => {
    const headers = new Headers({
      "cf-connecting-ip": " 198.51.100.10 ",
      "x-forwarded-for": "203.0.113.5, 203.0.113.6",
      "x-real-ip": "192.0.2.99",
    });

    expect(getClientIp(headers)).toBe("198.51.100.10");
  });

  it("extracts and trims the first IP from x-forwarded-for when cf-connecting-ip is absent", () => {
    const headers = new Headers({
      "x-forwarded-for": " 203.0.113.5 , 203.0.113.6 , 10.0.0.1 ",
      "x-real-ip": "192.0.2.99",
    });

    expect(getClientIp(headers)).toBe("203.0.113.5");
  });

  it("falls back to x-real-ip when cf-connecting-ip and x-forwarded-for are absent", () => {
    const headers = new Headers({
      "x-real-ip": " 192.0.2.99 ",
    });

    expect(getClientIp(headers)).toBe("192.0.2.99");
  });

  it('returns "unknown" when no IP headers are present or they are empty', () => {
    expect(getClientIp(new Headers())).toBe("unknown");
    expect(
      getClientIp(
        new Headers({
          "cf-connecting-ip": "   ",
          "x-forwarded-for": " , ",
          "x-real-ip": "",
        })
      )
    ).toBe("unknown");
  });
});

describe("checkRateLimit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("when Upstash env is missing", () => {
    it("fails open in development and test environments", async () => {
      for (const nodeEnv of ["development", "test"]) {
        for (const env of [
          { nodeEnv },
          { url: "https://redis.example.com", nodeEnv },
          { token: "secret-token", nodeEnv },
        ]) {
          const result = await checkRateLimit(
            { identifier: "198.51.100.1", tier: "guest" },
            env
          );
          expect(result).toEqual({ allowed: true });
        }
      }
      expect(mockLimit).not.toHaveBeenCalled();
    });

    it("fails closed with retryAfterSeconds: 60 in production", async () => {
      for (const env of [
        { nodeEnv: "production" },
        { url: "https://redis.example.com", nodeEnv: "production" },
        { token: "secret-token", nodeEnv: "production" },
      ]) {
        const result = await checkRateLimit(
          { identifier: "user_123", tier: "user" },
          env
        );
        expect(result).toEqual({ allowed: false, retryAfterSeconds: 60 });
      }
      expect(mockLimit).not.toHaveBeenCalled();
    });
  });

  describe("when Upstash env is present", () => {
    const env = {
      url: "https://upstash.example.com",
      token: "upstash-token",
      nodeEnv: "production",
    };

    it("returns { allowed: true } when limiter succeeds", async () => {
      mockLimit.mockResolvedValueOnce({
        success: true,
        limit: 10,
        remaining: 9,
        reset: Date.now() + 60_000,
        pending: Promise.resolve(),
      });

      const result = await checkRateLimit(
        { identifier: "203.0.113.10", tier: "guest" },
        env
      );

      expect(result).toEqual({ allowed: true });
      expect(mockLimit).toHaveBeenCalledTimes(1);
      expect(mockLimit.mock.calls[0]?.[0]).toContain("203.0.113.10");
    });

    it("returns { allowed: false, retryAfterSeconds } (>= 1) when limiter blocks", async () => {
      const now = Date.now();
      mockLimit.mockResolvedValueOnce({
        success: false,
        limit: 10,
        remaining: 0,
        reset: now + 25_000,
        pending: Promise.resolve(),
      });

      const result = await checkRateLimit(
        { identifier: "user_abc", tier: "user" },
        env
      );

      expect(result.allowed).toBe(false);
      expect(typeof result.retryAfterSeconds).toBe("number");
      expect(result.retryAfterSeconds).toBeGreaterThanOrEqual(1);
      expect(result.retryAfterSeconds).toBeLessThanOrEqual(30);
    });

    it("clamps retryAfterSeconds to at least 1 when reset is in the past or immediate", async () => {
      mockLimit.mockResolvedValueOnce({
        success: false,
        limit: 10,
        remaining: 0,
        reset: Date.now() - 5_000,
        pending: Promise.resolve(),
      });

      const result = await checkRateLimit(
        { identifier: "user_abc", tier: "user" },
        env
      );

      expect(result).toEqual({ allowed: false, retryAfterSeconds: 1 });
    });
  });
});
