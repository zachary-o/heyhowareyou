import { AppSidebar } from "@/components/AppSidebar"
import Blobs from "@/components/Blobs"
import { MobileHeader } from "@/components/MobileHeader"
import { TopLoadingBar } from "@/components/TopLoadingBar"
import { SidebarProvider } from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { SITE_DESCRIPTION, SITE_NAME, getSiteUrl } from "@/lib/site"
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
    default: SITE_NAME,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  metadataBase: new URL(siteUrl),
  openGraph: {
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    url: siteUrl,
    siteName: SITE_NAME,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_NAME,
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
      : Promise.resolve({ data: null }),
    cookies(),
  ])

  const initialCredits =
    userId && typeof userCreditsRow?.data?.credits === "number"
      ? userCreditsRow.data.credits
      : userId
        ? 0
        : null
  const defaultOpen = cookieStore.get("sidebar_state")?.value === "true"

  return (
    <ClerkProvider>
      <html lang="en" className={cn("font-sans", geist.variable)}>
        <body style={{ backgroundColor: "var(--bg-canvas)" }}>
          <Suspense fallback={null}>
            <TopLoadingBar />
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
        </body>
      </html>
    </ClerkProvider>
  )
}
