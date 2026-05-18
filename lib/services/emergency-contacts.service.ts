import { prisma } from "@/lib/db/prisma"

export async function getEmergencyContacts() {
  return prisma.emergencyContact.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  })
}

export async function createEmergencyContact(data: {
  name: string
  role: string
  phone: string
  altPhone?: string
  address?: string
  availability?: string
  sortOrder?: number
}) {
  return prisma.emergencyContact.create({ data })
}

export async function updateEmergencyContact(
  id: string,
  data: Partial<{
    name: string
    role: string
    phone: string
    altPhone: string
    address: string
    availability: string
    isActive: boolean
    sortOrder: number
  }>
) {
  return prisma.emergencyContact.update({ where: { id }, data })
}

export async function deleteEmergencyContact(id: string) {
  return prisma.emergencyContact.delete({ where: { id } })
}

export async function seedEmergencyContactsIfEmpty() {
  const existing = await prisma.emergencyContact.count()
  if (existing > 0) return

  const contacts = [
    { name: "Naawan Police Station", role: "Police", phone: "0920-911-NAAWAN", address: "Poblacion, Naawan, Misamis Oriental", availability: "24/7", sortOrder: 1 },
    { name: "Naawan Health Center", role: "Medical / Hospital", phone: "0917-555-HLTH", address: "Naawan Municipal Hall Compound", availability: "Mon–Fri 8AM–5PM", sortOrder: 2 },
    { name: "Bureau of Fire Protection – Naawan", role: "Fire Department", phone: "0915-342-FIRE", address: "Poblacion, Naawan", availability: "24/7", sortOrder: 3 },
    { name: "Philippine Coast Guard – CDO Station", role: "Coast Guard", phone: "(088) 856-4518", address: "CDO Port, Misamis Oriental", availability: "24/7", sortOrder: 4 },
    { name: "Naawan Tourism Office", role: "Tourism Office", phone: "0918-888-TOUR", address: "Naawan Municipal Hall, Poblacion", availability: "Mon–Fri 8AM–5PM", sortOrder: 5 },
    { name: "NDRRMC Hotline", role: "Disaster Response", phone: "911", availability: "24/7", sortOrder: 6 },
  ]

  await prisma.emergencyContact.createMany({ data: contacts })
}
