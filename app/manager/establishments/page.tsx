import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import { MapPin, UtensilsCrossed, Hotel, Plus, ExternalLink, Settings2, FileText } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { requireManager } from "@/lib/auth/require-manager"
import { getManagerEstablishments, type ManagedEstablishmentSummary, type ManagedEstablishmentType } from "@/lib/auth/ownership"
import { getOpenApplicationsForApplicant } from "@/lib/services/establishment-applications.service"
import { APPLICATION_ESTABLISHMENT_TYPE_LABELS } from "@/lib/validations/establishment-application.schema"
import { formatDate } from "@/lib/utils/format"

export const metadata: Metadata = { title: "My Establishments" }

const GROUPS: { type: ManagedEstablishmentType; label: string; icon: typeof MapPin; manage: string; idParam: string }[] = [
  { type: "SPOT", label: "Tourist Spots", icon: MapPin, manage: "/manager/spot", idParam: "spotId" },
  { type: "DINING", label: "Dining Establishments", icon: UtensilsCrossed, manage: "/manager/dining", idParam: "diningId" },
  { type: "ACCOMMODATION", label: "Accommodations", icon: Hotel, manage: "/manager/accommodations", idParam: "accommodationId" },
]

const APPLICATION_STATUS: Record<string, { label: string; className: string }> = {
  PENDING: { label: "Pending Approval", className: "bg-amber-50 text-amber-700 border-amber-200" },
  UNDER_REVIEW: { label: "Under Review", className: "bg-sky-50 text-sky-700 border-sky-200" },
  REJECTED: { label: "Rejected", className: "bg-red-50 text-red-700 border-red-200" },
}

function EstablishmentCard({ e, manageHref, Icon }: { e: ManagedEstablishmentSummary; manageHref: string; Icon: typeof MapPin }) {
  return (
    <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden flex flex-col">
      <div className="relative aspect-[16/9] bg-stone-100">
        {e.coverImage ? (
          <Image src={e.coverImage} alt={e.name} fill className="object-cover" sizes="(max-width: 640px) 100vw, 33vw" />
        ) : (
          <div className="flex h-full items-center justify-center"><Icon className="h-10 w-10 text-stone-300" /></div>
        )}
      </div>
      <div className="p-4 flex-1 flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-stone-900 leading-snug">{e.name}</h3>
          <Badge variant="outline" className="shrink-0 rounded-full text-[10px] bg-emerald-50 text-emerald-700 border-emerald-200">
            Approved{e.isPublic ? " · Live" : " · Hidden"}
          </Badge>
        </div>
        {e.address && <p className="flex items-center gap-1 text-xs text-stone-500"><MapPin className="h-3 w-3 shrink-0" />{e.address}</p>}
        {e.shortDesc && <p className="text-sm text-stone-600 line-clamp-2">{e.shortDesc}</p>}
        <div className="mt-auto flex gap-2 pt-2">
          <Button size="sm" className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white" asChild>
            <Link href={manageHref}><Settings2 className="mr-1.5 h-3.5 w-3.5" />Manage</Link>
          </Button>
          {e.isPublic && (
            <Button size="sm" variant="outline" className="flex-1 rounded-xl" asChild>
              <Link href={e.publicPath} target="_blank"><ExternalLink className="mr-1.5 h-3.5 w-3.5" />View Public Page</Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

export default async function MyEstablishmentsPage() {
  const session = await requireManager()
  const [establishments, applications] = await Promise.all([
    getManagerEstablishments(),
    session.user.email ? getOpenApplicationsForApplicant(session.user.email) : Promise.resolve([]),
  ])

  return (
    <div className="space-y-8">
      <PageHeader title="My Establishments" description="Every establishment linked to your manager account.">
        <Button className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white" asChild>
          <Link href="/manager/establishments/new"><Plus className="mr-1.5 h-4 w-4" />Add Establishment</Link>
        </Button>
      </PageHeader>

      {GROUPS.map((g) => {
        const items = establishments.filter((e) => e.type === g.type)
        return (
          <section key={g.type} aria-label={g.label}>
            <h2 className="flex items-center gap-2 text-base font-semibold text-stone-900 mb-3">
              <g.icon className="h-4 w-4 text-stone-500" />
              {g.label} <span className="text-stone-400 font-normal">({items.length})</span>
            </h2>
            {items.length === 0 ? (
              <p className="text-sm text-stone-400">None yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {items.map((e) => (
                  <EstablishmentCard key={e.id} e={e} Icon={g.icon} manageHref={`${g.manage}?${g.idParam}=${e.id}`} />
                ))}
              </div>
            )}
          </section>
        )
      })}

      <section aria-label="Applications">
        <h2 className="flex items-center gap-2 text-base font-semibold text-stone-900 mb-3">
          <FileText className="h-4 w-4 text-stone-500" />
          Applications <span className="text-stone-400 font-normal">({applications.length})</span>
        </h2>
        {applications.length === 0 ? (
          <p className="text-sm text-stone-400">No pending or rejected applications.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {applications.map((a) => {
              const st = APPLICATION_STATUS[a.status]
              return (
                <div key={a.id} className="bg-white rounded-2xl border border-stone-200 p-4 flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-stone-900 leading-snug">{a.name}</h3>
                    <Badge variant="outline" className={`shrink-0 rounded-full text-[10px] ${st?.className ?? ""}`}>{st?.label ?? a.status}</Badge>
                  </div>
                  <p className="text-xs text-stone-500">{APPLICATION_ESTABLISHMENT_TYPE_LABELS[a.establishmentType]} · submitted {formatDate(a.createdAt)}</p>
                  {a.status === "REJECTED" && a.rejectionReason && (
                    <p className="rounded-lg bg-red-50 border border-red-100 px-3 py-2 text-xs text-red-700">
                      <span className="font-semibold">Reason:</span> {a.rejectionReason}
                    </p>
                  )}
                  {a.status !== "REJECTED" && (
                    <p className="text-xs text-stone-400">Not public yet — it appears here once the Tourism Office approves it.</p>
                  )}
                  <Button size="sm" variant="outline" className="mt-auto rounded-xl" asChild>
                    <Link href={`/manager/establishments/applications/${a.id}`}>View Application</Link>
                  </Button>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
