"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/require-admin"
import { writeAuditLog } from "@/lib/services/audit.service"
import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { saveTaxonomyItem, setTaxonomyActive, type TaxonomyKind } from "@/lib/services/taxonomy.service"

const ENTITY: Record<TaxonomyKind, string> = { category: "Category", amenity: "Amenity", diningTag: "DiningTag" }
const KINDS: TaxonomyKind[] = ["category", "amenity", "diningTag"]

function refresh() {
  // The pages and forms that list these options (#338: changes show everywhere right away)
  for (const p of ["/admin/settings/categories", "/admin/settings/amenities", "/admin/settings/dining-tags", "/register", "/admin/destinations", "/admin/accommodations", "/admin/dining", "/destinations", "/dining", "/accommodations"]) revalidatePath(p, "layout")
}

async function _saveTaxonomyAction(kind: TaxonomyKind, id: string | null, input: { name?: unknown; isActive?: unknown }) {
  const session = await requireAdmin()
  if (!KINDS.includes(kind)) return { success: false as const, error: "Unknown item." }
  const result = await saveTaxonomyItem(kind, id, input)
  if (!result.success) return result
  await writeAuditLog({ userId: session.user.id, action: id ? "UPDATE" : "CREATE", entity: ENTITY[kind], entityId: result.data.id, newValues: { name: result.data.name, slug: result.data.slug } })
  refresh()
  return { success: true as const, data: undefined }
}

async function _setTaxonomyActiveAction(kind: TaxonomyKind, id: string, isActive: boolean) {
  const session = await requireAdmin()
  if (!KINDS.includes(kind)) return { success: false as const, error: "Unknown item." }
  const result = await setTaxonomyActive(kind, id, isActive === true)
  if (!result.success) return result
  await writeAuditLog({ userId: session.user.id, action: "UPDATE", entity: ENTITY[kind], entityId: id, newValues: { isActive: result.data.isActive } })
  refresh()
  return { success: true as const, data: undefined }
}

export const saveTaxonomyAction = friendlyDbErrors(_saveTaxonomyAction)
export const setTaxonomyActiveAction = friendlyDbErrors(_setTaxonomyActiveAction)
