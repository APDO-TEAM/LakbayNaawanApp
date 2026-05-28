import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { ReportGenerator } from "./report-generator"

export const metadata: Metadata = {
  title: "Reports",
  description: "Generate and export tourism performance reports.",
}

export default function ReportsPage() {
  return (
    <div>
      <PageHeader
        title="Reports"
        description="Generate monthly, quarterly, or custom tourism performance reports."
      />
      <ReportGenerator />
    </div>
  )
}
