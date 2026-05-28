import type { MetadataRoute } from "next"
import { prisma } from "@/lib/db/prisma"
import type { Prisma } from "@prisma/client"

type SpotSlug = Prisma.TouristSpotGetPayload<{ select: { slug: true; updatedAt: true } }>

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Static routes
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: BASE_URL, lastModified: new Date(), changeFrequency: "weekly", priority: 1.0 },
    { url: `${BASE_URL}/destinations`, lastModified: new Date(), changeFrequency: "daily", priority: 0.9 },
    { url: `${BASE_URL}/itinerary`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE_URL}/circuits`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.7 },
    { url: `${BASE_URL}/map`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.6 },
    { url: `${BASE_URL}/scan`, lastModified: new Date(), changeFrequency: "yearly", priority: 0.4 },
    { url: `${BASE_URL}/feedback`, lastModified: new Date(), changeFrequency: "yearly", priority: 0.4 },
  ]

  // Dynamic destination pages
  let destinationRoutes: MetadataRoute.Sitemap = []
  try {
    const spots = await prisma.touristSpot.findMany({
      where: { status: "PUBLISHED" },
      select: { slug: true, updatedAt: true },
    })
    destinationRoutes = spots.map((spot: SpotSlug) => ({
      url: `${BASE_URL}/destinations/${spot.slug}`,
      lastModified: spot.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }))
  } catch {
    // If DB is unavailable during build, return static routes only
  }

  return [...staticRoutes, ...destinationRoutes]
}
