import type { Metadata } from "next";

export const SITE_NAME = "Check My Opener";
export const SITE_HOME_TITLE = `${SITE_NAME} — AI Dating App Opener Checker & Improver`;
export const SITE_TAGLINE = 'Because "Hey, how are you" isn\'t working';
export const SITE_DESCRIPTION =
  "Paste your Tinder, Hinge, or Bumble first message for instant AI scoring (1–10), honest feedback, and smarter rewrites — even with profile screenshots.";
export const SITE_CONTACT_EMAIL = "support@checkmyopener.com";

const DEFAULT_PUBLIC_SITE_URL = "https://checkmyopener.com";
const NON_INDEXABLE_HOST_SUFFIXES = [".workers.dev", ".pages.dev", ".localhost"];
const NON_INDEXABLE_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "[::1]",
  "::1",
]);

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
 * Returns the hostname (e.g. "checkmyopener.com") for display in legal and informational pages.
 */
export function getSiteHost(): string {
  return new URL(getSiteUrl()).host;
}

/**
 * Returns true for technical/preview/local hostnames that should not be indexed by search engines.
 */
export function isNonIndexableHost(host: string | null | undefined): boolean {
  if (!host) return false;

  const firstHost = host.split(",")[0]?.trim().toLowerCase() ?? "";
  if (!firstHost) return false;

  const hostname = firstHost.startsWith("[")
    ? firstHost.replace(/:\d+$/, "")
    : firstHost.split(":")[0];

  if (!hostname) return false;
  if (NON_INDEXABLE_HOSTS.has(hostname)) return true;

  return NON_INDEXABLE_HOST_SUFFIXES.some((suffix) =>
    hostname.endsWith(suffix)
  );
}

/**
 * Builds consistent SEO metadata (canonical URL, OpenGraph, Twitter) for public pages.
 * Omits openGraph/twitter images so Next.js automatically preserves file-based opengraph-image.
 */
export function buildPublicPageMetadata({
  title,
  description,
  path,
  absoluteTitle = false,
}: {
  title: string;
  description: string;
  path: string;
  absoluteTitle?: boolean;
}): Metadata {
  const fullTitle = absoluteTitle ? title : `${title} | ${SITE_NAME}`;

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: {
      canonical: path,
    },
    openGraph: {
      title: fullTitle,
      description,
      url: path,
      siteName: SITE_NAME,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
    },
  };
}
