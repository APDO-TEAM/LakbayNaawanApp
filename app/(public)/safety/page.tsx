import type { Metadata } from "next"
import {
  Phone, ShieldAlert, Leaf, CloudRain, MapPin,
  Clock, AlertTriangle, CheckCircle2, Info,
} from "lucide-react"
import { getEmergencyContacts } from "@/lib/services/emergency-contacts.service"
import type { Prisma } from "@prisma/client"

type EmergencyContact = Prisma.EmergencyContactGetPayload<Record<string, never>>
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"

export const metadata: Metadata = {
  title: "Safety & Emergency Contacts",
  description: "Emergency contacts, safety guidelines, and travel tips for visiting Naawan, Misamis Oriental.",
}

export const revalidate = 3600

const ROLE_STYLES: Record<string, { bg: string; text: string; border: string; iconBg: string }> = {
  Police:             { bg: "bg-blue-50",    text: "text-blue-700",    border: "border-blue-200",    iconBg: "bg-blue-100" },
  "Medical / Hospital": { bg: "bg-red-50",  text: "text-red-700",     border: "border-red-200",     iconBg: "bg-red-100" },
  "Fire Department":  { bg: "bg-orange-50",  text: "text-orange-700",  border: "border-orange-200",  iconBg: "bg-orange-100" },
  "Coast Guard":      { bg: "bg-sky-50",     text: "text-sky-700",     border: "border-sky-200",     iconBg: "bg-sky-100" },
  "Tourism Office":   { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200", iconBg: "bg-emerald-100" },
  "Disaster Response":{ bg: "bg-rose-50",    text: "text-rose-700",    border: "border-rose-200",    iconBg: "bg-rose-100" },
}
const DEFAULT_STYLE = { bg: "bg-stone-50", text: "text-stone-700", border: "border-stone-200", iconBg: "bg-stone-100" }

const SAFETY_TIPS = [
  "Always inform someone of your itinerary before heading to remote destinations.",
  "Bring enough water — at least 1.5L per person for outdoor excursions.",
  "Check weather forecasts before hiking or swimming. Avoid activities during heavy rain.",
  "Respect posted rules at each destination; some areas have restricted swimming zones.",
  "Keep emergency contact numbers saved before you depart.",
  "Do not litter. Bring your trash back to the proper disposal area.",
  "Travel with a companion, especially for mountain trails and isolated beaches.",
  "Wear reef-safe sunscreen to protect coral ecosystems in Naawan's coastal waters.",
]

const ECO_REMINDERS = [
  "Leave No Trace — carry out everything you carry in.",
  "Do not pick flowers, shells, or remove any natural items from sites.",
  "Stay on marked trails to protect native vegetation.",
  "Respect wildlife — observe from a distance and never feed animals.",
  "Support local businesses and guides to benefit the community.",
]

const WEATHER_TIPS = [
  { season: "Nov – Apr (Dry)", tip: "Best time to visit beaches and trails. Bring sun protection and stay hydrated." },
  { season: "May – Oct (Wet)", tip: "Carry a rain jacket. Trails may be slippery — wear proper footwear." },
  { season: "Typhoon Season", tip: "Monitor PAGASA advisories. Avoid coastal and highland areas during tropical cyclones." },
]

export default async function SafetyPage() {
  const contacts = await getEmergencyContacts()

  return (
    <div className="min-h-screen bg-stone-50">
      {/* Hero */}
      <div className="bg-gradient-to-br from-red-900 via-red-800 to-rose-900 relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -top-20 -right-20 h-64 w-64 rounded-full bg-red-500/10 blur-3xl" />
          <div className="absolute -bottom-20 -left-20 h-64 w-64 rounded-full bg-rose-500/10 blur-3xl" />
        </div>
        <div className="relative z-10 mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10">
              <ShieldAlert className="h-6 w-6 text-white" />
            </div>
            <Badge className="rounded-full border-0 bg-white/15 text-white text-sm px-4 py-1">
              Safety Information
            </Badge>
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-white leading-tight mb-3">
            Safety & Emergency Contacts
          </h1>
          <p className="text-red-200 text-base sm:text-lg max-w-2xl leading-relaxed">
            Your safety is our priority. Keep these contacts handy before and during your visit to Naawan.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-12">

        {/* Emergency contacts */}
        <section>
          <div className="flex items-center gap-3 mb-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-100">
              <Phone className="h-5 w-5 text-red-600" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-stone-900">Emergency Contacts</h2>
              <p className="text-stone-500 text-sm">Call immediately in case of emergency</p>
            </div>
          </div>

          {contacts.length === 0 ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-stone-400">
              <Phone className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p>Emergency contacts not yet configured.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {contacts.map((contact: EmergencyContact) => {
                const style = ROLE_STYLES[contact.role] ?? DEFAULT_STYLE
                return (
                  <div
                    key={contact.id}
                    className={`rounded-2xl border ${style.border} ${style.bg} p-5 flex items-start gap-4`}
                  >
                    <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${style.iconBg}`}>
                      <Phone className={`h-5 w-5 ${style.text}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`font-bold text-base leading-tight ${style.text}`}>{contact.name}</p>
                      <Badge variant="outline" className={`mt-1 rounded-full text-xs border px-2 py-0.5 ${style.border} ${style.text} bg-transparent`}>
                        {contact.role}
                      </Badge>
                      <a
                        href={`tel:${contact.phone}`}
                        className={`flex items-center gap-1.5 mt-2 font-bold text-lg ${style.text} hover:underline`}
                      >
                        <Phone className="h-4 w-4" />
                        {contact.phone}
                      </a>
                      {contact.altPhone && (
                        <a href={`tel:${contact.altPhone}`} className={`block text-sm mt-0.5 ${style.text} opacity-80`}>
                          Alt: {contact.altPhone}
                        </a>
                      )}
                      <div className="mt-2 space-y-0.5">
                        {contact.address && (
                          <p className="text-xs text-stone-500 flex items-center gap-1.5">
                            <MapPin className="h-3 w-3 shrink-0" />
                            {contact.address}
                          </p>
                        )}
                        {contact.availability && (
                          <p className="text-xs text-stone-500 flex items-center gap-1.5">
                            <Clock className="h-3 w-3 shrink-0" />
                            {contact.availability}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        <Separator />

        {/* Safety guidelines */}
        <section>
          <div className="flex items-center gap-3 mb-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-stone-900">Travel Safety Guidelines</h2>
              <p className="text-stone-500 text-sm">Follow these guidelines to stay safe during your visit</p>
            </div>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
            <div className="space-y-3">
              {SAFETY_TIPS.map((tip: string, i: number) => (
                <div key={i} className="flex items-start gap-3">
                  <CheckCircle2 className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                  <p className="text-stone-700 text-sm leading-relaxed">{tip}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <Separator />

        {/* Weather */}
        <section>
          <div className="flex items-center gap-3 mb-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100">
              <CloudRain className="h-5 w-5 text-sky-600" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-stone-900">Weather & Preparedness</h2>
              <p className="text-stone-500 text-sm">Naawan has a tropical climate — plan accordingly</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {WEATHER_TIPS.map(({ season, tip }: { season: string; tip: string }) => (
              <div key={season} className="rounded-2xl border border-sky-200 bg-sky-50 p-5">
                <p className="font-bold text-sky-700 text-sm mb-2">{season}</p>
                <p className="text-stone-600 text-sm leading-relaxed">{tip}</p>
              </div>
            ))}
          </div>
        </section>

        <Separator />

        {/* Eco-tourism */}
        <section>
          <div className="flex items-center gap-3 mb-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100">
              <Leaf className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-stone-900">Eco-Tourism Reminders</h2>
              <p className="text-stone-500 text-sm">Help preserve Naawan&apos;s natural heritage for future generations</p>
            </div>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
            <div className="space-y-3">
              {ECO_REMINDERS.map((r: string, i: number) => (
                <div key={i} className="flex items-start gap-3">
                  <Leaf className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                  <p className="text-stone-700 text-sm leading-relaxed">{r}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <Separator />

        {/* Tourism office */}
        <section>
          <div className="flex items-center gap-3 mb-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-100">
              <Info className="h-5 w-5 text-stone-600" />
            </div>
            <h2 className="text-2xl font-bold text-stone-900">Tourism Office</h2>
          </div>
          <div className="rounded-2xl border border-stone-200 bg-white p-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-3">
              <p className="font-semibold text-stone-900">Naawan Tourism Office</p>
              <div className="space-y-2 text-sm text-stone-600">
                <p className="flex items-start gap-2"><MapPin className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />Municipal Hall, Poblacion, Naawan, Misamis Oriental</p>
                <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-emerald-600 shrink-0" /><a href="tel:0918-888-TOUR" className="hover:underline text-emerald-700 font-medium">0918-888-TOUR</a></p>
                <p className="flex items-center gap-2"><Clock className="h-4 w-4 text-emerald-600 shrink-0" />Monday – Friday · 8:00 AM – 5:00 PM</p>
              </div>
            </div>
            <div className="rounded-xl bg-stone-50 border border-stone-100 p-4 text-sm text-stone-600 leading-relaxed">
              For tourism inquiries, event permits, and destination information, visit or call the Naawan Municipal Tourism Office during office hours. For after-hours emergencies, contact the Naawan Police Station.
            </div>
          </div>
        </section>

      </div>
    </div>
  )
}
