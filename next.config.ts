import type { NextConfig } from "next"

const securityHeaders = [
  { key: "X-DNS-Prefetch-Control", value: "on" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(self), interest-cohort=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  // CSP: allow Next.js inline scripts, Leaflet tiles, unpkg icons, local uploads, and Supabase Realtime
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'", // Next.js requires unsafe-eval in dev; restrict in prod if possible
      "style-src 'self' 'unsafe-inline' https://unpkg.com",
      "img-src 'self' data: blob: https://unpkg.com https://*.tile.openstreetmap.org https://images.unsplash.com https://res.cloudinary.com https://lh3.googleusercontent.com https://kwevwqvplcppriesgajo.supabase.co",
      "font-src 'self' data:",
      "connect-src 'self' https://*.tile.openstreetmap.org https://nominatim.openstreetmap.org https://*.supabase.co wss://*.supabase.co",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ]
      .join("; ")
      .replace(/\s+/g, " ")
      .trim(),
  },
]

const nextConfig: NextConfig = {
  output: "standalone",
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "unpkg.com" },
      { protocol: "https", hostname: "kwevwqvplcppriesgajo.supabase.co" },
    ],
    formats: ["image/avif", "image/webp"],
    // Next 16 serves only the listed qualities: 90 is for full-width covers and the photo viewer (#190)
    qualities: [75, 90],
    minimumCacheTTL: 3600,
  },
  // Tourist Accounts were removed (#241): old account links open My Saved Itineraries
  async redirects() {
    return [
      { source: "/account", destination: "/itinerary/saved", permanent: false },
      { source: "/account/:path*", destination: "/itinerary/saved", permanent: false },
    ]
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ]
  },
  compress: true,
  poweredByHeader: false,
  // Next dev logs every Server Function call with its arguments — that would
  // print passwords from the account-settings actions in plain text.
  logging: { serverFunctions: false },
  experimental: {
    optimizePackageImports: ["recharts", "lucide-react"],
    serverActions: {
      bodySizeLimit: "25mb",
    },
  },
}

export default nextConfig