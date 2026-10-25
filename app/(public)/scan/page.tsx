import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { QrCode, AlertCircle } from "lucide-react"
import { prisma } from "@/lib/db/prisma"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = {
  title: "Visitor Check-in",
  description: "Log your visit to a Naawan tourist destination.",
}

interface PageProps {
  searchParams: Promise<{ spot?: string }>
}

export default async function ScanPage({ searchParams }: PageProps) {
  const params = await searchParams
  const spotId = params.spot

  if (!spotId) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center px-4 py-12">
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-8 text-center max-w-md w-full">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-stone-100 mx-auto mb-4">
            <QrCode className="h-7 w-7 text-stone-400" />
          </div>
          <h1 className="text-2xl font-bold text-stone-900 mb-2">Visitor Check-in</h1>
          <p className="text-stone-600 text-base">
            Scan the QR code at the tourist spot to check in. This page requires a valid spot ID.
          </p>
          <Button asChild className="mt-6 rounded-xl" variant="outline">
            <Link href="/destinations">Browse Destinations</Link>
          </Button>
        </div>
      </div>
    )
  }

  const spot = await prisma.touristSpot.findUnique({
    where: { id: spotId },
    select: { slug: true, status: true },
  })

  if (!spot || spot.status !== "PUBLISHED") {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center px-4 py-12">
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-8 text-center max-w-md w-full">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 mx-auto mb-4">
            <AlertCircle className="h-7 w-7 text-red-500" />
          </div>
          <h1 className="text-2xl font-bold text-stone-900 mb-2">Destination Unavailable</h1>
          <p className="text-stone-600 text-base">
            This tourist spot is no longer accepting check-ins.
          </p>
          <Button asChild className="mt-6 rounded-xl" variant="outline">
            <Link href="/destinations">Browse Other Spots</Link>
          </Button>
        </div>
      </div>
    )
  }

  // One check-in flow for every QR (Revision Report v3 §10)
  redirect(`/visit/${spot.slug}`)
}
