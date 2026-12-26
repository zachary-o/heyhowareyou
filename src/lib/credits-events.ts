export const FLAMES_UPDATED_EVENT = "flames:updated";

export type ClerkGetToken = () => Promise<string | null>;

let latestKnownCredits: number | null = null;
let inFlightCreditsFetch: Promise<number | null> | null = null;
const listeners = new Set<() => void>();

function notifyListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeCredits(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getLatestKnownCredits(): number | null {
  return latestKnownCredits;
}

export function seedKnownCredits(credits: number | null): void {
  if (latestKnownCredits === credits) return;
  latestKnownCredits = credits;
  notifyListeners();
}

/**
 * Broadcasts the latest Flames credit balance across client components (e.g. HomeClient <-> AppHeader).
 */
export function emitFlamesUpdated(credits: number): void {
  latestKnownCredits = credits;
  notifyListeners();
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<{ credits: number }>(FLAMES_UPDATED_EVENT, {
      detail: { credits },
    })
  );
}

/**
 * Fetches the authenticated user's Flames balance after awaiting a fresh Clerk session token.
 * Deduplicates concurrent requests and skips the network call when no valid session token exists,
 * preventing 401 console errors during Clerk's 60-second __session cookie refresh window.
 */
export async function syncCreditsFromServer(
  getToken: ClerkGetToken,
  options?: { force?: boolean }
): Promise<number | null> {
  if (!options?.force && latestKnownCredits !== null) {
    return latestKnownCredits;
  }

  if (inFlightCreditsFetch) {
    return inFlightCreditsFetch;
  }

  inFlightCreditsFetch = (async () => {
    try {
      const token = await getToken();
      if (!token) {
        return null;
      }

      const res = await fetch("/api/credits", {
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        return null;
      }

      const data = (await res.json().catch(() => ({}))) as {
        credits?: number;
      };
      const nextCredits = typeof data.credits === "number" ? data.credits : 0;
      emitFlamesUpdated(nextCredits);
      return nextCredits;
    } catch {
      return null;
    } finally {
      inFlightCreditsFetch = null;
    }
  })();

  return inFlightCreditsFetch;
}
