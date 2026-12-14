/**
 * Records added by the demo seeders (seeders/demo) have ids starting with "demo". They exist only in
 * the demo database; the live database never has such ids. Their fares, guides and establishment
 * details are sample values, so the admin screens label them as such (#221–#223).
 */
export const SAMPLE_ID_PREFIX = "demo"

export function isSampleRecord(id: string | null | undefined): boolean {
  return !!id && id.startsWith(SAMPLE_ID_PREFIX)
}
