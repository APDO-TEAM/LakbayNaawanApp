import Link from "next/link"
import Image from "@/components/shared/safe-image"
import { MapPin, Utensils, BedDouble, ExternalLink, Settings2, FileText, Mountain } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { getManagerEstablishments, type ManagedEstablishmentType } from "@/lib/auth/ownership"
import { getOpenApplicationsForApplicant } from "@/lib/services/establishment-applications.service"
import { AddEstablishmentMenu } from "./add-establishment-menu"
import { RowMenu } from "./row-menu"
import type { ApplicationEstablishmentType } from "@prisma/client"

export type EstablishmentFilter = "all" | "tourist-spots" | "dining" | "accommodations"

const SECTIONS: {
  filter: Exclude<EstablishmentFilter, "all">
  type: ManagedEstablishmentType
  appType: ApplicationEstablishmentType
  title: string
  sub: string
  icon: typeof MapPin
  tone: string
  manage: string
  idParam: string
}[] = [
  { filter: "tourist-spots", type: "SPOT", appType: "DESTINATION", title: "Tourist Spots", sub: "Manage your tourist destinations.", icon: Mountain, tone: "bg-emerald-50 text-emerald-600", manage: "/manager/spot", idParam: "spotId" },
  { filter: "accommodations", type: "ACCOMMODATION", appType: "ACCOMMODATION", title: "Accommodations", sub: "Manage your accommodations.", icon: BedDouble, tone: "bg-sky-50 text-blue-600", manage: "/manager/accommodations", idParam: "accommodationId" },
  { filter: "dining", type: "DINING", appType: "DINING", title: "Dining Establishments", sub: "Manage your dining establishments.", icon: Utensils, tone: "bg-orange-50 text-orange-500", manage: "/manager/dining", idParam: "diningId" },
]

const STATUS = {
  APPROVED: { label: "Approved", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  PENDING: { label: "Pending Approval", className: "bg-amber-50 text-amber-700 border-amber-200" },
  UNDER_REVIEW: { label: "Pending Approval", className: "bg-amber-50 text-amber-700 border-amber-200" },
  REJECTED: { label: "Rejected", className: "bg-red-50 text-red-700 border-red-200" },
} as const

interface Row {
  key: string
  name: string
  photo: string | null
  location: string | null
  description: string | null
  status: keyof typeof STATUS
  hidden?: boolean
  rejectionReason?: string | null
  manageHref?: string
  publicHref?: string
  /** Approved but not yet public: the View Public Page button shows, disabled. */
  publicPending?: boolean
  applicationHref?: string
}

function EstablishmentRow({ row, Icon }: { row: Row; Icon: typeof MapPin }) {
  const st = STATUS[row.status]
  return (
    <li className="flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3">
      <div className="relative h-24 w-full sm:w-44 shrink-0 overflow-hidden rounded-lg bg-stone-100">
        {row.photo ? <Image src={row.photo} alt={row.name} fill sizes="144px" className="object-cover" /> : <div className="flex h-full items-center justify-center"><Icon className="h-6 w-6 text-stone-300" /></div>}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-lg font-bold text-stone-900">{row.name}</h3>
          <Badge variant="outline" className={`rounded-md text-[11px] ${st.className}`}>{st.label}{row.status === "APPROVED" && row.hidden ? " · Hidden" : ""}</Badge>
        </div>
        {row.location && <p className="flex items-center gap-1 text-sm text-stone-500 mt-0.5"><MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-600" />{row.location}</p>}
        {row.description && <p className="text-sm text-stone-600 line-clamp-2 mt-0.5">{row.description}</p>}
        {row.status === "REJECTED" && row.rejectionReason && (
          <p className="text-xs text-red-700 mt-1"><span className="font-semibold">Reason:</span> {row.rejectionReason}</p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {row.manageHref && (
          <Button className="h-10 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-5" asChild>
            <Link href={row.manageHref}><Settings2 className="mr-1.5 h-4 w-4" />Manage</Link>
          </Button>
        )}
        {row.publicHref ? (
          <Button variant="outline" className="h-10 rounded-lg px-4" asChild>
            <Link href={row.publicHref} target="_blank"><ExternalLink className="mr-1.5 h-4 w-4" />View Public Page</Link>
          </Button>
        ) : row.publicPending ? (
          <Button variant="outline" className="h-10 rounded-lg px-4" disabled title="Hidden until the Tourism Office publishes it">
            <ExternalLink className="mr-1.5 h-4 w-4" />View Public Page
          </Button>
        ) : null}
        {row.applicationHref && (
          <Button variant="outline" className="h-10 rounded-lg px-4" asChild>
            <Link href={row.applicationHref}><FileText className="mr-1.5 h-4 w-4 text-emerald-600" />View Application</Link>
          </Button>
        )}
        <RowMenu name={row.name} manageHref={row.manageHref} publicHref={row.publicHref} applicationHref={row.applicationHref} />
      </div>
    </li>
  )
}

/** My Establishments (Revision Report v2 §3.1–3.2): compact rows grouped by type, optionally filtered. */
export async function MyEstablishmentsView({ filter, email }: { filter: EstablishmentFilter; email: string | null | undefined }) {
  const [establishments, applications] = await Promise.all([
    getManagerEstablishments(),
    email ? getOpenApplicationsForApplicant(email) : Promise.resolve([]),
  ])
  const sections = SECTIONS.filter((s) => filter === "all" || s.filter === filter)
  const title = filter === "all" ? "My Establishments" : sections[0].title

  return (
    <div className="space-y-5">
      <PageHeader title={title} description={filter === "all" ? "Manage all your establishments in one account." : sections[0].sub}>
        <AddEstablishmentMenu />
      </PageHeader>

      {sections.map((s) => {
        const rows: Row[] = [
          ...establishments.filter((e) => e.type === s.type).map((e) => ({
            key: e.id, name: e.name, photo: e.coverImage, location: e.address, description: e.shortDesc, status: "APPROVED" as const, hidden: !e.isPublic,
            manageHref: `${s.manage}?${s.idParam}=${e.id}`, publicHref: e.isPublic ? e.publicPath : undefined, publicPending: !e.isPublic,
          })),
          // Pending / rejected: no Manage or View Public Page — View Application only.
          ...applications.filter((a) => a.establishmentType === s.appType).map((a) => ({
            key: a.id, name: a.name, photo: a.photoUrls[0] ?? null, location: a.address, description: null,
            status: a.status as keyof typeof STATUS, rejectionReason: a.rejectionReason, applicationHref: `/manager/establishments/applications/${a.id}`,
          })),
        ]
        if (filter === "all" && rows.length === 0) return null
        return (
          <section key={s.filter} aria-label={s.title} className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
            <div className={`flex items-center gap-4 px-5 py-4 ${s.tone}`}>
              <s.icon className="h-10 w-10" strokeWidth={2.2} />
              <div>
                <h2 className="text-lg font-bold text-stone-900">{s.title}</h2>
                <p className="text-sm text-stone-500">{s.sub}</p>
              </div>
            </div>
            {rows.length === 0 ? (
              <p className="px-4 py-6 text-sm text-stone-400">None yet — use Add Establishment to apply for one.</p>
            ) : (
              <ul className="divide-y divide-stone-100">{rows.map((r) => <EstablishmentRow key={r.key} row={r} Icon={s.icon} />)}</ul>
            )}
          </section>
        )
      })}
      {filter === "all" && establishments.length === 0 && applications.length === 0 && (
        <p className="rounded-2xl border border-dashed border-stone-200 bg-white p-8 text-center text-sm text-stone-500">No establishments yet — use Add Establishment to apply for one.</p>
      )}
    </div>
  )
}
