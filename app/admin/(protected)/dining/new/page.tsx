import type { Metadata } from "next"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { DiningForm } from "@/components/features/admin/dining/dining-form"
import { getDiningTags } from "@/lib/services/dining-tags.service"

export const metadata: Metadata = {
  title: "Add Dining Establishment",
  description: "Create a new dining establishment listing.",
}

export default async function NewDiningPage() {
  const tags = await getDiningTags(true)
  return (
    <div>
      <PageHeader
        title="Add Dining Establishment"
        description="Create a new dining listing for Naawan"
      >
        <Button asChild variant="outline" className="rounded-xl">
          <Link href="/admin/dining">
            <ChevronLeft className="mr-1 h-4 w-4" />
            Back to Dining
          </Link>
        </Button>
      </PageHeader>

      <DiningForm mode="create" tags={tags} />
    </div>
  )
}
