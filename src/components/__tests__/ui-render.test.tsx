import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  from: vi.fn(),
  rpc: vi.fn(),
  isSignedIn: false,
  isLoaded: true,
  pathname: "/",
}));

// Mirror @clerk/react's strict React.Children.only check on <SignInButton>
vi.mock("@clerk/nextjs", () => ({
  SignInButton: ({ children }: { children: React.ReactNode }) => {
    const singleChild = React.Children.only(children);
    return singleChild;
  },
  useAuth: () => ({
    getToken: vi.fn().mockResolvedValue(null),
  }),
  useClerk: () => ({
    signOut: vi.fn(),
  }),
  useUser: () => ({
    isLoaded: mocks.isLoaded,
    isSignedIn: mocks.isSignedIn,
    user: mocks.isSignedIn ? { id: "user_123", firstName: "Alex" } : null,
  }),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mocks.auth,
}));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
}));

vi.mock("@/lib/supabase-server", () => ({
  supabaseServer: {
    from: mocks.from,
    rpc: mocks.rpc,
  },
}));

import ExplorePage from "@/app/explore/page";
import HomePage from "@/app/page";
import SavedPage from "@/app/saved/page";
import TermsPage from "@/app/terms-and-conditions/page";
import { AppFooter } from "@/components/AppFooter";
import { AppHeader } from "@/components/AppHeader";
import ExplorePaywallCard from "@/components/ExplorePaywallCard";
import HomeClient from "@/components/HomeClient";
import HomeSeoSection from "@/components/HomeSeoSection";
import PricingClient from "@/components/PricingClient";
import SavedGuestCta from "@/components/SavedGuestCta";
import TopOpener from "@/components/TopOpener";
import { HOME_HERO_HEADING } from "@/consts";

function collectTsxFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "__tests__") {
        files.push(...collectTsxFiles(full));
      }
    } else if (entry.isFile() && entry.name.endsWith(".tsx")) {
      files.push(full);
    }
  }
  return files;
}

function setupExploreSupabaseMock(isPremium: boolean) {
  mocks.from.mockImplementation((table: string) => {
    const sampleOpeners = [
      {
        id: "550e8400-e29b-41d4-a716-446655440000",
        user_id: "author_1",
        text: "Quick bet, loser of Mario Kart makes Sunday pancakes",
        score: 9,
        feedback: "Playful low-friction bet.",
        is_public: true,
        created_at: "2026-12-25T00:00:00Z",
        bookmark_count: 12,
      },
    ];

    const chain = {
      select: (_cols?: string, opts?: { count?: string; head?: boolean }) => {
        if (opts?.head) {
          return {
            eq: () => ({
              gte: () => Promise.resolve({ data: null, count: 42, error: null }),
            }),
          };
        }
        return chain;
      },
      eq: () => chain,
      gte: () => chain,
      in: () => Promise.resolve({ data: [], error: null }),
      order: () => chain,
      limit: () => Promise.resolve({ data: sampleOpeners, error: null }),
      range: () => Promise.resolve({ data: sampleOpeners, error: null }),
      maybeSingle: () =>
        Promise.resolve({
          data:
            table === "users"
              ? { is_premium: isPremium }
              : table === "site_stats"
                ? { count: 650 }
                : null,
          error: null,
        }),
    };
    return chain;
  });
}

describe("UI & RSC page rendering", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isSignedIn = false;
    mocks.isLoaded = true;
    mocks.pathname = "/";
    mocks.auth.mockResolvedValue({ userId: null });
    setupExploreSupabaseMock(false);
  });

  it("enforces that every .tsx file importing Clerk SignInButton is a 'use client' component (RSC boundary guard)", () => {
    const srcDir = path.resolve(import.meta.dirname, "../..");
    const tsxFiles = collectTsxFiles(srcDir);
    expect(tsxFiles.length).toBeGreaterThan(10);

    for (const filePath of tsxFiles) {
      const source = fs.readFileSync(filePath, "utf8");
      if (/\bSignInButton\b/.test(source)) {
        const firstDirective = source
          .trimStart()
          .slice(0, 40);
        expect(
          /^["']use client["']/.test(firstDirective),
          `${path.relative(srcDir, filePath)} imports SignInButton without "use client" directive`
        ).toBe(true);
      }
    }
  });

  it("renders HomePage, HomeClient, and HomeSeoSection with updated value-proposition hero and live milestone", async () => {
    const pageElement = await HomePage();
    const html = renderToStaticMarkup(pageElement);

    expect(html).toContain(HOME_HERO_HEADING);
    expect(html).toContain("proven high-reply openers");
    expect(html).toContain("behavioral dating research");
    expect(html).toContain("650+ openers scored");
    expect(html).toContain("Trained on reply psychology, not flattery");
    expect(html).toContain("Reads visual hooks from screenshots");
    expect(html).not.toContain("Zero AI giveaways");
    expect(html).not.toContain("No $20/mo subscription");
  });

  it("renders HomeClient, PricingClient, AppHeader, AppFooter, SavedGuestCta, ExplorePaywallCard, and TopOpener without Clerk child errors", () => {
    const sampleOpener = {
      id: "550e8400-e29b-41d4-a716-446655440000",
      user_id: "author_1",
      text: "Serious Sunday stakes, loser makes pancakes.",
      score: 9,
      feedback: "Playful challenge.",
      is_public: true,
      created_at: "2026-12-25T00:00:00Z",
      bookmark_count: 4,
    };

    expect(() =>
      renderToStaticMarkup(
        <>
          <AppHeader userId={null} firstName={null} initialCredits={null} />
          <HomeClient />
          <HomeSeoSection />
          <PricingClient />
          <SavedGuestCta />
          <ExplorePaywallCard totalCount={42} />
          <TopOpener opener={sampleOpener} currentUserId={null} />
          <AppFooter />
        </>
      )
    ).not.toThrow();
  });

  it("renders SavedPage guest showcase without redirecting or crashing Clerk SignInButton", async () => {
    mocks.auth.mockResolvedValueOnce({ userId: null });
    const element = await SavedPage({
      searchParams: Promise.resolve({}),
    });
    const html = renderToStaticMarkup(element);

    expect(html).toContain("My Openers");
    expect(html).toContain("Private AI Rewrites");
    expect(html).toContain("Sign in to open My Openers");
  });

  it("renders ExplorePage open preview with sample openers + blurred paywall for guests, and full vault for premium users", async () => {
    mocks.auth.mockResolvedValueOnce({ userId: null });
    const guestElement = await ExplorePage({
      searchParams: Promise.resolve({}),
    });
    const guestHtml = renderToStaticMarkup(guestElement);

    expect(guestHtml).toContain("Top Openers");
    expect(guestHtml).toContain(
      "Quick bet, loser of Mario Kart makes Sunday pancakes"
    );
    expect(guestHtml).toContain("$4.99");
    expect(guestHtml).toContain("40+ more proven openers");

    mocks.isSignedIn = true;
    mocks.auth.mockResolvedValueOnce({ userId: "user_123" });
    setupExploreSupabaseMock(true);
    const premiumElement = await ExplorePage({
      searchParams: Promise.resolve({}),
    });
    const premiumHtml = renderToStaticMarkup(premiumElement);

    expect(premiumHtml).toContain(
      "Quick bet, loser of Mario Kart makes Sunday pancakes"
    );
    expect(premiumHtml).not.toContain("Lifetime Vault Access");
  });

  it("renders TermsPage with credit non-refundability and no-reply-guarantee clauses", () => {
    const html = renderToStaticMarkup(<TermsPage />);
    expect(html).toContain("non-refundable on a per-request basis");
    expect(html).toContain("No Reply Guarantee");
  });
});
