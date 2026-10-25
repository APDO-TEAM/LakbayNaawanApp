import { type NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth/auth"
import { prisma } from "@/lib/db/prisma"
import { establishmentName } from "@/lib/services/visitor-logs.service"
import ExcelJS from "exceljs"
import { writeAuditLog } from "@/lib/services/audit.service"

async function requireExportSession(requestedSpotId?: string) {
  const session = await auth()
  if (!session?.user) return null
  if (session.user.role === "ADMIN") return session
  // Managers can export only their own spot
  if (session.user.role === "MANAGER" && requestedSpotId) {
    const managed = await prisma.touristSpot.findFirst({
      where: { id: requestedSpotId, managerId: session.user.id },
      select: { id: true },
    })
    if (managed) return session
  }
  return null
}

export async function GET(_req: NextRequest) {
  const { searchParams } = _req.nextUrl
  const type = searchParams.get("type") ?? "visitors"
  const format = searchParams.get("format") ?? "excel"
  const dateFrom = searchParams.get("dateFrom")
  const dateTo = searchParams.get("dateTo")
  const spotId = searchParams.get("spotId") ?? undefined

  const session = await requireExportSession(spotId)
  if (!session) return new NextResponse("Unauthorized", { status: 401 })

  const dateFilter =
    dateFrom && dateTo
      ? { gte: new Date(dateFrom), lte: new Date(dateTo + "T23:59:59") }
      : undefined

  const today = new Date().toISOString().split("T")[0]
  const baseFilename = `lakbay-naawan-${type}-${today}`

  if (format === "csv") {
    let csvRows: string[] = []

    if (type === "visitors") {
      const logs = await prisma.visitorLog.findMany({
        where: { ...(spotId ? { spotId } : {}), ...(dateFilter ? { visitedAt: dateFilter } : {}) },
        select: {
          visitorName: true, groupSize: true, maleCount: true, femaleCount: true,
          residence: true, province: true, country: true,
          visitPurpose: true, source: true, visitedAt: true,
          spot: { select: { name: true } },
          accommodation: { select: { name: true } },
        },
        orderBy: { visitedAt: "desc" },
        take: 5000,
      })

      csvRows = [
        "Visitor Name,Group Size,Male,Female,Residence,Province,Country,Purpose,Source,Spot,Date",
        ...logs.map((l: (typeof logs)[number]) =>
          [
            l.visitorName ?? "",
            l.groupSize,
            l.maleCount,
            l.femaleCount,
            l.residence ?? "",
            l.province ?? "",
            l.country ?? "",
            l.visitPurpose ?? "",
            l.source,
            establishmentName(l),
            l.visitedAt.toISOString().split("T")[0],
          ].map((v: string | number) => `"${String(v).replace(/"/g, '""')}"`).join(",")
        ),
      ]
    } else if (type === "feedback") {
      const fb = await prisma.feedback.findMany({
        where: { ...(spotId ? { spotId } : {}), ...(dateFilter ? { createdAt: dateFilter } : {}) },
        select: {
          visitorName: true, rating: true, sentiment: true,
          comment: true, source: true, isReviewed: true, createdAt: true,
          spot: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 5000,
      })

      csvRows = [
        "Visitor Name,Rating,Sentiment,Comment,Source,Reviewed,Spot,Date",
        ...fb.map((f: (typeof fb)[number]) =>
          [
            f.visitorName ?? "",
            f.rating,
            f.sentiment,
            (f.comment ?? "").replace(/\n/g, " "),
            f.source,
            f.isReviewed ? "Yes" : "No",
            f.spot.name,
            f.createdAt.toISOString().split("T")[0],
          ].map((v: string | number) => `"${String(v).replace(/"/g, '""')}"`).join(",")
        ),
      ]
    }

    await writeAuditLog({
      userId: session.user.id,
      action: "CREATE",
      entity: "Export",
      newValues: { type, format: "csv", dateFrom, dateTo },
    })

    return new NextResponse(csvRows.join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${baseFilename}.csv"`,
      },
    })
  }

  // Excel export
  const workbook = new ExcelJS.Workbook()
  workbook.creator = "LakbayNaawan"
  workbook.created = new Date()

  const headerStyle: Partial<ExcelJS.Style> = {
    font: { bold: true, color: { argb: "FFFFFFFF" } },
    fill: { type: "pattern", pattern: "solid", fgColor: { argb: "FF059669" } },
    alignment: { horizontal: "center" },
  }

  if (type === "visitors") {
    const logs = await prisma.visitorLog.findMany({
      where: { ...(spotId ? { spotId } : {}), ...(dateFilter ? { visitedAt: dateFilter } : {}) },
      select: {
        visitorName: true, groupSize: true, maleCount: true, femaleCount: true,
        residence: true, province: true, country: true,
        visitPurpose: true, source: true, visitedAt: true,
        spot: { select: { name: true } },
        accommodation: { select: { name: true } },
      },
      orderBy: { visitedAt: "desc" },
      take: 5000,
    })

    const ws = workbook.addWorksheet("Visitor Logs")
    ws.columns = [
      { header: "Visitor Name", key: "visitorName", width: 22 },
      { header: "Group Size", key: "groupSize", width: 12 },
      { header: "Male", key: "maleCount", width: 8 },
      { header: "Female", key: "femaleCount", width: 8 },
      { header: "Residence", key: "residence", width: 22 },
      { header: "Province", key: "province", width: 18 },
      { header: "Country", key: "country", width: 16 },
      { header: "Purpose", key: "visitPurpose", width: 20 },
      { header: "Source", key: "source", width: 10 },
      { header: "Tourist Spot", key: "spot", width: 25 },
      { header: "Date", key: "date", width: 14 },
    ]

    const headerRow = ws.getRow(1)
    headerRow.eachCell((cell) => { Object.assign(cell, { style: headerStyle }) })

    for (const log of logs) {
      ws.addRow({
        visitorName: log.visitorName ?? "",
        groupSize: log.groupSize,
        maleCount: log.maleCount,
        femaleCount: log.femaleCount,
        residence: log.residence ?? "",
        province: log.province ?? "",
        country: log.country ?? "",
        visitPurpose: log.visitPurpose ?? "",
        source: log.source,
        spot: establishmentName(log),
        date: log.visitedAt.toISOString().split("T")[0],
      })
    }
  } else if (type === "feedback") {
    const fb = await prisma.feedback.findMany({
      where: { ...(spotId ? { spotId } : {}), ...(dateFilter ? { createdAt: dateFilter } : {}) },
      select: {
        visitorName: true, rating: true, sentiment: true,
        comment: true, source: true, isReviewed: true, createdAt: true,
        spot: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 5000,
    })

    const ws = workbook.addWorksheet("Feedback")
    ws.columns = [
      { header: "Visitor Name", key: "visitorName", width: 22 },
      { header: "Rating", key: "rating", width: 8 },
      { header: "Sentiment", key: "sentiment", width: 12 },
      { header: "Comment", key: "comment", width: 40 },
      { header: "Source", key: "source", width: 10 },
      { header: "Reviewed", key: "reviewed", width: 10 },
      { header: "Tourist Spot", key: "spot", width: 25 },
      { header: "Date", key: "date", width: 14 },
    ]

    const headerRow = ws.getRow(1)
    headerRow.eachCell((cell) => { Object.assign(cell, { style: headerStyle }) })

    for (const f of fb) {
      ws.addRow({
        visitorName: f.visitorName ?? "",
        rating: f.rating,
        sentiment: f.sentiment,
        comment: f.comment ?? "",
        source: f.source,
        reviewed: f.isReviewed ? "Yes" : "No",
        spot: f.spot.name,
        date: f.createdAt.toISOString().split("T")[0],
      })
    }
  } else if (type === "dta2m") {
    // DTA2M — the DOT/LGU "Tourism Attraction Visitor Record" monthly report
    // format the Tourism Office actually submits, as opposed to our own
    // generic visitor/feedback exports above. Residence is bucketed into the
    // same four categories the printed form uses (This Municipality / This
    // Province / Other Province / Foreign), using the same
    // foreign-if-country-set-and-not-PH, local-if-no-province rule already
    // used by getDemographicSummary for the admin dashboard's Local/Domestic/
    // Foreign split, so the two don't silently diverge.
    const logs = await prisma.visitorLog.findMany({
      where: { ...(spotId ? { spotId } : {}), ...(dateFilter ? { visitedAt: dateFilter } : {}) },
      select: {
        spotId: true, accommodationId: true, maleCount: true, femaleCount: true, province: true, country: true, visitedAt: true,
        spot: { select: { name: true } },
        accommodation: { select: { name: true } },
      },
    })

    type Bucket = { male: number; female: number }
    type AttractionRow = {
      name: string
      thisMunicipality: Bucket
      thisProvince: Bucket
      otherProvince: Bucket
      foreign: Bucket
    }
    const emptyBucket = (): Bucket => ({ male: 0, female: 0 })
    // The official DTA2M is a per-month record, so a multi-month period
    // (e.g. a quarter) gets one sheet per month plus a period-total sheet,
    // instead of one sheet mislabeled with the first month's name.
    function writeDta2mSheet(sheetName: string, monthYearLabel: string, totalLabel: string, sheetLogs: typeof logs, title = "DTA2M LGU MONTH REPORT") {
      const rowsBySpot = new Map<string, AttractionRow>()

      for (const log of sheetLogs) {
        const isForeign = !!log.country && log.country !== "Philippines" && log.country !== "PH"
        const isThisProvince = !isForeign && !!log.province && log.province.trim().toLowerCase() === "misamis oriental"
        const isOtherProvince = !isForeign && !!log.province && log.province.trim().toLowerCase() !== "misamis oriental"
        const isThisMunicipality = !isForeign && !log.province

        const key = log.spotId ?? log.accommodationId ?? ""
        const row = rowsBySpot.get(key) ?? {
          name: establishmentName(log),
          thisMunicipality: emptyBucket(),
          thisProvince: emptyBucket(),
          otherProvince: emptyBucket(),
          foreign: emptyBucket(),
        }
        const bucket = isForeign ? row.foreign : isThisProvince ? row.thisProvince : isOtherProvince ? row.otherProvince : isThisMunicipality ? row.thisMunicipality : row.thisMunicipality
        bucket.male += log.maleCount
        bucket.female += log.femaleCount
        rowsBySpot.set(key, row)
      }

      const attractionRows = [...rowsBySpot.values()].sort((a, b) => a.name.localeCompare(b.name))

      const ws = workbook.addWorksheet(sheetName)
      ws.properties.defaultColWidth = 11

      const GROUPS: { label: string; key: keyof Omit<AttractionRow, "name"> }[] = [
        { label: "This Municipality", key: "thisMunicipality" },
        { label: "This Province", key: "thisProvince" },
        { label: "Other Province", key: "otherProvince" },
      ]
      // Column layout: A=Name, B=Attraction Code, then 3 cols each for This
      // Municipality / This Province / Other Province (C–K), 3 for Foreign
      // (L–N), 3 for Grand Total (O–Q).
      const LAST_COL = 17 // Q

      function mergeAndSet(row: number, col1: number, col2: number, value: string, bold = true, center = true) {
        ws.mergeCells(row, col1, row, col2)
        const cell = ws.getCell(row, col1)
        cell.value = value
        cell.font = { bold }
        if (center) cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true }
      }

      mergeAndSet(1, 1, LAST_COL, title)
      ws.getRow(1).font = { bold: true, size: 14 }
      mergeAndSet(2, 1, LAST_COL, "Tourism Attraction Visitor Record")
      mergeAndSet(3, 1, LAST_COL, "(This recording form can be used instead of just counting the visitors)", false)
      ws.getRow(3).font = { italic: true, size: 9 }

      ws.getCell(5, 1).value = "Month/Year:"
      ws.getCell(5, 1).font = { bold: true }
      mergeAndSet(5, 2, 6, monthYearLabel, false, false)
      ws.getCell(6, 1).value = "Name of Municipality:"
      ws.getCell(6, 1).font = { bold: true }
      mergeAndSet(6, 2, 6, "Naawan", false, false)

      // 4 physical header rows: row0 (top-level groups) / row1 / row2 / row3
      // (Male/Female/Total). Name and Attraction Code have no sub-grouping, so
      // they're vertically merged across row1–row3 — NOT row0, which is already
      // claimed by the "Visitor Attraction" label — merging a range that
      // overlaps an existing merge throws at runtime.
      function mergeVerticalAndSet(rowStart: number, rowEnd: number, col: number, value: string) {
        ws.mergeCells(rowStart, col, rowEnd, col)
        const cell = ws.getCell(rowStart, col)
        cell.value = value
        cell.font = { bold: true }
        cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true }
      }

      const row0 = 8
      const row1 = row0 + 1
      const row2 = row0 + 2
      const subHeaderRow = row0 + 3

      mergeAndSet(row0, 1, 2, "Visitor Attraction")
      mergeAndSet(row0, 3, 14, "*** Place of Residence")
      ws.mergeCells(row0, 15, row2, LAST_COL)
      ws.getCell(row0, 15).value = "* Grand Total Number of Visitors"
      ws.getCell(row0, 15).font = { bold: true }
      ws.getCell(row0, 15).alignment = { horizontal: "center", vertical: "middle", wrapText: true }

      mergeVerticalAndSet(row1, subHeaderRow, 1, "Name")
      mergeVerticalAndSet(row1, subHeaderRow, 2, "Attraction Code")
      mergeAndSet(row1, 3, 11, "Philippines")
      // 2D block (not mergeVerticalAndSet, which only spans a single column) —
      // this header needs to cover all 3 of its Male/Female/Total sub-columns.
      ws.mergeCells(row1, 12, row2, 14)
      ws.getCell(row1, 12).value = "Foreign Country Residence"
      ws.getCell(row1, 12).font = { bold: true }
      ws.getCell(row1, 12).alignment = { horizontal: "center", vertical: "middle", wrapText: true }

      mergeAndSet(row2, 3, 5, "This Municipality")
      mergeAndSet(row2, 6, 8, "This Province")
      mergeAndSet(row2, 9, 11, "Other Province")

      const headerStartRow = row0
      for (let groupStart = 3; groupStart <= LAST_COL; groupStart += 3) {
        ws.getCell(subHeaderRow, groupStart).value = "Male"
        ws.getCell(subHeaderRow, groupStart + 1).value = "Female"
        ws.getCell(subHeaderRow, groupStart + 2).value = "Total"
      }
      ws.getRow(subHeaderRow).font = { bold: true }
      ws.getRow(subHeaderRow).alignment = { horizontal: "center" }

      for (let r = headerStartRow; r <= subHeaderRow; r++) {
        ws.getRow(r).eachCell({ includeEmpty: true }, (cell) => {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } }
          cell.border = { top: { style: "thin" }, bottom: { style: "thin" }, left: { style: "thin" }, right: { style: "thin" } }
        })
      }

      let dataRow = subHeaderRow + 1
      const grandTotals: Record<string, number> = {}
      for (const row of attractionRows) {
        ws.getCell(dataRow, 1).value = row.name
        let col = 3
        for (const group of GROUPS) {
          const bucket = row[group.key]
          ws.getCell(dataRow, col).value = bucket.male || ""
          ws.getCell(dataRow, col + 1).value = bucket.female || ""
          ws.getCell(dataRow, col + 2).value = bucket.male + bucket.female || ""
          col += 3
        }
        ws.getCell(dataRow, 12).value = row.foreign.male || ""
        ws.getCell(dataRow, 13).value = row.foreign.female || ""
        ws.getCell(dataRow, 14).value = row.foreign.male + row.foreign.female || ""
        const totalMale = row.thisMunicipality.male + row.thisProvince.male + row.otherProvince.male + row.foreign.male
        const totalFemale = row.thisMunicipality.female + row.thisProvince.female + row.otherProvince.female + row.foreign.female
        ws.getCell(dataRow, 15).value = totalMale || ""
        ws.getCell(dataRow, 16).value = totalFemale || ""
        ws.getCell(dataRow, 17).value = totalMale + totalFemale || ""
        ws.getRow(dataRow).eachCell({ includeEmpty: true }, (cell) => {
          cell.border = { top: { style: "thin" }, bottom: { style: "thin" }, left: { style: "thin" }, right: { style: "thin" } }
        })
        for (let c = 3; c <= LAST_COL; c++) {
          grandTotals[c] = (grandTotals[c] ?? 0) + (Number(ws.getCell(dataRow, c).value) || 0)
        }
        dataRow++
      }

      mergeAndSet(dataRow, 1, 2, totalLabel)
      for (let c = 3; c <= LAST_COL; c++) {
        ws.getCell(dataRow, c).value = grandTotals[c] || 0
      }
      ws.getRow(dataRow).eachCell({ includeEmpty: true }, (cell) => {
        cell.font = { bold: true }
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD1FAE5" } }
        cell.border = { top: { style: "thin" }, bottom: { style: "thin" }, left: { style: "thin" }, right: { style: "thin" } }
      })

      mergeAndSet(
        dataRow + 2, 1, LAST_COL,
        "Note: *Total number must be recorded, ** Sex & ***Residence entries are optional. Total number of this month must be reported.",
        false, false
      )
      ws.getRow(dataRow + 2).font = { italic: true, size: 8 }

      ws.getColumn(1).width = 26
      ws.getColumn(2).width = 14
      return { ws, nextRow: dataRow + 4 }
    }

    // Month a log belongs to, in Philippine time (UTC+8, no DST).
    const phMonthKey = (d: Date) => {
      const ph = new Date(d.getTime() + 8 * 60 * 60 * 1000)
      return `${ph.getUTCFullYear()}-${String(ph.getUTCMonth() + 1).padStart(2, "0")}`
    }
    const monthLabel = (year: number, month: number) =>
      new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-PH", { month: "long", year: "numeric", timeZone: "UTC" })

    if (!dateFrom || !dateTo) {
      writeDta2mSheet("DTA2M", "All Time", "Total", logs)
    } else {
      const [fromY, fromM] = dateFrom.split("-").map(Number)
      const [toY, toM] = dateTo.split("-").map(Number)
      const months: { year: number; month: number }[] = []
      for (let y = fromY, m = fromM; y < toY || (y === toY && m <= toM); m === 12 ? (y++, m = 1) : m++) {
        months.push({ year: y, month: m })
      }
      if (months.length <= 1) {
        writeDta2mSheet("DTA2M", monthLabel(fromY, fromM), "Total of this Month", logs)
      } else {
        // The whole period comes FIRST — Excel opens on the first sheet, and
        // with the months first a quarter looked like "April only" (#41).
        const first = months[0]
        const last = months[months.length - 1]
        const monthKeys = months.map(({ year, month }) => `${year}-${String(month).padStart(2, "0")}`)
        const isQuarter = months.length === 3 && first.year === last.year && (first.month - 1) % 3 === 0
        const periodName = isQuarter ? `Q${(first.month + 2) / 3} ${first.year}` : "Period Total"
        const { ws, nextRow } = writeDta2mSheet(
          periodName,
          `${monthLabel(first.year, first.month)} – ${monthLabel(last.year, last.month)}`,
          isQuarter ? "Total for the Quarter" : "Total for the Period",
          logs,
          isQuarter ? "DTA2M LGU QUARTER REPORT" : "DTA2M LGU PERIOD REPORT"
        )

        // Monthly breakdown on the same sheet: attraction × month totals.
        const short = (y: number, m: number) => new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-PH", { month: "short", timeZone: "UTC" })
        const header = ["Monthly Breakdown (total visitors)", ...months.map(({ year, month }) => short(year, month)), "Total"]
        ws.getRow(nextRow).values = header
        ws.getRow(nextRow).font = { bold: true }
        const perSpot = new Map<string, { name: string; counts: number[] }>()
        for (const l of logs) {
          const idx = monthKeys.indexOf(phMonthKey(l.visitedAt))
          if (idx < 0) continue
          const key = l.spotId ?? l.accommodationId ?? ""
          const e = perSpot.get(key) ?? { name: establishmentName(l), counts: months.map(() => 0) }
          e.counts[idx] += l.maleCount + l.femaleCount
          perSpot.set(key, e)
        }
        let r = nextRow + 1
        const colTotals = months.map(() => 0)
        for (const { name, counts } of [...perSpot.values()].sort((a, b) => a.name.localeCompare(b.name))) {
          counts.forEach((c, i) => (colTotals[i] += c))
          ws.getRow(r++).values = [name, ...counts, counts.reduce((a, b) => a + b, 0)]
        }
        ws.getRow(r).values = ["Total", ...colTotals, colTotals.reduce((a, b) => a + b, 0)]
        ws.getRow(r).font = { bold: true }
        for (let row = nextRow; row <= r; row++) {
          ws.getRow(row).eachCell({ includeEmpty: true }, (cell) => {
            cell.border = { top: { style: "thin" }, bottom: { style: "thin" }, left: { style: "thin" }, right: { style: "thin" } }
          })
        }

        for (const { year, month } of months) {
          const key = `${year}-${String(month).padStart(2, "0")}`
          const label = monthLabel(year, month)
          writeDta2mSheet(`DTA2M ${label}`, label, "Total of this Month", logs.filter((l) => phMonthKey(l.visitedAt) === key))
        }
      }
    }
  } else if (type === "report") {
    // Tourism report summary sheet
    const { generateTourismReport } = await import("@/lib/services/reports.service")
    const report = await generateTourismReport({
      type: "CUSTOM",
      dateFrom: dateFrom ?? new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split("T")[0],
      dateTo: dateTo ?? new Date().toISOString().split("T")[0],
      spotId,
    })

    const ws = workbook.addWorksheet("Tourism Report")
    ws.mergeCells("A1:C1")
    ws.getCell("A1").value = "Naawan Tourism Statistical Report"
    ws.getCell("A1").style = { font: { bold: true, size: 14 }, alignment: { horizontal: "center" } }

    ws.addRow(["Period:", report.period])
    ws.addRow(["Generated:", new Date().toLocaleDateString("en-PH")])
    ws.addRow([])

    ws.addRow(["VISITOR SUMMARY"])
    ws.addRow(["Total Groups", report.visitors.groups])
    ws.addRow(["Total Headcount", report.visitors.headcount])
    ws.addRow(["Average Group Size", report.visitors.avgGroupSize])
    ws.addRow(["Male", report.visitors.maleCount])
    ws.addRow(["Female", report.visitors.femaleCount])
    ws.addRow([])

    ws.addRow(["FEEDBACK SUMMARY"])
    ws.addRow(["Total Feedback", report.feedback.total])
    ws.addRow(["Average Rating", report.feedback.avgRating])
    ws.addRow(["Positive", report.feedback.positive])
    ws.addRow(["Neutral", report.feedback.neutral])
    ws.addRow(["Negative", report.feedback.negative])
    ws.addRow([])

    ws.addRow(["DEMOGRAPHICS"])
    ws.addRow(["Local", report.demographics.localHeadcount])
    ws.addRow(["Domestic", report.demographics.domesticHeadcount])
    ws.addRow(["Foreign", report.demographics.foreignHeadcount])
    ws.addRow([])

    ws.addRow(["ITINERARY INSIGHTS"])
    ws.addRow(["Total Itineraries", report.itineraries.total])
    ws.addRow(["Over Budget", report.itineraries.overBudget])
    ws.addRow(["Avg Budget", report.itineraries.avgBudget])
    ws.addRow(["Avg Estimated Cost", report.itineraries.avgEstimatedCost])

    ws.getColumn(1).width = 28
    ws.getColumn(2).width = 22
  }

  await writeAuditLog({
    userId: session.user.id,
    action: "CREATE",
    entity: "Export",
    newValues: { type, format: "excel", dateFrom, dateTo },
  })

  const buffer = await workbook.xlsx.writeBuffer()
  return new NextResponse(buffer as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${baseFilename}.xlsx"`,
    },
  })
}
