import { prisma } from "@/lib/db/prisma"
import type { DriverAvailability } from "@prisma/client"

const DRIVER_SELECT = {
  id: true,
  name: true,
  phone: true,
  vehicleType: true,
  vehiclePlate: true,
  feePerDay: true,
  passengerCapacity: true,
  availability: true,
  notes: true,
  createdAt: true,
  updatedAt: true,
} as const

export async function getDrivers(params?: {
  search?: string
  availability?: DriverAvailability | "ALL"
  page?: number
  pageSize?: number
}) {
  const { search, availability, page = 1, pageSize = 20 } = params ?? {}

  const where = {
    ...(search ? { name: { contains: search, mode: "insensitive" as const } } : {}),
    ...(availability && availability !== "ALL" ? { availability } : {}),
  }

  const [drivers, total] = await Promise.all([
    prisma.driver.findMany({
      where,
      select: DRIVER_SELECT,
      orderBy: { name: "asc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.driver.count({ where }),
  ])

  return { drivers, total, totalPages: Math.ceil(total / pageSize) }
}

export async function getAvailableDrivers() {
  return prisma.driver.findMany({
    where: { availability: "AVAILABLE" },
    select: DRIVER_SELECT,
    orderBy: { name: "asc" },
  })
}

export async function getDriverById(id: string) {
  return prisma.driver.findUnique({ where: { id }, select: DRIVER_SELECT })
}

export async function createDriver(data: {
  name: string
  phone?: string | null
  vehicleType: string
  vehiclePlate?: string | null
  feePerDay: number
  availability?: DriverAvailability
  notes?: string | null
}) {
  return prisma.driver.create({ data, select: DRIVER_SELECT })
}

export async function updateDriver(
  id: string,
  data: {
    name?: string
    phone?: string | null
    vehicleType?: string
    vehiclePlate?: string | null
    feePerDay?: number
    availability?: DriverAvailability
    notes?: string | null
  }
) {
  return prisma.driver.update({ where: { id }, data, select: DRIVER_SELECT })
}

export async function setDriverAvailability(id: string, availability: DriverAvailability) {
  return prisma.driver.update({ where: { id }, data: { availability }, select: DRIVER_SELECT })
}

export async function deleteDriver(id: string) {
  return prisma.driver.delete({ where: { id } })
}
