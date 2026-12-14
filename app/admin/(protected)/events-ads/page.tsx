import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { getAdminEvents } from "@/lib/services/events.service"
import { EventsManager } from "@/components/features/admin/events/events-manager"

export const metadata: Metadata = { title: "Events Management" }
export const dynamic = "force-dynamic"

// Events Management (#159): the Tourism Office's events, separate from Things to Do
export default async function EventsManagementPage() {
  const events = await getAdminEvents()
  return (
    <div>
      <PageHeader title="Events Management" description="Create, update, and manage events in the Municipality of Naawan." />
      <EventsManager events={events} />
    </div>
  )
}
