import { NextRequest, NextResponse } from "next/server";
import { FLAMES_BY_ITEM } from "@/consts";
import { jsonError, parseJsonBody, requireAuth } from "@/lib/api-helpers";

type CheckoutRequestBody = {
  item?: unknown;
};

type PaddleTransactionResponse = {
  data?: {
    id?: string;
  };
  error?: {
    detail?: string;
  };
};

function isValidCheckoutItem(item: unknown): item is string {
  return (
    typeof item === "string" &&
    (item === "top_openers" ||
      Object.prototype.hasOwnProperty.call(FLAMES_BY_ITEM, item))
  );
}

function resolvePaddlePriceId(item: string): string | null {
  const priceMap: Record<string, string | undefined> = {
    top_openers: process.env.PADDLE_PRICE_TOP_OPENERS,
    flames_15: process.env.PADDLE_PRICE_FLAMES_15,
    flames_35: process.env.PADDLE_PRICE_FLAMES_35,
    flames_100: process.env.PADDLE_PRICE_FLAMES_100,
  };

  const priceId = priceMap[item]?.trim();
  return priceId && priceId.length > 0 ? priceId : null;
}

function resolveAppUrl(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  return configured && configured.length > 0
    ? configured.replace(/\/+$/, "")
    : "http://localhost:3000";
}

/**
 * Creates a Paddle checkout transaction for Flame packs or Top Openers access.
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  const authResult = await requireAuth();
  if (!authResult.ok) return authResult.response;
  const userId = authResult.data;

  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.response;

  const body = parsed.data as CheckoutRequestBody | null;
  const item = typeof body === "object" && body !== null ? body.item : undefined;
  if (!isValidCheckoutItem(item)) {
    return jsonError("Invalid item.", 400);
  }

  const priceId = resolvePaddlePriceId(item);
  if (!priceId) {
    return jsonError("Checkout price is not configured.", 500);
  }

  const apiKey = process.env.PADDLE_API_KEY?.trim();
  if (!apiKey) {
    return jsonError("Paddle API key is not configured.", 500);
  }

  const appUrl = resolveAppUrl();
  const redirectUrl =
    item === "top_openers"
      ? `${appUrl}/explore?success=true`
      : `${appUrl}/?purchased=true`;

  const paddleEnv = process.env.PADDLE_ENV?.trim().toLowerCase();
  const isSandbox =
    paddleEnv === "sandbox" ||
    (paddleEnv !== "production" && process.env.NODE_ENV === "development");
  const baseUrl = isSandbox
    ? "https://sandbox-api.paddle.com"
    : "https://api.paddle.com";
  const checkoutBase = isSandbox
    ? "https://sandbox-buy.paddle.com"
    : "https://buy.paddle.com";

  let res: Response;
  try {
    res = await fetch(`${baseUrl}/transactions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        items: [{ price_id: priceId, quantity: 1 }],
        custom_data: { userId, item },
        checkout: { url: redirectUrl },
      }),
    });
  } catch {
    return jsonError("Failed to connect to Paddle.", 502);
  }

  let data: PaddleTransactionResponse | null = null;
  try {
    data = (await res.json()) as PaddleTransactionResponse;
  } catch {
    data = null;
  }

  const transactionId = data?.data?.id;
  if (!res.ok || !transactionId) {
    return jsonError(data?.error?.detail ?? "Paddle error.", 502);
  }

  return NextResponse.json({
    url: `${checkoutBase}/checkout/${transactionId}`,
  });
}
