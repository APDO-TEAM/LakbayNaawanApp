import { type NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth/auth"
import { prisma } from "@/lib/db/prisma"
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
            l.spot.name,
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
        spot: log.spot.name,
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
