import { Prisma } from "@prisma/client"
import { prisma } from "@/lib/db/prisma"
import { slugify } from "@/lib/utils/format"

/**
 * System Configuration reference data (#336–#338): Tourist Spot Categories, Amenities and Dining Tags.
 * The Admin only types a name; the slug is made here (unique), the same name can't be added twice
 * (ignoring case and spacing), and Activate/Deactivate never deletes anything.
 */
export type TaxonomyKind = "category" | "amenity" | "diningTag"
export const TAXONOMY_LABEL: Record<TaxonomyKind, string> = { category: "category", amenity: "amenity", diningTag: "dining tag" }

type Row = { id: string; name: string; slug: string; isActive: boolean }
type Model = {
  findMany(args: { select: { id: true; name: true; slug: true } }): Promise<Pick<Row, "id" | "name" | "slug">[]>
  findUnique(args: { where: { id: string }; select: { id: true; name: true; slug: true; isActive: true } }): Promise<Row | null>
  create(args: { data: { name: string; slug: string; isActive: boolean } }): Promise<Row>
  update(args: { where: { id: string }; data: Partial<Pick<Row, "name" | "slug" | "isActive">> }): Promise<Row>
}
const model = (kind: TaxonomyKind): Model =>
  (kind === "category" ? prisma.category : kind === "amenity" ? prisma.amenity : prisma.diningTag) as unknown as Model

const key = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim()

export type TaxonomyResult = { success: true; data: Row } | { success: false; error: string }

export async function saveTaxonomyItem(kind: TaxonomyKind, id: string | null, input: { name?: unknown; isActive?: unknown }): Promise<TaxonomyResult> {
  const name = typeof input.name === "string" ? input.name.replace(/\s+/g, " ").trim() : ""
  if (name.length < 2) return { success: false, error: "Please enter a name (at least 2 characters)." }
  if (name.length > 60) return { success: false, error: "The name is too long (60 characters at most)." }
  const m = model(kind)
  const all = await m.findMany({ select: { id: true, name: true, slug: true } })
  const others = all.filter((r) => r.id !== id)
  if (others.some((r) => key(r.name) === key(name))) {
    return { success: false, error: `This ${TAXONOMY_LABEL[kind]} already exists. Please use a different name.` }
  }
  const current = id ? await m.findUnique({ where: { id }, select: { id: true, name: true, slug: true, isActive: true } }) : null
  if (id && !current) return { success: false, error: `This ${TAXONOMY_LABEL[kind]} no longer exists.` }
  // Slug: kept on edit (links stay the same) unless it was never set; otherwise made from the name, unique
  let slug = current?.slug || ""
  if (!slug) {
    const base = slugify(name) || "item"
    const taken = new Set(others.map((r) => r.slug))
    slug = base
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`
  }
  try {
    const data = id
      ? await m.update({ where: { id }, data: { name, slug } })
      : await m.create({ data: { name, slug, isActive: input.isActive === false ? false : true } })
    return { success: true, data }
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { success: false, error: `This ${TAXONOMY_LABEL[kind]} already exists. Please use a different name.` }
    }
    throw err
  }
}

export async function setTaxonomyActive(kind: TaxonomyKind, id: string, isActive: boolean): Promise<TaxonomyResult> {
  const m = model(kind)
  if (!(await m.findUnique({ where: { id }, select: { id: true, name: true, slug: true, isActive: true } }))) {
    return { success: false, error: `This ${TAXONOMY_LABEL[kind]} no longer exists.` }
  }
  return { success: true, data: await m.update({ where: { id }, data: { isActive } }) }
}
