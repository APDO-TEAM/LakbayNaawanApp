import type { Metadata } from "next"
import { Separator } from "@/components/ui/separator"

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "LakbayNaawan privacy policy — how we collect, use, and protect your data.",
}

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-stone-50">
      <div className="bg-stone-900 py-14 sm:py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 text-center">
          <h1 className="text-4xl sm:text-5xl font-bold text-white mb-3">Privacy Policy</h1>
          <p className="text-stone-400 text-sm">Effective Date: January 1, 2025 · Municipality of Naawan Tourism Office</p>
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="bg-white rounded-2xl border border-stone-200 p-6 sm:p-8 space-y-8 text-stone-700 leading-relaxed">

          <section>
            <h2 className="text-lg font-bold text-stone-900 mb-3">1. Information We Collect</h2>
            <p className="text-sm mb-3">When you use LakbayNaawan, we may collect the following types of information:</p>
            <ul className="list-disc list-inside space-y-1 text-sm">
              <li><strong>Account information</strong>: name, email address, and password when you register.</li>
              <li><strong>Visitor log data</strong>: group size, origin city/province, and visit purpose when you check in via QR code.</li>
              <li><strong>Feedback</strong>: star ratings and written comments you submit about destinations.</li>
              <li><strong>Itinerary data</strong>: trip preferences, dates, and generated travel plans.</li>
              <li><strong>Device and usage data</strong>: browser type, approximate location (if permitted), and pages visited.</li>
            </ul>
          </section>

          <Separator />

          <section>
            <h2 className="text-lg font-bold text-stone-900 mb-3">2. QR Code Check-in Disclosure</h2>
            <p className="text-sm">
              When you scan a QR code at a tourist destination, you are prompted to voluntarily submit a visitor log
              including your group size and origin. This data is used exclusively for <strong>tourism analytics and planning</strong>
              by the Naawan Tourism Office. No personally identifying information is required to complete a QR check-in.
              You may leave the visitor name field blank.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-lg font-bold text-stone-900 mb-3">3. How We Use Your Information</h2>
            <ul className="list-disc list-inside space-y-1 text-sm">
              <li>To provide and improve the LakbayNaawan platform.</li>
              <li>To generate tourism statistics and reports for the Naawan Tourism Office.</li>
              <li>To personalize itinerary recommendations.</li>
              <li>To respond to feedback and improve destination quality.</li>
              <li>To send optional notifications (only if you create an account).</li>
            </ul>
          </section>

          <Separator />

          <section>
            <h2 className="text-lg font-bold text-stone-900 mb-3">4. Analytics Disclaimer</h2>
            <p className="text-sm">
              Visitor analytics shown on dashboards are <strong>aggregate and anonymized</strong>. Individual visitor data is
              not publicly displayed. The tourism office uses this data solely for internal planning, tourism
              development, and academic research purposes.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-lg font-bold text-stone-900 mb-3">5. Data Retention</h2>
            <p className="text-sm">
              Visitor log records are retained for up to <strong>5 years</strong> for tourism reporting purposes.
              Account data is retained as long as your account is active. You may request deletion of your personal
              data by contacting the tourism office.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-lg font-bold text-stone-900 mb-3">6. Contact</h2>
            <p className="text-sm">
              For privacy-related concerns, contact the Naawan Tourism Office at{" "}
              <a href="mailto:tourism@naawan.gov.ph" className="text-emerald-700 font-medium hover:underline">
                tourism@naawan.gov.ph
              </a>.
            </p>
          </section>

        </div>
      </div>
    </div>
  )
}
