export const FLAMES_UPDATED_EVENT = "flames:updated";

/**
 * Broadcasts the latest Flames credit balance across client components (e.g. HomeClient -> MobileHeader).
 */
export function emitFlamesUpdated(credits: number): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<{ credits: number }>(FLAMES_UPDATED_EVENT, {
      detail: { credits },
    })
  );
}
