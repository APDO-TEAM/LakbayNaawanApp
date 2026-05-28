import Link from "next/link"
import { MapPin, ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-stone-100 mb-6">
        <MapPin className="h-10 w-10 text-stone-400" />
      </div>
      <h1 className="text-3xl font-bold text-stone-900 mb-2">
        Page Not Found
      </h1>
      <p className="text-stone-500 max-w-sm mb-8">
        This page doesn&apos;t exist or the destination you&apos;re looking for may have moved.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button asChild className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white">
          <Link href="/">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Home
          </Link>
        </Button>
        <Button asChild variant="outline" className="rounded-xl">
          <Link href="/destinations">Browse Destinations</Link>
        </Button>
      </div>
    </div>
  )
}
