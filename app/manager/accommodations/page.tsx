import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import { Hotel, Star, ExternalLink, MapPin, Home, BedDouble, Images, Sparkles, Phone, FileText, ChevronRight, Pencil, Upload, Mail, Globe, Share2 } from "lucide-react"
import { ToggleEditCard } from "@/components/features/manager/accommodations/toggle-edit-card"
import { LocationMapPreview } from "@/components/features/accommodations/location-map-preview"
import { AmenityIcon } from "@/components/shared/amenity-icon"
import { cn } from "@/lib/utils"
import { getManagerAccommodation } from "@/lib/auth/ownership"
import { getAccommodationById, getAccommodationReviewToken } from "@/lib/services/accommodations.service"
import { AccommodationReviewQRCard } from "@/components/features/accommodations/accommodation-review-qr-card"
import { getAmenities } from "@/lib/services/amenities.service"
import { getAccommodationFeedback } from "@/lib/services/accommodation-feedback.service"
import { ACCOMMODATION_STATUS_LABELS } from "@/lib/validations/accommodation.schema"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { ManagerAccommodationImageManager } from "@/components/features/manager/accommodations/manager-accommodation-image-manager"
import { ManagerAccommodationSectionForm, type ManagerAccommodationValues } from "@/components/features/manager/accommodations/manager-accommodation-section-form"
import { ManagerRoomsPanel } from "@/components/features/manager/accommodations/manager-rooms-panel"
import { formatDate } from "@/lib/utils/format"

export const metadata: Metadata = {
  title: "Accommodation Management",
  description: "Manage your accommodation's public listing.",
}

const STATUS_COLORS: Record<string, string> = {
  PUBLISHED: "bg-emerald-100 text-emerald-700 border-emerald-200",
  DRAFT: "bg-amber-100 text-amber-700 border-amber-200",
  ARCHIVED: "bg-stone-100 text-stone-600 border-stone-200",
}

const TABS = [
  { value: "overview", label: "Overview", icon: Home },
  { value: "rooms", label: "Rooms", icon: BedDouble },
  { value: "photos", label: "Photos", icon: Images },
  { value: "amenities", label: "Amenities", icon: Sparkles },
  { value: "contact", label: "Contact & Location", icon: MapPin },
  { value: "reviews", label: "Reviews", icon: Star },
] as const

function PanelCard({ icon: Icon, title, action, children }: { icon: typeof Home; title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2.5 font-semibold text-stone-900">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"><Icon className="h-4 w-4" /></span>{title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}

interface ManagerAccommodationPageProps {
  searchParams: Promise<{ accommodationId?: string; tab?: string }>
}

/** Accommodation Management panel (Revision Report §18.9). */
export default async function ManagerAccommodationPage({ searchParams }: ManagerAccommodationPageProps) {
  const { accommodationId, tab } = await searchParams
  const accommodationSummary = await getManagerAccommodation(accommodationId)

  if (!accommodationSummary) {
    return (
      <div>
        <PageHeader title="Accommodation Management" />
        <EmptyState icon={Hotel} title="No accommodation assigned" description="You have not been assigned to manage an accommodation. Contact the system administrator to get assigned." className="mt-8" />
      </div>
    )
  }

  const [accommodation, amenities, reviews, reviewToken] = await Promise.all([
    getAccommodationById(accommodationSummary.id),
    getAmenities(true),
    getAccommodationFeedback({ accommodationId: accommodationSummary.id, page: 1, pageSize: 10 }),
    getAccommodationReviewToken(accommodationSummary.id),
  ])
  if (!accommodation) return null

  const initial: ManagerAccommodationValues = {
    name: accommodation.name,
    accommodationType: accommodation.accommodationType ?? "",
    shortDesc: accommodation.shortDesc,
    description: accommodation.description,
    checkInTime: accommodation.checkInTime ?? "",
    checkOutTime: accommodation.checkOutTime ?? "",
    amenityIds: accommodation.amenities.map((a) => a.id),
    contactPhone: accommodation.contactPhone ?? "",
    contactEmail: accommodation.contactEmail ?? "",
    website: accommodation.website ?? "",
    facebookUrl: accommodation.facebookUrl ?? "",
    googleMapsUrl: accommodation.googleMapsUrl ?? "",
    address: accommodation.address,
    barangay: accommodation.barangay ?? "",
    lat: accommodation.lat,
    lng: accommodation.lng,
  }
  const activeTab = TABS.some((t) => t.value === tab) ? tab! : "overview"
  const tabHref = (t: string) => `/manager/accommodations?${new URLSearchParams({ ...(accommodationId && { accommodationId }), tab: t })}`
  const statusLabel = ACCOMMODATION_STATUS_LABELS[accommodation.status as keyof typeof ACCOMMODATION_STATUS_LABELS] ?? accommodation.status
  const editLink = (t: string, label = "Edit") => (
    <Button asChild size="sm" variant="outline" className="rounded-xl"><Link href={tabHref(t)}><Pencil className="mr-1 h-3.5 w-3.5" />{label}</Link></Button>
  )
  const contactRows = [
    { icon: Phone, value: accommodation.contactPhone },
    { icon: Mail, value: accommodation.contactEmail },
    { icon: Globe, value: accommodation.website },
    { icon: Share2, value: accommodation.facebookUrl },
    { icon: MapPin, value: accommodation.address },
  ]

  return (
    <div className="space-y-6">
      {/* Hero header (Revision Report v2 §6.9) */}
      <div className="relative overflow-hidden rounded-2xl bg-emerald-900">
        {accommodation.coverImage && <Image src={accommodation.coverImage} alt="" fill sizes="100vw" className="object-cover" priority />}
        <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/55 to-black/20" />
        <div className="relative flex flex-wrap items-end justify-between gap-4 p-5 sm:p-7">
          <div className="space-y-2">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-white/75">
              <Link href="/manager/establishments" className="hover:text-white">My Establishments</Link><ChevronRight className="h-3 w-3" /><span>Accommodation</span>
            </nav>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl sm:text-3xl font-bold text-white">{accommodation.name}</h1>
              <Badge className={`rounded-full border text-xs px-3 py-1 ${STATUS_COLORS[accommodation.status] ?? ""}`}>{statusLabel}</Badge>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/85">
              <span className="flex items-center gap-1"><MapPin className="h-4 w-4" />{accommodation.barangay ? `${accommodation.barangay}, ` : ""}Naawan, Misamis Oriental</span>
              <span className="flex items-center gap-1"><Star className="h-4 w-4 fill-amber-400 text-amber-400" />{accommodation.rating.toFixed(1)} · {accommodation.reviewCount} review{accommodation.reviewCount !== 1 ? "s" : ""}</span>
            </div>
            <p className="text-[11px] text-white/60">Status is set by the Tourism Office.</p>
          </div>
          <Button asChild className="rounded-xl bg-white text-stone-900 hover:bg-stone-100">
            <Link href={`/accommodations/${accommodation.slug}`} target="_blank" rel="noopener noreferrer">View Public Page<ExternalLink className="ml-2 h-4 w-4" /></Link>
          </Button>
        </div>
      </div>

      <Tabs key={activeTab} defaultValue={activeTab} className="w-full">
        <TabsList className="flex h-auto w-full justify-start gap-1 overflow-x-auto rounded-none border-b border-stone-200 bg-transparent p-0">
          {TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value}
              className="flex-none gap-2 rounded-none border-b-2 border-transparent px-4 py-2.5 text-sm text-stone-600 shadow-none data-[state=active]:border-emerald-600 data-[state=active]:bg-transparent data-[state=active]:text-emerald-800 data-[state=active]:shadow-none">
              <t.icon className="h-4 w-4" />{t.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="overview" className="mt-5">
          <div className="space-y-5">
            <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-5 items-start">
              <ToggleEditCard
                title="Basic Information"
                icon={<FileText className="h-4 w-4" />}
                summary={
                  <div className="flex flex-col sm:flex-row gap-4">
                    <div className="relative h-36 sm:w-56 shrink-0 overflow-hidden rounded-xl bg-emerald-50">
                      {accommodation.coverImage ? <Image src={accommodation.coverImage} alt={accommodation.name} fill sizes="224px" className="object-cover" />
                        : <div className="flex h-full items-center justify-center"><Hotel className="h-8 w-8 text-emerald-200" /></div>}
                    </div>
                    <dl className="grid flex-1 grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 text-sm">
                      <div><dt className="text-xs text-stone-400">Accommodation Name</dt><dd className="font-semibold text-stone-900">{accommodation.name}</dd></div>
                      <div><dt className="text-xs text-stone-400">Type</dt><dd className="text-stone-800">{accommodation.accommodationType ?? "—"}</dd></div>
                      <div><dt className="text-xs text-stone-400">Status</dt><dd><span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_COLORS[accommodation.status] ?? ""}`}>{statusLabel}</span></dd></div>
                      <div className="col-span-2 sm:col-span-3"><dt className="text-xs text-stone-400">Short Description</dt><dd className="text-stone-700">{accommodation.shortDesc}</dd></div>
                    </dl>
                  </div>
                }
                form={<ManagerAccommodationSectionForm accommodationId={accommodation.id} section="overview" initial={initial} />}
              />
              <PanelCard icon={Images} title="Accommodation Photos" action={editLink("photos", "Manage Photos")}>
                <div className="grid grid-cols-3 gap-2">
                  {accommodation.images.slice(0, 5).map((img, i) => (
                    <div key={img.id} className={cn("relative overflow-hidden rounded-lg bg-stone-100", i === 0 ? "col-span-2 row-span-2 aspect-[4/3]" : "aspect-square")}>
                      <Image src={img.url} alt={img.alt ?? accommodation.name} fill sizes="200px" className="object-cover" />
                    </div>
                  ))}
                  <Link href={tabHref("photos")} className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-stone-200 text-xs text-stone-500 hover:border-emerald-400">
                    <Upload className="h-4 w-4" />Upload Photos
                  </Link>
                </div>
              </PanelCard>
            </div>
              <ManagerRoomsPanel accommodationId={accommodation.id} rooms={accommodation.roomTypes} />
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
              <PanelCard icon={Sparkles} title="Amenities" action={editLink("amenities")}>
                {accommodation.amenities.length === 0 ? <p className="text-sm text-stone-400">No amenities selected yet.</p> : (
                  <ul className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {accommodation.amenities.map((a) => (
                      <li key={a.id} className="flex flex-col items-center gap-1 rounded-xl bg-emerald-50/70 px-2 py-3 text-center text-xs text-stone-700">
                        <AmenityIcon icon={a.icon} className="h-5 w-5 text-emerald-700" />{a.name}
                      </li>
                    ))}
                  </ul>
                )}
              </PanelCard>
              <PanelCard icon={Phone} title="Contact & Location" action={editLink("contact")}>
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3">
                  <ul className="space-y-2 text-sm min-w-0">
                    {contactRows.map(({ icon: Icon, value }, i) => (
                      <li key={i} className="flex items-center gap-2.5"><Icon className="h-4 w-4 shrink-0 text-emerald-600" /><span className={cn("truncate", value ? "text-stone-700" : "text-stone-400")}>{value || "Not provided yet"}</span></li>
                    ))}
                  </ul>
                  {accommodation.lat != null && accommodation.lng != null && (
                    <div className="sm:w-44"><LocationMapPreview lat={accommodation.lat} lng={accommodation.lng} label={accommodation.name} /></div>
                  )}
                </div>
              </PanelCard>
            </div>
          </div>
        </TabsContent>
        <TabsContent value="rooms" className="mt-4">
          <ManagerRoomsPanel accommodationId={accommodation.id} rooms={accommodation.roomTypes} />
        </TabsContent>
        <TabsContent value="photos" className="mt-4">
          <ManagerAccommodationImageManager accommodationId={accommodation.id} images={accommodation.images} />
          <p className="mt-2 text-xs text-stone-400">Room-specific photos are managed inside each room (Rooms tab).</p>
        </TabsContent>
        <TabsContent value="amenities" className="mt-4">
          <ManagerAccommodationSectionForm accommodationId={accommodation.id} section="amenities" initial={initial} amenities={amenities.map((a) => ({ id: a.id, name: a.name }))} />
        </TabsContent>
        <TabsContent value="contact" className="mt-4">
          <ManagerAccommodationSectionForm accommodationId={accommodation.id} section="contact" initial={initial} />
        </TabsContent>
        <TabsContent value="reviews" className="mt-4 space-y-4">
          {reviewToken && <AccommodationReviewQRCard accommodationId={accommodation.id} reviewToken={reviewToken} name={accommodation.name} />}
          <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-semibold text-stone-900">Reviews ({reviews.total})</h2>
              <Button asChild size="sm" variant="outline" className="rounded-xl"><Link href="/manager/accommodations/feedback">Reply to reviews</Link></Button>
            </div>
            <p className="text-xs text-stone-400">Ratings and review text can&apos;t be edited — you can reply from the reviews page.</p>
            {reviews.feedback.length === 0 ? <p className="text-sm text-stone-400">No reviews yet.</p> : (
              <ul className="divide-y divide-stone-100">
                {reviews.feedback.map((r) => (
                  <li key={r.id} className="py-3">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-medium text-stone-900">{r.visitorName?.trim() || "Anonymous"}</span>
                      <span className="flex items-center gap-2 text-xs text-stone-500"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />{r.rating} · {formatDate(r.createdAt)} · {r.isApproved ? "Public" : "Pending approval"}</span>
                    </div>
                    {r.comment && <p className="text-sm text-stone-600 mt-1">{r.comment}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
