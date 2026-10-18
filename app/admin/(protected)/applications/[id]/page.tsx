import type { Metadata } from "next"
import { notFound } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { ChevronLeft } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { getApplicationById, markApplicationSeen, applicationRooms } from "@/lib/services/establishment-applications.service"
import { requireAdmin } from "@/lib/auth/require-admin"
import {
  APPLICATION_ESTABLISHMENT_TYPE_LABELS,
} from "@/lib/validations/establishment-application.schema"
import { ApplicationReviewPanel } from "@/components/features/admin/applications/application-review-panel"
import { formatDate, formatCurrency } from "@/lib/utils/format"
import type { ApplicationStatus } from "@prisma/client"

const STATUS_COLORS: Record<ApplicationStatus, string> = {
  PENDING: "bg-amber-50 text-amber-700 border-amber-200",
  UNDER_REVIEW: "bg-sky-50 text-sky-700 border-sky-200",
  APPROVED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  REJECTED: "bg-red-50 text-red-700 border-red-200",
}

interface ApplicationDetailPageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: ApplicationDetailPageProps): Promise<Metadata> {
  const { id } = await params
  const app = await getApplicationById(id)
  return { title: app ? `Application: ${app.name}` : "Application" }
}

export default async function ApplicationDetailPage({ params }: ApplicationDetailPageProps) {
  const { id } = await params
  const [session, app] = await Promise.all([requireAdmin(), getApplicationById(id)])
  if (!app) notFound()
  if (!app.seenByAdminAt) await markApplicationSeen(app.id, session.user.id)

  return (
    <div className="space-y-6">
      <PageHeader title={app.name} description={`${APPLICATION_ESTABLISHMENT_TYPE_LABELS[app.establishmentType]}${app.accommodationType ? ` · ${app.accommodationType}` : ""}`}>
        <Button asChild variant="outline" className="rounded-xl">
          <Link href="/admin/applications">
            <ChevronLeft className="mr-1 h-4 w-4" />
            Back to Applications
          </Link>
        </Button>
      </PageHeader>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-stone-900">Establishment Details</h2>
              <Badge variant="outline" className={`text-xs rounded-full ${STATUS_COLORS[app.status]}`}>
                {app.status.replace("_", " ")}
              </Badge>
            </div>
            <Separator />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-stone-400">Address</p>
                <p className="text-stone-700">{app.address}</p>
              </div>
              {app.barangay && (
                <div>
                  <p className="text-xs text-stone-400">Barangay</p>
                  <p className="text-stone-700">{app.barangay}</p>
                </div>
              )}
              {app.contactPhone && (
                <div>
                  <p className="text-xs text-stone-400">Contact Phone</p>
                  <p className="text-stone-700">{app.contactPhone}</p>
                </div>
              )}
              <div>
                <p className="text-xs text-stone-400">Submitted</p>
                <p className="text-stone-700">{formatDate(app.createdAt)}</p>
              </div>
            </div>
            {app.shortDesc && (
              <div>
                <p className="text-xs text-stone-400">Short Description</p>
                <p className="text-sm text-stone-700">{app.shortDesc}</p>
              </div>
            )}
            <div>
              <p className="text-xs text-stone-400">Description</p>
              <p className="text-sm text-stone-700 whitespace-pre-line">{app.description}</p>
            </div>
          </div>

          {app.establishmentType === "ACCOMMODATION" && (
            <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
              <h2 className="font-semibold text-stone-900">Room Accommodations</h2>
              <Separator />
              {applicationRooms(app.rooms).length === 0 ? (
                <p className="text-sm text-stone-400">No rooms listed — they can be added after approval.</p>
              ) : (
                <table className="w-full text-sm" aria-label="Listed rooms">
                  <thead className="text-left text-xs text-stone-500"><tr><th className="py-1">Category / Type</th><th>Room</th><th>Capacity</th><th className="text-right">Rate / night</th></tr></thead>
                  <tbody className="divide-y divide-stone-100">
                    {applicationRooms(app.rooms).map((rm, i) => (
                      <tr key={i}><td className="py-2 text-stone-600">{rm.category || "—"}</td><td className="font-medium text-stone-900">{rm.name}</td><td className="text-stone-600">{rm.capacity}</td><td className="text-right font-semibold">{formatCurrency(rm.pricePerNight)}</td></tr>
                    ))}
                  </tbody>
                </table>
              )}
              <p className="text-xs text-stone-400">Approving creates these rooms on the new listing.</p>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
            <h2 className="font-semibold text-stone-900">Photos</h2>
            <Separator />
            {[{ label: "Establishment", urls: app.photoUrls }, { label: "Menu", urls: app.menuPhotoUrls }]
              .filter((g) => g.urls.length > 0)
              .map((g) => (
                <div key={g.label} className="space-y-2">
                  <p className="text-xs text-stone-400">{g.label} photos ({g.urls.length})</p>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {g.urls.map((url, i) => (
                      <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="relative aspect-square overflow-hidden rounded-xl border border-stone-200 bg-stone-100">
                        <Image src={url} alt={`${g.label} photo ${i + 1}`} fill sizes="160px" className="object-cover" />
                      </a>
                    ))}
                  </div>
                </div>
              ))}
            {app.photoUrls.length === 0 && app.menuPhotoUrls.length === 0 && (
              <p className="text-sm text-stone-400">No photos were uploaded with this application.</p>
            )}
            <p className="text-xs text-stone-400">On approval these become the listing&apos;s gallery; the first establishment photo is the cover.</p>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
            <h2 className="font-semibold text-stone-900">Applicant</h2>
            <Separator />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-stone-400">Name</p>
                <p className="text-stone-700">{app.applicantName}</p>
              </div>
              <div>
                <p className="text-xs text-stone-400">Email</p>
                <p className="text-stone-700">{app.applicantEmail}</p>
              </div>
              {app.applicantPhone && (
                <div>
                  <p className="text-xs text-stone-400">Phone</p>
                  <p className="text-stone-700">{app.applicantPhone}</p>
                </div>
              )}
            </div>
          </div>

          {app.status === "REJECTED" && app.rejectionReason && (
            <div className="bg-red-50 rounded-2xl border border-red-200 p-4 sm:p-6">
              <h2 className="font-semibold text-red-800 mb-2">Rejection Reason</h2>
              <p className="text-sm text-red-700">{app.rejectionReason}</p>
            </div>
          )}

          {app.reviewedBy && (
            <p className="text-xs text-stone-400">
              Reviewed by {app.reviewedBy.name ?? app.reviewedBy.email} on {app.reviewedAt ? formatDate(app.reviewedAt) : "—"}
            </p>
          )}
        </div>

        <div className="lg:col-span-1">
          <ApplicationReviewPanel
            id={app.id}
            status={app.status}
            businessPermitKey={app.businessPermitKey}
            managerCredentialsEmailSent={app.managerCredentialsEmailSent}
          />
        </div>
      </div>
    </div>
  )
}
