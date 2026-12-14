import type { Metadata } from "next"
import { MapPin, Phone, Mail, Clock, ExternalLink } from "lucide-react"
import { Separator } from "@/components/ui/separator"

export const metadata: Metadata = {
  title: "Contact Us",
  description: "Contact the Naawan Tourism Office for inquiries, information, and assistance.",
}

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-stone-50">
      <div className="bg-emerald-950 py-14 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
          <h1 className="text-4xl sm:text-5xl font-bold text-white mb-3">Contact Us</h1>
          <p className="text-emerald-200/80 text-base sm:text-lg">
            Reach out to the Naawan Tourism Office for inquiries, permits, or assistance.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Office info */}
          <div className="space-y-6">
            <h2 className="text-xl font-bold text-stone-900">Tourism Office</h2>
            <div className="rounded-2xl border border-stone-200 bg-white p-6 space-y-4">
              <div className="flex items-start gap-3 text-stone-700">
                <MapPin className="h-5 w-5 text-emerald-600 mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold">Naawan Municipal Hall</p>
                  <p className="text-sm text-stone-500">Poblacion, Naawan, Misamis Oriental, Philippines</p>
                </div>
              </div>
              <Separator />
              <div className="flex items-center gap-3 text-stone-700">
                <Phone className="h-5 w-5 text-emerald-600 shrink-0" />
                <div>
                  <p className="text-sm text-stone-500">Tourism Hotline</p>
                  <a href="tel:0918-888-TOUR" className="font-semibold text-emerald-700 hover:underline">0918-888-TOUR</a>
                </div>
              </div>
              <div className="flex items-center gap-3 text-stone-700">
                <Mail className="h-5 w-5 text-emerald-600 shrink-0" />
                <div>
                  <p className="text-sm text-stone-500">Email</p>
                  <a href="mailto:tourism@naawan.gov.ph" className="font-semibold text-emerald-700 hover:underline">tourism@naawan.gov.ph</a>
                </div>
              </div>
              <div className="flex items-start gap-3 text-stone-700">
                <Clock className="h-5 w-5 text-emerald-600 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm text-stone-500">Office Hours</p>
                  <p className="font-semibold">Monday – Friday</p>
                  <p className="text-sm text-stone-500">8:00 AM – 5:00 PM (excluding holidays)</p>
                </div>
              </div>
              <Separator />
              <a
                href="https://www.facebook.com/naawantourism"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-sm font-semibold text-blue-600 hover:underline"
              >
                <ExternalLink className="h-4 w-4" />
                Facebook Page
              </a>
            </div>
          </div>

          {/* What to contact for */}
          <div className="space-y-6">
            <h2 className="text-xl font-bold text-stone-900">What can we help with?</h2>
            <div className="space-y-3">
              {[
                { topic: "Destination Information", desc: "Opening hours, fees, directions, and accessibility." },
                { topic: "Tour Permits", desc: "Special permits for organized tour groups." },
                { topic: "Event Coordination", desc: "Tourism-related events and cultural activities." },
                { topic: "Feedback & Suggestions", desc: "Share your experience and help us improve." },
                { topic: "Media & Research", desc: "Data requests, photography permits, academic inquiries." },
                { topic: "Emergency Assistance", desc: "Report incidents or request on-site support during your visit." },
              ].map(({ topic, desc }: { topic: string; desc: string }) => (
                <div key={topic} className="rounded-xl border border-stone-200 bg-white p-4">
                  <p className="font-semibold text-stone-900 text-sm">{topic}</p>
                  <p className="text-xs text-stone-500 mt-0.5">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-10 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
          <strong>For emergencies</strong>, please call the Naawan Police Station directly at <a href="tel:0920-911-NAAWAN" className="font-semibold hover:underline">0920-911-NAAWAN</a> or dial <strong>911</strong>.
          See our <a href="/safety" className="font-semibold underline hover:text-amber-900">Safety page</a> for all emergency contacts.
        </div>
      </div>
    </div>
  )
}
