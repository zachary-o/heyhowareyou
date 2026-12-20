export const SITE_NAME = "Rate My Opener";
export const SITE_TAGLINE = 'Because "Hey, how are you" isn\'t working';
export const SITE_DESCRIPTION =
  'Because "Hey, how are you" isn\'t working. Paste your dating opener and get instant AI-powered feedback before you hit send.';
export const SITE_CONTACT_EMAIL = "rateyouropener@gmail.com";

const DEFAULT_PUBLIC_SITE_URL = "https://ratemyopener.com";

/**
 * Resolves the canonical public URL from NEXT_PUBLIC_APP_URL or falls back to the primary domain.
 */
export function getSiteUrl(): string {
  const configured =
    typeof process !== "undefined"
      ? process.env.NEXT_PUBLIC_APP_URL?.trim()
      : undefined;

  if (!configured) return DEFAULT_PUBLIC_SITE_URL;

  try {
    const normalized = configured.replace(/\/+$/, "");
    new URL(normalized);
    return normalized;
  } catch {
    return DEFAULT_PUBLIC_SITE_URL;
  }
}

/**
 * Returns the hostname (e.g. "ratemyopener.com") for display in legal and informational pages.
 */
export function getSiteHost(): string {
  return new URL(getSiteUrl()).host;
}
