import type { Metadata } from "next"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { TravelGuideForm } from "@/components/features/admin/travel-guides/travel-guide-form"

export const metadata: Metadata = {
  title: "Add Travel Option",
  description: "Create a new travel option from a major city to Naawan.",
}

export default function NewTravelGuidePage() {
  return (
    <div>
      <PageHeader title="Add Travel Option" description="A city can have multiple options (e.g. By Air, By Sea + Land) — each one is added separately">
        <Button asChild variant="outline" className="rounded-xl">
          <Link href="/admin/travel-guides">
            <ChevronLeft className="mr-1 h-4 w-4" />
            Back to Travel Guides
          </Link>
        </Button>
      </PageHeader>

      <TravelGuideForm mode="create" />
    </div>
  )
}
