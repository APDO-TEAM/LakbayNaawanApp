import { NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"

export const dynamic = "force-dynamic"

export async function GET() {
  const startTime = Date.now()

  let dbStatus: "ok" | "error" = "error"
  let dbLatencyMs: number | null = null

  try {
    const dbStart = Date.now()
    await prisma.$queryRaw`SELECT 1`
    dbLatencyMs = Date.now() - dbStart
    dbStatus = "ok"
  } catch {
    dbStatus = "error"
  }

  const status = dbStatus === "ok" ? "healthy" : "unhealthy"
  const httpStatus = status === "healthy" ? 200 : 503

  return NextResponse.json(
    {
      status,
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version ?? "unknown",
      uptime: process.uptime(),
      latencyMs: Date.now() - startTime,
      checks: {
        database: {
          status: dbStatus,
          latencyMs: dbLatencyMs,
        },
      },
    },
    { status: httpStatus }
  )
}
