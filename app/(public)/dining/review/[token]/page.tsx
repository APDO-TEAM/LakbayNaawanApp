import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { MapPin, QrCode } from "lucide-react"
import { prisma } from "@/lib/db/prisma"
import { DiningFeedbackForm } from "@/components/features/dining/dining-feedback-form"

export const metadata: Metadata = {
  title: "Review Your Visit",
  robots: { index: false, follow: false },
}

interface PageProps {
  params: Promise<{ token: string }>
}

/** Opened by scanning a dining establishment's review QR code (Revision Report §15). */
export default async function DiningReviewPage({ params }: PageProps) {
  const { token } = await params
  if (token.length > 64) notFound()
  const dining = await prisma.diningEstablishment.findUnique({
    where: { reviewToken: token },
    select: { name: true, slug: true, address: true, coverImage: true },
  })
  if (!dining) notFound()

  return (
    <div className="min-h-screen bg-stone-50">
      <div className="relative h-44 sm:h-56 overflow-hidden bg-stone-200">
        {dining.coverImage && (
          <Image src={dining.coverImage} alt={dining.name} fill className="object-cover" priority sizes="100vw" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 mx-auto max-w-xl px-4 pb-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300"><QrCode className="h-3.5 w-3.5" />Verified visit</p>
          <h1 className="text-2xl font-bold text-white">{dining.name}</h1>
          <p className="flex items-center gap-1 text-sm text-white/80"><MapPin className="h-3.5 w-3.5" />{dining.address}</p>
        </div>
      </div>
      <div className="mx-auto max-w-xl px-4 py-6">
        <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
          <h2 className="text-base font-bold text-stone-900 mb-1">Rate &amp; Review</h2>
          <p className="text-xs text-stone-500 mb-4">Thanks for dining here! Reviews are checked by the Naawan Tourism Office before they appear.</p>
          <DiningFeedbackForm reviewToken={token} diningName={dining.name} />
        </div>
        <p className="mt-4 text-center text-xs text-stone-400">
          <Link href={`/dining/${dining.slug}`} className="hover:underline">View {dining.name}&apos;s page</Link>
        </p>
      </div>
    </div>
  )
}
