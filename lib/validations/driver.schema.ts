import { z } from "zod"

export const DRIVER_AVAILABILITIES = ["AVAILABLE", "BOOKED", "INACTIVE"] as const

export const DRIVER_AVAILABILITY_LABELS: Record<string, string> = {
  AVAILABLE: "Available",
  BOOKED: "Booked",
  INACTIVE: "Inactive",
}

export const driverSchema = z.object({
  name: z.string().min(2, "Name is required").max(120),
  phone: z.string().max(30).optional().nullable(),
  vehicleType: z.string().min(2, "Vehicle type is required").max(80),
  vehiclePlate: z.string().max(20).optional().nullable(),
  feePerDay: z.number().min(0, "Fee must be 0 or more"),
  availability: z.enum(DRIVER_AVAILABILITIES).default("AVAILABLE"),
  notes: z.string().optional().nullable(),
})

export type DriverInput = z.infer<typeof driverSchema>
