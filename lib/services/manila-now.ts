import { cookies } from "next/headers"
import { manilaParts, type ManilaNow } from "@/lib/utils/manila-time"

/**
 * The Philippine date and time now (#407). Outside production, the e2e tests can set the moment with an
 * "e2e-now" cookie (an ISO date) so same-day rules can be checked at any hour.
 */
export async function manilaNow(): Promise<ManilaNow> {
  let at = new Date()
  if (process.env.NODE_ENV !== "production") {
    try {
      const v = (await cookies()).get("e2e-now")?.value
      if (v && !Number.isNaN(Date.parse(v))) at = new Date(v)
    } catch {
      // Outside a request (scripts): the real time
    }
  }
  return manilaParts(at)
}
