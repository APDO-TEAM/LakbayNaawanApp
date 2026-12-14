import type { Metadata } from "next"
import { PhotoThumbs } from "@/components/shared/image-carousel"
import { notFound } from "next/navigation"
import { PageHeader } from "@/components/shared/page-header"
import { Badge } from "@/components/ui/badge"
import { requireManager } from "@/lib/auth/require-manager"
import { getApplicationById } from "@/lib/services/establishment-applications.service"
import { APPLICATION_ESTABLISHMENT_TYPE_LABELS } from "@/lib/validations/establishment-application.schema"
import { formatDate } from "@/lib/utils/format"

export const metadata: Metadata = { title: "Application" }

const STATUS: Record<string, string> = {
  PENDING: "Pending Approval",
  UNDER_REVIEW: "Under Review",
  APPROVED: "Approved",
  REJECTED: "Rejected",
}

export default async function ManagerApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireManager()
  const { id } = await params
  const app = await getApplicationById(id)
  // Managers may only see their own applications.
  if (!app || app.applicantEmail.toLowerCase() !== session.user.email?.toLowerCase()) notFound()

  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader title={app.name} description={`${APPLICATION_ESTABLISHMENT_TYPE_LABELS[app.establishmentType]} · submitted ${formatDate(app.createdAt)}`} />

      <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
        <div className="flex items-center gap-2">
          <span className="text-sm text-stone-500">Status</span>
          <Badge variant="outline" className="rounded-full">{STATUS[app.status] ?? app.status}</Badge>
        </div>
        {app.status === "REJECTED" && app.rejectionReason && (
          <p className="rounded-lg bg-red-50 border border-red-100 px-3 py-2 text-sm text-red-700">
            <span className="font-semibold">Reason:</span> {app.rejectionReason}
          </p>
        )}
        <p className="text-sm text-stone-600"><span className="text-stone-400">Address:</span> {app.address}</p>
        <p className="text-sm text-stone-600 whitespace-pre-line">{app.description}</p>
      </div>

      {app.photoUrls.length > 0 && (
        <div className="bg-white rounded-2xl border border-stone-200 p-5">
          <p className="text-sm font-semibold text-stone-900 mb-3">Photos</p>
          <PhotoThumbs urls={app.photoUrls} alt={app.name} />
        </div>
      )}
    </div>
  )
}
