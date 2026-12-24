import { AnalyticsPageview } from "@/components/AnalyticsPageview"
import { AppSidebar } from "@/components/AppSidebar"
import Blobs from "@/components/Blobs"
import { MobileHeader } from "@/components/MobileHeader"
import { TopLoadingBar } from "@/components/TopLoadingBar"
import { SidebarProvider } from "@/components/ui/sidebar"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { INITIAL_CREDITS } from "@/consts"
import { ensureUserExists } from "@/lib/api-helpers"
import {
  SITE_DESCRIPTION,
  SITE_HOME_TITLE,
  SITE_NAME,
  getSiteUrl,
} from "@/lib/site"
import { supabaseServer } from "@/lib/supabase-server"
import { cn } from "@/lib/utils"
import { ClerkProvider } from "@clerk/nextjs"
import { auth, currentUser } from "@clerk/nextjs/server"
import type { Metadata } from "next"
import { Geist } from "next/font/google"
import { cookies } from "next/headers"
import { Suspense } from "react"
import "./globals.css"

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" })
const siteUrl = getSiteUrl()

export const metadata: Metadata = {
  title: {
    default: SITE_HOME_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  metadataBase: new URL(siteUrl),
  openGraph: {
    title: SITE_HOME_TITLE,
    description: SITE_DESCRIPTION,
    url: siteUrl,
    siteName: SITE_NAME,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_HOME_TITLE,
    description: SITE_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
  },
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { userId } = await auth()
  const [user, userCreditsRow, cookieStore] = await Promise.all([
    userId ? currentUser() : Promise.resolve(null),
    userId
      ? supabaseServer
          .from("users")
          .select("credits")
          .eq("id", userId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    cookies(),
  ])

  let initialCredits: number | null = null
  if (userId) {
    if (typeof userCreditsRow?.data?.credits === "number") {
      initialCredits = userCreditsRow.data.credits
    } else if (!userCreditsRow?.error && !userCreditsRow?.data) {
      const ensured = await ensureUserExists(userId)
      if (ensured) {
        const { data: createdRow } = await supabaseServer
          .from("users")
          .select("credits")
          .eq("id", userId)
          .maybeSingle()
        initialCredits =
          typeof createdRow?.credits === "number"
            ? createdRow.credits
            : INITIAL_CREDITS
      } else {
        initialCredits = 0
      }
    } else {
      initialCredits = 0
    }
  }
  const defaultOpen = cookieStore.get("sidebar_state")?.value === "true"

  return (
    <ClerkProvider>
      <html lang="en" className={cn("font-sans", geist.variable)}>
        <body style={{ backgroundColor: "var(--bg-canvas)" }}>
          <Suspense fallback={null}>
            <TopLoadingBar />
            <AnalyticsPageview />
          </Suspense>
          <Blobs />
          <TooltipProvider delayDuration={150}>
            <SidebarProvider
              defaultOpen={defaultOpen}
              style={{ "--sidebar-width-icon": "3.5rem" } as React.CSSProperties}
            >
              <AppSidebar userId={userId} firstName={user?.firstName ?? null} />
              <main className="relative min-h-screen w-full flex-1 overflow-x-clip flex flex-col">
                <MobileHeader
                  userId={userId}
                  initialCredits={initialCredits}
                />
                <div className="relative z-10 flex-1 w-full flex flex-col items-center justify-center px-4 py-8 sm:py-12">
                  {children}
                </div>
              </main>
            </SidebarProvider>
          </TooltipProvider>
          <Toaster />
        </body>
      </html>
    </ClerkProvider>
  )
}
