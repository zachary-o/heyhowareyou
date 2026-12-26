"use client";

export type PaddleEnvironment = "sandbox" | "production";

export type PaddleCheckoutParams = {
  transactionId: string;
  successUrl: string;
  environment: PaddleEnvironment;
};

type PaddleGlobal = {
  Environment: {
    set: (env: PaddleEnvironment) => void;
  };
  Initialize: (options: { token: string }) => void;
  Checkout: {
    open: (options: {
      transactionId: string;
      settings?: {
        displayMode?: "overlay" | "inline";
        theme?: "light" | "dark";
        successUrl?: string;
      };
    }) => void;
  };
};

declare global {
  interface Window {
    Paddle?: PaddleGlobal;
  }
}

const PADDLE_SCRIPT_URL = "https://cdn.paddle.com/paddle/v2/paddle.js";

let scriptLoadPromise: Promise<PaddleGlobal> | null = null;
let initializedEnv: PaddleEnvironment | null = null;

function loadPaddleScript(): Promise<PaddleGlobal> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Paddle Checkout is only available in the browser."));
  }

  if (window.Paddle) {
    return Promise.resolve(window.Paddle);
  }

  if (scriptLoadPromise) {
    return scriptLoadPromise;
  }

  scriptLoadPromise = new Promise<PaddleGlobal>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${PADDLE_SCRIPT_URL}"]`
    );

    const handleLoad = () => {
      if (window.Paddle) {
        resolve(window.Paddle);
      } else {
        scriptLoadPromise = null;
        reject(new Error("Paddle.js loaded but Paddle global was not found."));
      }
    };

    const handleError = () => {
      scriptLoadPromise = null;
      reject(new Error("Failed to load Paddle Checkout script."));
    };

    if (existing) {
      existing.addEventListener("load", handleLoad, { once: true });
      existing.addEventListener("error", handleError, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = PADDLE_SCRIPT_URL;
    script.async = true;
    script.addEventListener("load", handleLoad, { once: true });
    script.addEventListener("error", handleError, { once: true });
    document.head.appendChild(script);
  });

  return scriptLoadPromise;
}

/**
 * Loads Paddle.js v2 on demand, initializes it with the client token,
 * and opens the light overlay checkout for a server-created transaction.
 */
export async function openPaddleCheckout({
  transactionId,
  successUrl,
  environment,
}: PaddleCheckoutParams): Promise<void> {
  const token = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN?.trim();
  if (!token) {
    throw new Error("Paddle client token is not configured.");
  }

  const paddle = await loadPaddleScript();

  if (initializedEnv !== environment) {
    if (environment === "sandbox") {
      paddle.Environment.set("sandbox");
    }
    paddle.Initialize({ token });
    initializedEnv = environment;
  }

  paddle.Checkout.open({
    transactionId,
    settings: {
      displayMode: "overlay",
      theme: "light",
      successUrl,
    },
  });
}
