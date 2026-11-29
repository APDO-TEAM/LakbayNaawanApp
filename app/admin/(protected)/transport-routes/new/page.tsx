import type { Metadata } from "next"
import { BackButton } from "@/components/shared/back-button"
import { PageHeader } from "@/components/shared/page-header"
import { TransportRouteForm } from "@/components/features/admin/transport-routes/transport-route-form"
import { getRouteKeys, getRouteSpotOptions } from "@/lib/services/transport-route.service"
import { ROUTE_FORM_TYPES } from "@/lib/validations/transport-route.schema"

export const metadata: Metadata = {
  title: "Add Transportation Route",
  description: "Register transportation fares between destinations.",
}

/** Add Route — one or many routes in one save (#380) */
export default async function NewTransportRoutePage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; type?: string }> }) {
  const [spots, existing, { from, to, type }] = await Promise.all([getRouteSpotOptions(), getRouteKeys(), searchParams])
  const known = (id?: string) => (id && spots.some((s) => s.id === id) ? id : undefined)
  const t = ROUTE_FORM_TYPES.find((x) => x === type)
  return (
    <div>
      <BackButton href="/admin/transport-routes" label="Transport Fare Routes" />
      <PageHeader title="Add Transportation Route" description="Manage transportation routes and fares between destinations." />
      <TransportRouteForm mode="create" spots={spots} existing={existing}
        defaults={{ fromSpotIds: known(from) ? [from!] : [], toSpotIds: known(to) ? [to!] : [], transportTypes: t ? [t] : [] }} />
    </div>
  )
}
