"use client"

import { useState, useTransition } from "react"
import { useForm, Controller } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { FileBarChart, Download, Printer, Loader2, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { DatePicker } from "@/components/ui/date-picker"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import { SentimentPieChart } from "@/components/features/analytics/sentiment-pie-chart"
import { DestinationBarChart } from "@/components/features/analytics/destination-bar-chart"
import { BudgetStatusChart } from "@/components/features/analytics/budget-status-chart"
import { reportFiltersSchema } from "@/lib/validations/report.schema"
import { manilaToday, REPORT_FIRST_YEAR, reportPeriodError } from "@/lib/utils/report-period"
import { generateReportAction } from "./actions"
import { formatNumber, formatCurrency } from "@/lib/utils/format"

import type { generateTourismReport } from "@/lib/services/reports.service"

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
]


const THEME_LABELS: Record<string, string> = {
  COMPLETE_CIRCUIT: "Complete Circuit",
  NATURE_WATERFALLS: "Nature & Waterfalls",
  MOUNTAIN_ADVENTURE: "Mountain Adventure",
  RELAXATION_WELLNESS: "Relaxation & Wellness",
  FOOD_LOCAL: "Food & Local",
  FAMILY_FRIENDLY: "Family Friendly",
  BUDGET_FRIENDLY: "Budget Friendly",
}

type ReportData = Awaited<ReturnType<typeof generateTourismReport>>
type BudgetStatusItem = ReportData["itineraries"]["byBudgetStatus"][number]
type TopDestination = ReportData["topDestinations"][number]
type TopResidence = ReportData["demographics"]["topResidences"][number]
type ThemeItem = ReportData["itineraries"]["byTheme"][number]

export function ReportGenerator() {
  const [isPending, startTransition] = useTransition()
  const [report, setReport] = useState<ReportData | null>(null)
  const [error, setError] = useState<string | null>(null)

  const now = new Date()
  const thisYear = now.getFullYear()
  const thisMonth = now.getMonth() + 1

  // Every period field gets a real default: the Quarter select used to only
  // *display* Q1 while the form value stayed undefined, so choosing Q1 (no
  // change event) submitted an invalid, empty payload.
  const { watch, handleSubmit, control } = useForm({
    resolver: zodResolver(reportFiltersSchema),
    defaultValues: {
      type: "MONTHLY" as const,
      year: thisYear,
      month: thisMonth,
      quarter: Math.ceil(thisMonth / 3) as 1 | 2 | 3 | 4,
    },
  })

  const reportType = watch("type")
  const dateFrom = watch("dateFrom"), dateTo = watch("dateTo")
  const year = watch("year"), month = watch("month"), quarter = watch("quarter")
  // #365: Monthly, Quarterly and Custom periods are checked as they're picked — a future period or an end
  // before the start blocks the report right away, with the reason. (A Custom range not filled in yet
  // isn't an error until Generate is pressed.)
  const today = manilaToday()
  const todayDate = new Date(`${today}T00:00:00`)
  const thisMonthNow = Number(today.slice(5, 7)), thisYearNow = Number(today.slice(0, 4))
  const rawPeriodError = reportPeriodError({ type: reportType, year: year as number | undefined, month: month as number | undefined, quarter: quarter as number | undefined, dateFrom, dateTo }, today)
  const periodError = reportType === "CUSTOM" && (!dateFrom || !dateTo) ? null : rawPeriodError
  const badRange = !!periodError
  // A period with no records gets a warning instead of a report full of zeros
  const [empty, setEmpty] = useState<string | null>(null)

  function onSubmit(data: unknown) {
    setError(null); setEmpty(null)
    if (rawPeriodError) { setReport(null); setError(rawPeriodError); return }
    startTransition(async () => {
      const result = await generateReportAction(data)
      if (!result.success) {
        setReport(null)
        setError(result.error)
        return
      }
      const r = result.data
      if (r.visitors.groups === 0 && r.feedback.total === 0) {
        setReport(null)
        setEmpty(`No visitor or feedback records were found for ${r.period}. Choose another period.`)
        return
      }
      setReport(r)
    })
  }

  const exportUrl = report
    ? `/api/reports/export?type=report&dateFrom=${report.periodStart}&dateTo=${report.periodEnd}&format=excel`
    : "#"
  const dta2mExportUrl = report
    ? `/api/reports/export?type=dta2m&dateFrom=${report.periodStart}&dateTo=${report.periodEnd}&format=excel`
    : "#"

  return (
    <div className="space-y-6">
      {/* Filter form */}
      <div className="bg-white rounded-2xl border border-stone-200 p-6">
        <h2 className="font-semibold text-stone-900 mb-4">Report Settings</h2>
        <Separator className="mb-4" />

        <form
          onSubmit={handleSubmit(onSubmit as Parameters<typeof handleSubmit>[0], (errs) => {
            const e = errs as Record<string, { message?: string } | undefined>
            setReport(null)
            setError(e.dateTo?.message ?? e.root?.message ?? e[""]?.message ?? "Please complete the report settings.")
          })}
          className="space-y-4"
          noValidate
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Report Type</Label>
              <Controller
                name="type"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MONTHLY">Monthly</SelectItem>
                      <SelectItem value="QUARTERLY">Quarterly</SelectItem>
                      <SelectItem value="CUSTOM">Custom Date Range</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Year</Label>
              <Controller
                name="year"
                control={control}
                render={({ field }) => (
                  <Select value={String(field.value)} onValueChange={(v) => field.onChange(Number(v))}>
                    <SelectTrigger aria-label="Year"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {/* #365: no future years */}
                      {Array.from({ length: thisYearNow - REPORT_FIRST_YEAR + 1 }, (_, i) => thisYearNow - i).map((y) => (
                        <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            {reportType === "MONTHLY" && (
              <div className="space-y-1.5">
                <Label>Month</Label>
                <Controller
                  name="month"
                  control={control}
                  render={({ field }) => (
                    <Select
                      value={String(field.value)}
                      onValueChange={(v) => field.onChange(Number(v))}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {MONTHS.map((m: string, i: number) => (
                          <SelectItem key={i + 1} value={String(i + 1)} disabled={year === thisYearNow && i + 1 > thisMonthNow}>{m}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            )}

            {reportType === "QUARTERLY" && (
              <div className="space-y-1.5">
                <Label>Quarter</Label>
                <Controller
                  name="quarter"
                  control={control}
                  render={({ field }) => (
                    <Select
                      value={String(field.value)}
                      onValueChange={(v) => field.onChange(Number(v) as 1 | 2 | 3 | 4)}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1" disabled={year === thisYearNow && 1 > thisMonthNow}>Q1 (Jan–Mar)</SelectItem>
                        <SelectItem value="2" disabled={year === thisYearNow && 4 > thisMonthNow}>Q2 (Apr–Jun)</SelectItem>
                        <SelectItem value="3" disabled={year === thisYearNow && 7 > thisMonthNow}>Q3 (Jul–Sep)</SelectItem>
                        <SelectItem value="4" disabled={year === thisYearNow && 10 > thisMonthNow}>Q4 (Oct–Dec)</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            )}

            {reportType === "CUSTOM" && (
              <>
                <div className="space-y-1.5">
                  <Label>From Date</Label>
                  <Controller
                    name="dateFrom"
                    control={control}
                    render={({ field }) => (
                      <DatePicker
                        value={field.value ?? undefined}
                        onChange={(v) => field.onChange(v ?? "")}
                        placeholder="Start date"
                        maxDate={dateTo && dateTo < today ? new Date(`${dateTo}T00:00:00`) : todayDate}
                      />
                    )}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>To Date</Label>
                  <Controller
                    name="dateTo"
                    control={control}
                    render={({ field }) => (
                      <DatePicker
                        value={field.value ?? undefined}
                        onChange={(v) => field.onChange(v ?? "")}
                        placeholder="End date"
                        minDate={dateFrom ? new Date(`${dateFrom}T00:00:00`) : undefined}
                        maxDate={todayDate}
                      />
                    )}
                  />
                </div>
              </>
            )}
          </div>

          {periodError && (
            <p role="alert" className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-2 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />{periodError}
            </p>
          )}
          {empty && !periodError && (
            <p role="status" aria-label="No records" className="flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 px-4 py-2 text-sm text-amber-800">
              <AlertCircle className="h-4 w-4 shrink-0" />{empty}
            </p>
          )}
          {error && !badRange && (
            <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-2 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <Button
            type="submit"
            disabled={isPending || badRange}
            className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            {isPending ? (
              <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Generating…</>
            ) : (
              <><FileBarChart className="mr-2 h-4 w-4" />Generate Report</>
            )}
          </Button>
        </form>
      </div>

      {/* Report preview */}
      {report && (
        <div id="report-preview" className="space-y-6">
          {/* Actions */}
          <div className="flex flex-wrap gap-3 print:hidden">
            <Button asChild variant="outline" className="rounded-xl">
              <a href={exportUrl} download>
                <Download className="mr-2 h-4 w-4 text-emerald-600" />
                Export Excel
              </a>
            </Button>
            <Button asChild variant="outline" className="rounded-xl">
              <a href={dta2mExportUrl} download>
                <FileBarChart className="mr-2 h-4 w-4 text-amber-600" />
                Export Tourism Statistics Form (DTA2M)
              </a>
            </Button>
            <Button variant="outline" className="rounded-xl" onClick={() => window.print()}>
              <Printer className="mr-2 h-4 w-4" />
              Print
            </Button>
          </div>

          {/* Report header */}
          <div className="bg-emerald-950 text-white rounded-2xl p-6 print:rounded-none print:p-4">
            <p className="text-emerald-400 text-xs uppercase tracking-wider mb-1">Official Tourism Report</p>
            <h2 className="text-2xl font-bold">{report.title}</h2>
            <p className="text-emerald-300 mt-1">Period: {report.period}</p>
            <p className="text-emerald-400 text-sm mt-0.5">Generated: {new Date(report.generatedAt).toLocaleDateString("en-PH", { dateStyle: "full" })}</p>
          </div>

          {/* Summary stats */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {[
              { label: "Visitor Groups", value: formatNumber(report.visitors.groups) },
              { label: "Total Headcount", value: formatNumber(report.visitors.headcount) },
              { label: "Avg Group Size", value: report.visitors.avgGroupSize.toFixed(1) },
              { label: "Total Feedback", value: formatNumber(report.feedback.total) },
              { label: "Avg Rating", value: report.feedback.avgRating.toFixed(1) + " ★" },
              { label: "Itineraries", value: formatNumber(report.itineraries.total) },
            ].map(({ label, value }: { label: string; value: string }) => (
              <div key={label} className="bg-white rounded-2xl border border-stone-200 p-4 text-center">
                <p className="text-2xl font-bold text-stone-900">{value}</p>
                <p className="text-xs text-stone-500 mt-1">{label}</p>
              </div>
            ))}
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 print:hidden">
            <div className="bg-white rounded-2xl border border-stone-200 p-5">
              <p className="text-sm font-semibold text-stone-900 mb-3">Feedback Sentiment</p>
              <SentimentPieChart
                positive={report.feedback.positive}
                neutral={report.feedback.neutral}
                negative={report.feedback.negative}
              />
            </div>
            <div className="bg-white rounded-2xl border border-stone-200 p-5">
              <p className="text-sm font-semibold text-stone-900 mb-3">Itinerary Budget Status</p>
              <BudgetStatusChart data={report.itineraries.byBudgetStatus.map((s: BudgetStatusItem) => ({ status: s.status, count: s.count }))} />
            </div>
            <div className="bg-white rounded-2xl border border-stone-200 p-5">
              <p className="text-sm font-semibold text-stone-900 mb-3">Top Destinations</p>
              <DestinationBarChart
                data={report.topDestinations.slice(0, 5).map((d: TopDestination) => ({
                  name: d.name,
                  visitCount: d.visitCount,
                  categoryColor: d.categoryColor,
                }))}
              />
            </div>
          </div>

          {/* Demographics table */}
          <div className="bg-white rounded-2xl border border-stone-200 p-6">
            <h3 className="font-semibold text-stone-900 mb-4">Visitor Demographics</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-4">
              {[
                { label: "Male Visitors", value: formatNumber(report.visitors.maleCount) },
                { label: "Female Visitors", value: formatNumber(report.visitors.femaleCount) },
                { label: "Local", value: formatNumber(report.demographics.localHeadcount) },
                { label: "Domestic", value: formatNumber(report.demographics.domesticHeadcount) },
                { label: "Foreign", value: formatNumber(report.demographics.foreignHeadcount) },
              ].map(({ label, value }: { label: string; value: string }) => (
                <div key={label} className="rounded-xl border border-stone-100 bg-stone-50 p-3">
                  <p className="text-lg font-bold text-stone-900">{value}</p>
                  <p className="text-xs text-stone-500">{label}</p>
                </div>
              ))}
            </div>

            {report.demographics.topResidences.length > 0 && (
              <>
                <p className="text-sm font-medium text-stone-700 mb-2">Top Residences</p>
                <div className="space-y-1">
                  {report.demographics.topResidences.slice(0, 5).map((r: TopResidence) => (
                    <div key={r.residence} className="flex items-center justify-between text-sm">
                      <span className="text-stone-700">{r.residence}</span>
                      <span className="font-medium text-stone-900">{formatNumber(r.headcount)} visitors</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Itinerary insights */}
          <div className="bg-white rounded-2xl border border-stone-200 p-6">
            <h3 className="font-semibold text-stone-900 mb-4">Itinerary Insights</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
              {[
                { label: "Total Itineraries", value: formatNumber(report.itineraries.total) },
                { label: "Avg Budget", value: formatCurrency(report.itineraries.avgBudget) },
                { label: "Avg Est. Cost", value: formatCurrency(report.itineraries.avgEstimatedCost) },
                { label: "Over Budget", value: formatNumber(report.itineraries.overBudget) },
              ].map(({ label, value }: { label: string; value: string }) => (
                <div key={label} className="rounded-xl border border-stone-100 bg-stone-50 p-3">
                  <p className="text-lg font-bold text-stone-900">{value}</p>
                  <p className="text-xs text-stone-500">{label}</p>
                </div>
              ))}
            </div>

            {report.itineraries.byTheme.length > 0 && (
              <>
                <p className="text-sm font-medium text-stone-700 mb-2">Theme Distribution</p>
                <div className="flex flex-wrap gap-2">
                  {report.itineraries.byTheme.slice(0, 5).map((t: ThemeItem) => (
                    <Badge key={t.theme} variant="outline" className="rounded-full text-xs">
                      {THEME_LABELS[t.theme] ?? t.theme}: {t.count}
                    </Badge>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
