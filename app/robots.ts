import type { MetadataRoute } from "next"

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/destinations", "/destinations/", "/itinerary", "/circuits", "/map"],
        disallow: [
          "/admin/",
          "/manager/",
          "/api/",
          "/login",
          "/scan",
          "/feedback",
        ],
      },
    ],
    sitemap: `${BASE_URL}/sitemap.xml`,
    host: BASE_URL,
  }
}
