import type { Metadata, Viewport } from "next"
import { Inter } from "next/font/google"
import "./globals.css"
import { Providers } from "./providers"

const inter = Inter({ subsets: ["latin"], display: "swap" })

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"

export const viewport: Viewport = {
  themeColor: "#059669",
  width: "device-width",
  initialScale: 1,
}

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),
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
      <body className={`${inter.className} bg-stone-50 antialiased`}>
        <Providers>
          {/* Skip to main content for accessibility */}
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-emerald-600 focus:px-4 focus:py-2 focus:text-white focus:text-sm font-medium"
          >
            Skip to main content
          </a>
          {children}
        </Providers>
      </body>
    </html>
  )
}
