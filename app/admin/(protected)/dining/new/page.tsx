import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { DiningForm } from "@/components/features/admin/dining/dining-form"
import { getDiningTags } from "@/lib/services/dining-tags.service"
import { getAvailableManagers } from "@/lib/services/tourist-spots.service"

export const metadata: Metadata = {
  title: "Add Dining Establishment",
  description: "Create a new dining establishment listing.",
}

export default async function NewDiningPage() {
  const [tags, managers] = await Promise.all([
    getDiningTags(true),
    getAvailableManagers(),
  ])
  return (
    <div>
      <PageHeader
        title="Add Dining Establishment"
        description="Create a new dining listing for Naawan"
       />

      <DiningForm mode="create" tags={tags} managers={managers} />
    </div>
  )
}
