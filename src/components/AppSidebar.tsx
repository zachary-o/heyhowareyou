"use client";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { SignInButton, useClerk } from "@clerk/nextjs";
import {
  Bookmark,
  Flame,
  Gem,
  Lightbulb,
  LogIn,
  LogOut,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const navItems = [
  { title: "Rate Opener", url: "/", icon: Zap },
  { title: "My Openers", url: "/saved", icon: Bookmark },
  { title: "Top Openers", url: "/explore", icon: Flame },
  { title: "Pricing", url: "/pricing", icon: Gem },
  { title: "Tips & Advice", url: "/tips", icon: Lightbulb },
];

const footerItems = [
  { title: "Terms & Conditions", url: "/terms-and-conditions" },
  { title: "Privacy Policy", url: "/privacy" },
];

export function AppSidebar({
  userId,
  firstName,
}: {
  userId: string | null;
  firstName: string | null;
}) {
  const { signOut } = useClerk();
  const { isMobile, setOpenMobile } = useSidebar();
  const pathname = usePathname();
  const isSignedIn = Boolean(userId);

  const handleNavigate = () => {
    if (isMobile) setOpenMobile(false);
  };

  return (
    <Sidebar
      collapsible="icon"
      className="border-r border-white/5 group-data-[collapsible=icon]:border-transparent"
    >
      {/* Subtle dark canvas backdrop — transparent when collapsed to icon rail on desktop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-200 group-data-[collapsible=icon]:opacity-0"
        style={{
          backgroundColor: "var(--bg-canvas)",
          backgroundImage: `radial-gradient(ellipse at top left, rgba(236,72,153,0.08) 0%, transparent 60%),
                           radial-gradient(ellipse at bottom right, rgba(139,92,246,0.08) 0%, transparent 60%)`,
        }}
      />

      <SidebarHeader className="relative z-10 px-2 pt-3 pb-1">
        <div className="hidden md:flex items-center justify-between gap-2 group-data-[collapsible=icon]:justify-center">
          <SidebarTrigger
            aria-label="Toggle sidebar"
            className="size-9 rounded-xl cursor-pointer text-white/50 hover:text-white/90 hover:bg-white/8 transition-colors"
          />
        </div>

        <div className="px-2 pt-3 pb-4 group-data-[collapsible=icon]:hidden">
          <p
            className="text-white/85 text-xl font-bold tracking-tight"
            style={{
              fontFamily: "var(--font-serif)",
              letterSpacing: "-0.03em",
            }}
          >
            Rate My Opener
          </p>
          <div className="mt-1.5 flex items-center gap-1.5">
            <span className="w-1 h-1 rounded-full bg-green-400 animate-pulse shrink-0" />
            <span className="text-white/35 text-[10px] leading-snug">
              Because &ldquo;Hey, how are you&rdquo; isn&apos;t working
            </span>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent className="relative z-10">
        <SidebarGroup className="px-2 py-2">
          <SidebarMenu className="gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.url;

              return (
                <SidebarMenuItem
                  key={item.title}
                  className="flex justify-center"
                >
                  <SidebarMenuButton
                    asChild
                    isActive={isActive}
                    tooltip={item.title}
                    className={`group h-10 rounded-xl px-3 transition-all duration-200 group-data-[collapsible=icon]:size-9! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0! ${
                      isActive
                        ? "bg-white/10 text-white"
                        : "text-white/50 hover:text-white/90 hover:bg-white/6"
                    }`}
                  >
                    <Link
                      href={item.url}
                      onClick={handleNavigate}
                      className="flex items-center gap-3"
                    >
                      <Icon
                        aria-hidden="true"
                        className={`size-[18px] shrink-0 transition-colors ${
                          isActive
                            ? "text-pink-400"
                            : "text-white/55 group-hover:text-white/90"
                        }`}
                      />
                      <span
                        className="text-sm font-medium group-data-[collapsible=icon]:hidden"
                        style={{ fontFamily: "var(--font-serif)" }}
                      >
                        {item.title}
                      </span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>

          <div className="mt-6 h-px bg-white/5 group-data-[collapsible=icon]:hidden" />

          <p className="mt-5 px-2 text-xs text-white/20 leading-relaxed group-data-[collapsible=icon]:hidden">
            Be honest, be interesting, be yourself.
          </p>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="relative z-10 px-3 py-4 border-t border-white/5 group-data-[collapsible=icon]:border-transparent group-data-[collapsible=icon]:px-2">
        {isSignedIn ? (
          <div className="flex items-center justify-between gap-2 group-data-[collapsible=icon]:justify-center">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-xs font-medium text-white/75 shrink-0"
                title={firstName ?? "Account"}
              >
                {firstName?.[0] ?? "U"}
              </div>
              <span className="text-xs text-white/50 truncate group-data-[collapsible=icon]:hidden">
                {firstName}
              </span>
            </div>
            <button
              type="button"
              onClick={() => signOut({ redirectUrl: "/" })}
              aria-label="Sign out"
              className="flex items-center gap-1.5 text-xs text-white/30 hover:text-white/70 transition-colors px-2 py-1.5 rounded-lg hover:bg-white/5 cursor-pointer group-data-[collapsible=icon]:hidden"
            >
              <LogOut size={13} aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        ) : (
          <SignInButton mode="modal">
            <button
              type="button"
              aria-label="Sign in"
              className="w-full flex items-center justify-center gap-2 text-xs text-white/50 hover:text-white/85 transition-colors px-3 py-2 rounded-xl border border-white/10 hover:bg-white/5 cursor-pointer group-data-[collapsible=icon]:size-9 group-data-[collapsible=icon]:p-0 group-data-[collapsible=icon]:border-transparent"
            >
              <LogIn size={16} aria-hidden="true" className="shrink-0" />
              <span className="group-data-[collapsible=icon]:hidden">
                Sign in
              </span>
            </button>
          </SignInButton>
        )}

        <div className="flex flex-row flex-wrap gap-y-1 pt-2 group-data-[collapsible=icon]:hidden">
          {footerItems.map((item, index) => (
            <div key={item.title} className="flex items-center">
              <Link
                href={item.url}
                onClick={handleNavigate}
                className="text-xs text-white/20 hover:text-white/40 transition-colors"
              >
                {item.title}
              </Link>
              {footerItems.length - 1 !== index && (
                <span className="text-white/20 px-1">•</span>
              )}
            </div>
          ))}
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
