import type { Metadata } from "next"
import { getTransportFares } from "@/lib/services/fare-rates.service"
import { PageHeader } from "@/components/shared/page-header"
import { FareRatesTable } from "./fare-rates-table"

export const metadata: Metadata = { title: "Fare Rates" }

export default async function FareRatesPage() {
  const fares = await getTransportFares(false)
  return (
    <div>
      <PageHeader
        title="Transport Fare Rates"
        description="Manage transport fare information for tourists."
      />
      <FareRatesTable fares={fares} />
    </div>
  )
}
