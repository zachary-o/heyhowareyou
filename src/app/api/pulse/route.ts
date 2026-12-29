import {
  getPostHogConfig,
  isLikelyBotDimensions,
  isLikelyBotUserAgent,
} from "@/lib/analytics";
import { NextRequest, NextResponse } from "next/server";

const MAX_BODY_BYTES = 65_536;
const MAX_EVENT_NAME_LENGTH = 64;
const MAX_DISTINCT_ID_LENGTH = 200;

function extractClientIp(request: NextRequest): string | null {
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }

  return null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * First-party reverse proxy for PostHog events (/api/pulse -> PostHog /capture/).
 * Prevents ad blockers from dropping analytics while preserving GeoIP & User-Agent context.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const config = getPostHogConfig();
  if (!config) {
    return new NextResponse(null, { status: 204 });
  }

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  if (!rawBody) {
    return new NextResponse(null, { status: 400 });
  }
  if (rawBody.length > MAX_BODY_BYTES) {
    return new NextResponse(null, { status: 413 });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  if (!isPlainObject(parsed)) {
    return new NextResponse(null, { status: 400 });
  }

  const event = typeof parsed.event === "string" ? parsed.event.trim() : "";
  const distinctId =
    typeof parsed.distinct_id === "string" ? parsed.distinct_id.trim() : "";

  if (
    !event ||
    event.length > MAX_EVENT_NAME_LENGTH ||
    !distinctId ||
    distinctId.length > MAX_DISTINCT_ID_LENGTH
  ) {
    return new NextResponse(null, { status: 400 });
  }

  const rawProps = isPlainObject(parsed.properties) ? parsed.properties : {};
  const clientIp = extractClientIp(request);
  const userAgent = request.headers.get("user-agent")?.trim() || null;
  const payloadUserAgent =
    typeof rawProps.$raw_user_agent === "string"
      ? rawProps.$raw_user_agent.trim()
      : null;
  const effectiveUserAgent = payloadUserAgent || userAgent;

  if (
    isLikelyBotUserAgent(userAgent) ||
    isLikelyBotUserAgent(payloadUserAgent) ||
    isLikelyBotDimensions(
      {
        screenWidth:
          typeof rawProps.$screen_width === "number"
            ? rawProps.$screen_width
            : null,
        screenHeight:
          typeof rawProps.$screen_height === "number"
            ? rawProps.$screen_height
            : null,
        viewportWidth:
          typeof rawProps.$viewport_width === "number"
            ? rawProps.$viewport_width
            : null,
        viewportHeight:
          typeof rawProps.$viewport_height === "number"
            ? rawProps.$viewport_height
            : null,
      },
      effectiveUserAgent
    )
  ) {
    return new NextResponse(null, { status: 204 });
  }

  const properties: Record<string, unknown> = {
    ...rawProps,
    ...(clientIp ? { $ip: clientIp } : {}),
    ...(userAgent && !rawProps.$raw_user_agent
      ? { $raw_user_agent: userAgent }
      : {}),
  };

  const forwardPayload: Record<string, unknown> = {
    api_key: config.apiKey,
    event,
    distinct_id: distinctId,
    properties,
    ...(typeof parsed.timestamp === "string"
      ? { timestamp: parsed.timestamp }
      : {}),
  };

  const upstreamHeaders: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (clientIp) {
    upstreamHeaders["X-Forwarded-For"] = clientIp;
  }
  if (userAgent) {
    upstreamHeaders["User-Agent"] = userAgent;
  }

  try {
    const upstreamResponse = await fetch(`${config.host}/capture/`, {
      method: "POST",
      headers: upstreamHeaders,
      body: JSON.stringify(forwardPayload),
      signal:
        typeof AbortSignal !== "undefined" &&
        typeof AbortSignal.timeout === "function"
          ? AbortSignal.timeout(4000)
          : undefined,
    });

    return new NextResponse(null, {
      status: upstreamResponse.ok ? 204 : 502,
    });
  } catch {
    return new NextResponse(null, { status: 204 });
  }
}
