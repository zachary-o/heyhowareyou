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
import { SITE_NAME } from "@/lib/site";
import { SignInButton, useClerk } from "@clerk/nextjs";
import {
  BookOpen,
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
  { title: "Blog", url: "/blog", icon: BookOpen },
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
        <div className="hidden md:flex items-center">
          <SidebarTrigger
            aria-label="Toggle sidebar"
            className="size-9 shrink-0 rounded-xl cursor-pointer text-white/50 hover:text-white/90 hover:bg-white/8 transition-colors"
          />
        </div>

        <div className="grid grid-rows-[1fr] opacity-100 transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.2,0,0,1)] group-data-[collapsible=icon]:grid-rows-[0fr] group-data-[collapsible=icon]:opacity-0 group-data-[collapsible=icon]:pointer-events-none">
          <div className="overflow-hidden">
            <div className="px-2 pt-3 pb-4">
              <p
                className="text-white/85 text-xl font-bold tracking-tight whitespace-nowrap"
                style={{
                  fontFamily: "var(--font-serif)",
                  letterSpacing: "-0.03em",
                }}
              >
                {SITE_NAME}
              </p>
              <div className="mt-1.5 flex items-center gap-1.5">
                <span className="w-1 h-1 rounded-full bg-green-400 animate-pulse shrink-0" />
                <span className="text-white/35 text-[10px] leading-snug whitespace-nowrap">
                  Because &ldquo;Hey, how are you&rdquo; isn&apos;t working
                </span>
              </div>
            </div>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent className="relative z-10">
        <SidebarGroup className="px-2 py-2">
          <SidebarMenu className="gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.url === "/"
                  ? pathname === "/"
                  : pathname === item.url ||
                    pathname.startsWith(`${item.url}/`);

              return (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive}
                    tooltip={item.title}
                    className={`group h-10 w-full rounded-xl p-0! transition-[width,background-color,color] duration-300 ease-[cubic-bezier(0.2,0,0,1)] group-data-[collapsible=icon]:w-9! group-data-[collapsible=icon]:h-10! group-data-[collapsible=icon]:p-0! ${
                      isActive
                        ? "bg-white/10 text-white"
                        : "text-white/50 hover:text-white/90 hover:bg-white/6"
                    }`}
                  >
                    <Link
                      href={item.url}
                      onClick={handleNavigate}
                      className="flex items-center gap-1 pr-3"
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center">
                        <Icon
                          aria-hidden="true"
                          className={`size-[18px] shrink-0 transition-colors ${
                            isActive
                              ? "text-pink-400"
                              : "text-white/55 group-hover:text-white/90"
                          }`}
                        />
                      </span>
                      <span
                        className="text-sm font-medium whitespace-nowrap transition-opacity duration-200 group-data-[collapsible=icon]:opacity-0"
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

          <div className="transition-opacity duration-200 group-data-[collapsible=icon]:opacity-0 group-data-[collapsible=icon]:pointer-events-none">
            <div className="mt-6 h-px bg-white/5" />

            <p className="mt-5 px-2 text-xs text-white/20 leading-relaxed whitespace-nowrap">
              Be honest, be interesting, be yourself.
            </p>
          </div>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="relative z-10 px-2 py-4 border-t border-white/5 transition-colors duration-200 group-data-[collapsible=icon]:border-transparent">
        {isSignedIn ? (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="flex size-9 shrink-0 items-center justify-center">
                <div
                  className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-xs font-medium text-white/75 shrink-0"
                  title={firstName ?? "Account"}
                >
                  {firstName?.[0] ?? "U"}
                </div>
              </div>
              <span className="text-xs text-white/50 truncate whitespace-nowrap transition-opacity duration-200 group-data-[collapsible=icon]:opacity-0 group-data-[collapsible=icon]:pointer-events-none">
                {firstName}
              </span>
            </div>
            <button
              type="button"
              onClick={() => signOut({ redirectUrl: "/" })}
              aria-label="Sign out"
              className="flex items-center gap-1.5 text-xs text-white/30 hover:text-white/70 transition-all duration-200 px-2 py-1.5 rounded-lg hover:bg-white/5 cursor-pointer whitespace-nowrap shrink-0 group-data-[collapsible=icon]:opacity-0 group-data-[collapsible=icon]:pointer-events-none"
            >
              <LogOut size={13} aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        ) : (
          <SignInButton mode="modal">
            <button
              type="button"
              onClick={handleNavigate}
              aria-label="Sign in"
              className="w-full h-9 flex items-center justify-start gap-1 text-xs text-white/50 hover:text-white/85 transition-[width,background-color,border-color,color] duration-300 ease-[cubic-bezier(0.2,0,0,1)] p-0 pr-3 rounded-xl border border-white/10 hover:bg-white/5 cursor-pointer overflow-hidden group-data-[collapsible=icon]:w-9 group-data-[collapsible=icon]:pr-0 group-data-[collapsible=icon]:border-transparent"
            >
              <span className="flex size-9 shrink-0 items-center justify-center">
                <LogIn size={16} aria-hidden="true" className="shrink-0" />
              </span>
              <span className="whitespace-nowrap transition-opacity duration-200 group-data-[collapsible=icon]:opacity-0">
                Sign in
              </span>
            </button>
          </SignInButton>
        )}

        <div className="grid grid-rows-[1fr] opacity-100 transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.2,0,0,1)] group-data-[collapsible=icon]:grid-rows-[0fr] group-data-[collapsible=icon]:opacity-0 group-data-[collapsible=icon]:pointer-events-none">
          <div className="overflow-hidden">
            <div className="flex flex-row items-center px-2 pt-2 whitespace-nowrap">
              {footerItems.map((item, index) => (
                <div key={item.title} className="flex items-center">
                  <Link
                    href={item.url}
                    onClick={handleNavigate}
                    className="text-[11px] text-white/20 hover:text-white/40 transition-colors"
                  >
                    {item.title}
                  </Link>
                  {footerItems.length - 1 !== index && (
                    <span className="text-white/20 px-1">•</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
