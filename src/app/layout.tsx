import { AnalyticsPageview } from "@/components/AnalyticsPageview"
import { AppFooter } from "@/components/AppFooter"
import { AppHeader } from "@/components/AppHeader"
import { TopLoadingBar } from "@/components/TopLoadingBar"
import { Toaster } from "@/components/ui/sonner"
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
import type { Metadata, Viewport } from "next"
import { DM_Sans, Fraunces } from "next/font/google"
import { Suspense } from "react"
import "./globals.css"

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  display: "swap",
})
const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
})
const siteUrl = getSiteUrl()

export const viewport: Viewport = {
  themeColor: "#FCF5EC",
}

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
  const [user, userCreditsRow] = await Promise.all([
    userId ? currentUser() : Promise.resolve(null),
    userId
      ? supabaseServer
          .from("users")
          .select("credits")
          .eq("id", userId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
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

  return (
    <ClerkProvider
      appearance={{
        variables: {
          colorPrimary: "#E5481E",
          colorBackground: "#FFFDF9",
          colorText: "#2A1714",
          colorTextSecondary: "#5C463E",
          colorInputBackground: "#FCF5EC",
          colorInputText: "#2A1714",
          borderRadius: "0.75rem",
        },
      }}
    >
      <html
        lang="en"
        className={cn("font-sans", dmSans.variable, fraunces.variable)}
      >
        <body className="min-h-screen flex flex-col bg-bg-canvas text-text-primary">
          <Suspense fallback={null}>
            <TopLoadingBar />
            <AnalyticsPageview />
          </Suspense>
          <AppHeader
            userId={userId}
            firstName={user?.firstName ?? null}
            initialCredits={initialCredits}
          />
          <main className="relative w-full flex-1 overflow-x-clip flex flex-col">
            <div className="relative flex-1 w-full max-w-2xl mx-auto flex flex-col px-4 pt-8 sm:pt-10 pb-16">
              {children}
            </div>
          </main>
          <AppFooter />
          <Toaster />
        </body>
      </html>
    </ClerkProvider>
  )
}
