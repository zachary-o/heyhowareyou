import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

export type RateLimitTier = "guest" | "user";

export type RateLimitInput = {
  identifier: string;
  tier: RateLimitTier;
};

export type RateLimitEnv = {
  url?: string;
  token?: string;
  nodeEnv?: string;
};

export type RateLimitResult = {
  allowed: boolean;
  retryAfterSeconds?: number;
};

const GUEST_LIMIT = 10;
const USER_LIMIT = 30;
const WINDOW = "1 h";
const PRODUCTION_FAIL_CLOSED_RETRY_SECONDS = 60;

function readRuntimeEnv(key: string): string | undefined {
  return typeof process !== "undefined" ? process.env?.[key] : undefined;
}

function getTrimmedHeader(headers: Headers, name: string): string | undefined {
  const value = headers.get(name)?.trim();
  return value && value.length > 0 ? value : undefined;
}

/**
 * Extracts the best-effort client IP from standard proxy and Cloudflare headers.
 */
export function getClientIp(headers: Headers): string {
  const cfIp = getTrimmedHeader(headers, "cf-connecting-ip");
  if (cfIp) return cfIp;

  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const firstIp = forwarded.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }

  const realIp = getTrimmedHeader(headers, "x-real-ip");
  if (realIp) return realIp;

  return "unknown";
}

function resolveUpstashConfig(env?: RateLimitEnv): {
  url?: string;
  token?: string;
  nodeEnv?: string;
} {
  if (env !== undefined) {
    return {
      url: env.url?.trim() || undefined,
      token: env.token?.trim() || undefined,
      nodeEnv: env.nodeEnv?.trim() || readRuntimeEnv("NODE_ENV")?.trim(),
    };
  }

  return {
    url: readRuntimeEnv("UPSTASH_REDIS_REST_URL")?.trim() || undefined,
    token: readRuntimeEnv("UPSTASH_REDIS_REST_TOKEN")?.trim() || undefined,
    nodeEnv: readRuntimeEnv("NODE_ENV")?.trim(),
  };
}

/**
 * Checks whether a request is within the configured Upstash sliding-window rate limit.
 * Fails closed in production when Redis credentials are missing, and fails open otherwise.
 */
export async function checkRateLimit(
  input: RateLimitInput,
  env?: RateLimitEnv
): Promise<RateLimitResult> {
  const { url, token, nodeEnv } = resolveUpstashConfig(env);

  if (!url || !token) {
    if (nodeEnv === "production") {
      return {
        allowed: false,
        retryAfterSeconds: PRODUCTION_FAIL_CLOSED_RETRY_SECONDS,
      };
    }
    return { allowed: true };
  }

  const redis = new Redis({ url, token });
  const maxRequests = input.tier === "user" ? USER_LIMIT : GUEST_LIMIT;
  const ratelimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(maxRequests, WINDOW),
    prefix: `ratelimit:${input.tier}`,
  });

  const key = `${input.tier}:${input.identifier}`;
  const result = await ratelimit.limit(key);

  if (result.success) {
    return { allowed: true };
  }

  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((result.reset - Date.now()) / 1000)
  );
  return { allowed: false, retryAfterSeconds };
}
