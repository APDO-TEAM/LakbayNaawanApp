import type { Metadata } from "next"
import { getCircuits } from "@/lib/services/tourism-circuit.service"
import { getSpots } from "@/lib/services/tourist-spots.service"
import { PageHeader } from "@/components/shared/page-header"
import { CircuitEditor } from "./circuit-editor"

export const metadata: Metadata = {
  title: "Tourism Circuits",
  description: "Manage curated tourism circuits in Naawan.",
}

export default async function TourismCircuitPage() {
  const [circuits, { spots }] = await Promise.all([
    getCircuits(),
    getSpots({ status: "PUBLISHED", pageSize: 100 }),
  ])

  return (
    <div>
      <PageHeader
        title="Tourism Circuits"
        description="Create and manage themed tourism routes."
      />
      <CircuitEditor circuits={circuits} publishedSpots={spots} />
    </div>
  )
}
