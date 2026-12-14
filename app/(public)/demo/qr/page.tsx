import type { Metadata } from "next"
import Link from "next/link"
import {
  QrCode, Users, Star, BarChart3, Bell, ArrowRight,
  CheckCircle2, Database, Zap, MapPin,
  ClipboardList, TrendingUp, Shield,
} from "lucide-react"
import { prisma } from "@/lib/db/prisma"

type DemoSpot = {
  id: string
  name: string
  slug: string
  coverImage: string | null
  rating: number
  reviewCount: number
  visitCount: number
  category: { name: string; color: string } | null
}

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { QRDemoCard } from "./qr-demo-card"

export const metadata: Metadata = {
  title: "QR System Demo — LakbayNaawan",
  description: "Live demonstration of the LakbayNaawan QR visitor logging and feedback system.",
}

export const dynamic = "force-dynamic"

export default async function QRDemoPage() {
  // Load all published spots for the demo
  const spots = await prisma.touristSpot.findMany({
    where: { status: "PUBLISHED" },
    select: {
      id: true,
      name: true,
      slug: true,
      coverImage: true,
      rating: true,
      reviewCount: true,
      visitCount: true,
      category: { select: { name: true, color: true } },
    },
    orderBy: { visitCount: "desc" },
    take: 8,
  })

  const totalLogs = await prisma.visitorLog.count()
  const qrLogs = await prisma.visitorLog.count({ where: { source: "QR" } })
  const totalFeedback = await prisma.feedback.count()
  const qrFeedback = await prisma.feedback.count({ where: { source: "QR" } })

  return (
    <div className="min-h-screen bg-stone-50">
      {/* Hero */}
      <div className="bg-gradient-to-br from-emerald-950 via-teal-900 to-emerald-900 relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -top-20 -right-20 h-64 w-64 rounded-full bg-emerald-400/10 blur-3xl" />
          <div className="absolute -bottom-20 -left-20 h-64 w-64 rounded-full bg-teal-400/10 blur-3xl" />
        </div>
        <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6 py-12 sm:py-16">
          <Badge className="mb-4 rounded-full border-0 bg-emerald-800 text-emerald-200 text-xs px-3 py-1">
            Thesis Feature Demo
          </Badge>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white mb-4 leading-tight">
            QR Visitor Logging &amp;<br />
            <span className="text-emerald-400">Feedback System</span>
          </h1>
          <p className="text-white/75 text-base sm:text-lg max-w-2xl mb-8 leading-relaxed">
            LakbayNaawan replaces paper logbooks with a QR-based digital system that
            automatically collects visitor data and feedback — feeding real-time analytics
            for the Naawan Tourism Office.
          </p>

          {/* Live stats */}
          <div className="flex flex-wrap gap-4">
            {[
              { label: "Total Visitor Groups", value: totalLogs, icon: Users, color: "text-emerald-400" },
              { label: "Via QR Scan", value: qrLogs, icon: QrCode, color: "text-teal-400" },
              { label: "Total Reviews", value: totalFeedback, icon: Star, color: "text-amber-400" },
              { label: "QR Feedback", value: qrFeedback, icon: BarChart3, color: "text-sky-400" },
            ].map(({ label, value, icon: Icon, color }) => (
              <div key={label} className="rounded-xl border border-white/10 bg-white/5 backdrop-blur-sm px-4 py-3">
                <Icon className={`h-4 w-4 ${color} mb-1`} />
                <p className="text-xl font-bold text-white">{value.toLocaleString()}</p>
                <p className="text-xs text-white/60">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-10 space-y-12">

        {/* How it works */}
        <section>
          <h2 className="text-2xl font-bold text-stone-900 mb-2">How the QR System Works</h2>
          <p className="text-stone-500 mb-6">Two QR codes per destination — placed at entrance and exit.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Visitor Log workflow */}
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600">
                  <ClipboardList className="h-5 w-5 text-white" />
                </div>
                <div>
                  <p className="font-bold text-emerald-900">Visitor Log QR</p>
                  <p className="text-xs text-emerald-600">Place at entrance</p>
                </div>
              </div>
              <div className="space-y-2">
                {[
                  "Tourist scans QR at destination entrance",
                  "Opens /visit/[destination-slug] on phone",
                  "Fills in group size, origin, purpose",
                  "Data saved to VisitorLog table",
                  "visitCount auto-increments",
                  "Manager notified instantly",
                  "Appears in admin/manager analytics",
                ].map((step: string, i: number) => (
                  <div key={i} className="flex items-start gap-2 text-sm text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                    {step}
                  </div>
                ))}
              </div>
            </div>

            {/* Feedback workflow */}
            <div className="rounded-2xl border border-sky-200 bg-sky-50 p-5">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-600">
                  <Star className="h-5 w-5 text-white" />
                </div>
                <div>
                  <p className="font-bold text-sky-900">Feedback QR</p>
                  <p className="text-xs text-sky-600">Place at exit</p>
                </div>
              </div>
              <div className="space-y-2">
                {[
                  "Tourist scans QR at destination exit",
                  "Opens /review/[destination-slug] on phone",
                  "Selects star rating (1–5) + comment",
                  "Sentiment auto-classified (Positive/Neutral/Negative)",
                  "Destination average rating recalculates",
                  "Negative reviews trigger manager notification",
                  "Manager can reply to the review",
                ].map((step: string, i: number) => (
                  <div key={i} className="flex items-start gap-2 text-sm text-sky-800">
                    <CheckCircle2 className="h-4 w-4 text-sky-500 shrink-0 mt-0.5" />
                    {step}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <Separator />

        {/* Analytics impact */}
        <section>
          <h2 className="text-2xl font-bold text-stone-900 mb-2">Analytics Impact</h2>
          <p className="text-stone-500 mb-6">Every QR scan feeds the dashboards automatically.</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { icon: TrendingUp, title: "Visitor Trends", desc: "6-month trend charts in admin dashboard", color: "bg-emerald-100 text-emerald-600" },
              { icon: Users, title: "Demographics", desc: "Gender, origin, and visitor type breakdowns", color: "bg-sky-100 text-sky-600" },
              { icon: Star, title: "Sentiment", desc: "Positive/Neutral/Negative pie chart from ratings", color: "bg-amber-100 text-amber-600" },
              { icon: Zap, title: "Peak Hours", desc: "Busiest hours and days visualized per spot", color: "bg-violet-100 text-violet-600" },
              { icon: Database, title: "Real-time Count", desc: "visitCount updates instantly on each check-in", color: "bg-teal-100 text-teal-600" },
              { icon: Bell, title: "Notifications", desc: "Managers notified on every check-in and negative review", color: "bg-rose-100 text-rose-600" },
              { icon: BarChart3, title: "Reports", desc: "CSV/Excel export for tourism office planning", color: "bg-stone-100 text-stone-600" },
              { icon: Shield, title: "Rate Limited", desc: "Anti-spam: 1 submission per IP per minute", color: "bg-orange-100 text-orange-600" },
            ].map(({ icon: Icon, title, desc, color }) => (
              <div key={title} className="rounded-xl border border-stone-200 bg-white p-4">
                <div className={`flex h-8 w-8 items-center justify-center rounded-lg mb-2 ${color}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <p className="font-semibold text-stone-900 text-sm mb-1">{title}</p>
                <p className="text-xs text-stone-500 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        <Separator />

        {/* Live QR codes */}
        <section>
          <h2 className="text-2xl font-bold text-stone-900 mb-2">Live QR Codes</h2>
          <p className="text-stone-500 mb-6">
            Click any link below to test the full flow. Or scan with a phone to demo on mobile.
          </p>
          {spots.length === 0 ? (
            <div className="text-center py-12 text-stone-400">
              <QrCode className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>No published destinations found. Run seed data first.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {(spots as DemoSpot[]).map((spot: DemoSpot) => (
                <QRDemoCard key={spot.id} spot={spot} />
              ))}
            </div>
          )}
        </section>

        <Separator />

        {/* Demo flow */}
        <section>
          <h2 className="text-2xl font-bold text-stone-900 mb-2">Suggested Live Demo Flow</h2>
          <p className="text-stone-500 mb-5">Run this during defense to show the complete QR cycle.</p>
          <div className="rounded-2xl border border-stone-200 bg-white p-6">
            <ol className="space-y-4">
              {[
                { step: "1", action: "Open admin dashboard", detail: "Show current visitor count for a spot", link: "/admin" },
                { step: "2", action: "Open destination detail", detail: "Show QR section at bottom of page", link: spots[0] ? `/destinations/${spots[0].slug}` : "/destinations" },
                { step: "3", action: "Open Visitor Check-in page", detail: "Scan or click the check-in link", link: spots[0] ? `/visit/${spots[0].slug}` : "#" },
                { step: "4", action: "Submit a visitor log", detail: "Fill group = 5, CDO origin, Leisure purpose", link: null },
                { step: "5", action: "Return to dashboard", detail: "Show visitCount increased + new log in visitors table", link: "/admin/visitors" },
                { step: "6", action: "Open Feedback page", detail: "Rate 1 star to trigger negative feedback notification", link: spots[0] ? `/review/${spots[0].slug}` : "#" },
                { step: "7", action: "Submit 1-star review", detail: "Show notification bell shows new alert", link: null },
                { step: "8", action: "Open manager dashboard", detail: "Show notification, negative count, sentiment chart update", link: "/manager" },
                { step: "9", action: "Reply to review", detail: "Manager leaves a response to the negative review", link: "/manager/feedback" },
                { step: "10", action: "Export report", detail: "Download CSV visitor log — shows QR source column", link: "/manager/reports" },
              ].map(({ step, action, detail, link }: { step: string; action: string; detail: string; link: string | null }) => (
                <li key={step} className="flex items-start gap-4">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">
                    {step}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-stone-900 text-sm">{action}</span>
                      {link && (
                        <Link
                          href={link}
                          className="text-xs text-emerald-600 hover:underline flex items-center gap-0.5"
                          target={link.startsWith("/admin") || link.startsWith("/manager") ? "_blank" : undefined}
                        >
                          Open <ArrowRight className="h-3 w-3" />
                        </Link>
                      )}
                    </div>
                    <p className="text-xs text-stone-500 mt-0.5">{detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Quick links */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Button asChild className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white h-11">
            <Link href="/admin">
              <BarChart3 className="mr-2 h-4 w-4" />
              Admin Dashboard
            </Link>
          </Button>
          <Button asChild variant="outline" className="rounded-xl h-11">
            <Link href="/admin/destinations">
              <QrCode className="mr-2 h-4 w-4" />
              Establishment QR Codes
            </Link>
          </Button>
          <Button asChild variant="outline" className="rounded-xl h-11">
            <Link href="/destinations">
              <MapPin className="mr-2 h-4 w-4" />
              All Destinations
            </Link>
          </Button>
        </div>

        <p className="text-center text-xs text-stone-400 pb-4">
          This page is for thesis defense demonstration only. It is not linked from the main navigation.
        </p>
      </div>
    </div>
  )
}
