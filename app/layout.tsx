import type { Metadata, Viewport } from "next"
import { DemoBanner } from "@/components/shared/demo-banner"
import { Plus_Jakarta_Sans } from "next/font/google"
import "./globals.css"
import { Providers } from "./providers"
import { Toaster } from "@/components/shared/toast"

export const dynamic = "force-dynamic"

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700", "800"],
})

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"

export const viewport: Viewport = {
  themeColor: "#059669",
  width: "device-width",
  initialScale: 1,
}

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),
  icons: {
    icon: "/favicon.ico",
    apple: "/naawan-seal.png",
  },
  title: {
    default: "LakbayNaawan — Discover Naawan Tourism",
    template: "%s | LakbayNaawan",
  },
  description:
    "Explore pristine beaches, lush mountains, and rich cultural heritage in Naawan, Misamis Oriental, Philippines. Your smart tourism companion.",
  keywords: [
    "Naawan tourism",
    "Naawan Misamis Oriental",
    "Philippines travel",
    "Mindanao tourism",
    "tourist spots Naawan",
    "Macajalar Bay",
    "tourism itinerary",
  ],
  authors: [{ name: "Naawan Tourism Office" }],
  creator: "LakbayNaawan",
  publisher: "Naawan Tourism Office",
  openGraph: {
    type: "website",
    locale: "en_PH",
    url: BASE_URL,
    siteName: "LakbayNaawan",
    title: "LakbayNaawan — Discover Naawan Tourism",
    description:
      "Explore pristine beaches, lush mountains, and rich cultural heritage in Naawan, Misamis Oriental, Philippines.",
  },
  twitter: {
    card: "summary_large_image",
    title: "LakbayNaawan — Discover Naawan Tourism",
    description:
      "Your smart tourism companion for Naawan, Misamis Oriental, Philippines.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
  alternates: {
    canonical: BASE_URL,
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={`${plusJakartaSans.className} bg-stone-50 antialiased`}>
        <DemoBanner />
        <Providers>
          {/* Skip to main content for accessibility */}
          
          {children}
          {/* #385: success / error notifications after actions, everywhere */}
          <Toaster />
        </Providers>
      </body>
    </html>
  )
}
