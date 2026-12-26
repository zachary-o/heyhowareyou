"use client";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  getLatestKnownCredits,
  seedKnownCredits,
  subscribeCredits,
  syncCreditsFromServer,
} from "@/lib/credits-events";
import { SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";
import { SignInButton, useAuth, useClerk, useUser } from "@clerk/nextjs";
import { LogOut, Menu, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import BuyFlamesModal from "./BuyFlamesModal";
import { BrandLogo } from "./BrandLogo";
import { FlameIcon } from "./FlameIcon";

const NAV_ITEMS = [
  { title: "Top Openers", url: "/explore" },
  { title: "My Openers", url: "/saved" },
  { title: "Pricing", url: "/pricing" },
  { title: "Blog", url: "/blog" },
] as const;

function isActivePath(pathname: string, url: string): boolean {
  return pathname === url || pathname.startsWith(`${url}/`);
}

export function AppHeader({
  userId,
  firstName,
  initialCredits,
}: {
  userId: string | null;
  firstName: string | null;
  initialCredits: number | null;
}) {
  const pathname = usePathname();
  const { signOut } = useClerk();
  const { getToken } = useAuth();
  const { isSignedIn: clerkSignedIn, isLoaded } = useUser();
  const isSignedIn = isLoaded ? Boolean(clerkSignedIn) : Boolean(userId);

  const storeCredits = useSyncExternalStore(
    subscribeCredits,
    getLatestKnownCredits,
    () => initialCredits
  );
  const credits = isSignedIn ? (storeCredits ?? initialCredits) : null;
  const [buyModalOpen, setBuyModalOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (initialCredits !== null) {
      seedKnownCredits(initialCredits);
    }
  }, [initialCredits]);

  useEffect(() => {
    if (!isLoaded) return;

    if (!clerkSignedIn) {
      seedKnownCredits(null);
      return;
    }

    if (credits !== null) return;

    void syncCreditsFromServer(getToken);
  }, [isLoaded, clerkSignedIn, credits, getToken]);

  const flamesControl = isSignedIn ? (
    credits === null ? null : credits > 0 ? (
      <button
        type="button"
        onClick={() => setBuyModalOpen(true)}
        aria-label={`${credits} Flames available — click to buy more`}
        title="Buy more Flames"
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-accent-flame-border bg-accent-flame-soft hover:bg-[#fbdccf] transition-colors text-xs font-bold text-accent-flame cursor-pointer"
      >
        <FlameIcon size={13} />
        <span>
          {credits}
          <span className="hidden sm:inline"> Flames</span>
        </span>
        <Plus size={12} aria-hidden="true" className="opacity-75" />
      </button>
    ) : (
      <Button
        type="button"
        variant="flame"
        size="sm"
        onClick={() => setBuyModalOpen(true)}
        className="rounded-full"
      >
        <FlameIcon size={13} />
        Buy Flames
      </Button>
    )
  ) : null;

  const initial = firstName?.[0]?.toUpperCase() ?? "U";

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-border-subtle bg-bg-canvas/92 backdrop-blur-md">
        <div className="mx-auto flex h-14 sm:h-16 w-full max-w-6xl items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-6 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 font-serif text-lg sm:text-xl font-bold tracking-tight text-text-primary min-w-0"
              style={{ letterSpacing: "-0.03em" }}
            >
              <BrandLogo size={28} />
              <span className="truncate">{SITE_NAME}</span>
            </Link>

            <nav
              aria-label="Main navigation"
              className="hidden md:flex items-center gap-1"
            >
              {NAV_ITEMS.map((item) => {
                const active = isActivePath(pathname, item.url);
                return (
                  <Link
                    key={item.url}
                    href={item.url}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-sm font-medium transition-colors",
                      active
                        ? "bg-bg-subtle text-text-primary font-semibold"
                        : "text-text-secondary hover:text-text-primary hover:bg-bg-subtle"
                    )}
                  >
                    {item.title}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {flamesControl}

            {isSignedIn ? (
              <div className="hidden md:flex items-center gap-1.5">
                <span
                  title={firstName ?? "Account"}
                  className="flex size-8 items-center justify-center rounded-full border border-border-subtle bg-bg-surface text-xs font-bold text-text-primary"
                >
                  {initial}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label="Sign out"
                  onClick={() => signOut({ redirectUrl: "/" })}
                >
                  <LogOut size={14} aria-hidden="true" />
                  Sign out
                </Button>
              </div>
            ) : (
              <SignInButton mode="modal">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="hidden md:inline-flex"
                >
                  Sign in
                </Button>
              </SignInButton>
            )}

            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Open menu"
                  className="md:hidden"
                >
                  <Menu aria-hidden="true" />
                </Button>
              </SheetTrigger>
              <SheetContent
                side="right"
                className="bg-bg-canvas border-border-subtle p-0"
              >
                <div className="px-5 pt-5 pb-3 border-b border-border-subtle">
                  <SheetTitle
                    className="font-serif text-lg font-bold text-text-primary"
                    style={{ letterSpacing: "-0.03em" }}
                  >
                    <Link
                      href="/"
                      onClick={() => setMenuOpen(false)}
                      className="inline-flex items-center gap-2.5 hover:opacity-80 transition-opacity"
                    >
                      <BrandLogo size={26} />
                      <span>{SITE_NAME}</span>
                    </Link>
                  </SheetTitle>
                  <SheetDescription className="text-xs text-text-muted mt-1">
                    Because &ldquo;Hey, how are you&rdquo; isn&apos;t working.
                  </SheetDescription>
                </div>

                <nav
                  aria-label="Mobile navigation"
                  className="flex flex-col gap-1 px-3 py-3"
                >
                  {NAV_ITEMS.map((item) => {
                    const active = isActivePath(pathname, item.url);
                    return (
                      <Link
                        key={item.url}
                        href={item.url}
                        onClick={() => setMenuOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "px-3 py-3 rounded-xl text-base font-medium transition-colors",
                          active
                            ? "bg-bg-subtle text-text-primary font-semibold"
                            : "text-text-secondary hover:bg-bg-subtle hover:text-text-primary"
                        )}
                      >
                        {item.title}
                      </Link>
                    );
                  })}
                  <Link
                    href="/tips"
                    onClick={() => setMenuOpen(false)}
                    aria-current={pathname === "/tips" ? "page" : undefined}
                    className={cn(
                      "px-3 py-3 rounded-xl text-base font-medium transition-colors",
                      pathname === "/tips"
                        ? "bg-bg-subtle text-text-primary font-semibold"
                        : "text-text-secondary hover:bg-bg-subtle hover:text-text-primary"
                    )}
                  >
                    Tips &amp; Advice
                  </Link>
                </nav>

                <div className="mt-auto px-5 py-5 border-t border-border-subtle">
                  {isSignedIn ? (
                    <Button
                      type="button"
                      variant="secondary"
                      className="w-full"
                      onClick={() => {
                        setMenuOpen(false);
                        void signOut({ redirectUrl: "/" });
                      }}
                    >
                      <LogOut size={15} aria-hidden="true" />
                      Sign out{firstName ? ` (${firstName})` : ""}
                    </Button>
                  ) : (
                    <SignInButton mode="modal">
                      <Button
                        type="button"
                        variant="default"
                        className="w-full"
                        onClick={() => setMenuOpen(false)}
                      >
                        Sign in
                      </Button>
                    </SignInButton>
                  )}
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      <BuyFlamesModal open={buyModalOpen} onOpenChange={setBuyModalOpen} />
    </>
  );
}
