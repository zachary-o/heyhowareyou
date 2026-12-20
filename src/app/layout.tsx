import { AppSidebar } from "@/components/AppSidebar"
import Blobs from "@/components/Blobs"
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { SITE_DESCRIPTION, SITE_NAME, getSiteUrl } from "@/lib/site"
import { cn } from "@/lib/utils"
import { ClerkProvider } from "@clerk/nextjs"
import { auth, currentUser } from "@clerk/nextjs/server"
import type { Metadata } from "next"
import { Geist } from "next/font/google"
import { cookies } from "next/headers"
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
  const user = userId ? await currentUser() : null
  const cookieStore = await cookies()
  const defaultOpen = cookieStore.get("sidebar_state")?.value === "true"
  return (
    <ClerkProvider>
      <html lang="en" className={cn("font-sans", geist.variable)}>
        <body>
          <SidebarProvider defaultOpen={defaultOpen}>
            <AppSidebar userId={userId} firstName={user?.firstName ?? null} />
            <main
              className="relative min-h-screen w-full overflow-hidden flex flex-col items-center justify-center px-4 py-12 md:peer-data-[state=expanded]:[--sidebar-offset:var(--sidebar-width)]"
              style={{ backgroundColor: "var(--bg-canvas)" }}
            >
              <Blobs />
              <SidebarTrigger className="z-40 fixed top-4 left-[calc(1rem+var(--sidebar-offset,0px))] cursor-pointer text-white/40 hover:text-white/70 hover:bg-white/5 border border-white/10 rounded-lg transition-[left,color,background-color] duration-200 ease-linear" />
              {children}
            </main>
          </SidebarProvider>
        </body>
      </html>
    </ClerkProvider>
  )
}
