export const GLOBAL_LOADING_START_EVENT = "app:loading-start";
export const GLOBAL_LOADING_STOP_EVENT = "app:loading-stop";

/**
 * Signals the global top progress bar to start animating.
 */
export function startGlobalLoading(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(GLOBAL_LOADING_START_EVENT));
}

/**
 * Signals the global top progress bar to finish and fade out.
 */
export function stopGlobalLoading(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(GLOBAL_LOADING_STOP_EVENT));
}
