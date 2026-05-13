import { requireRole } from "@/lib/auth/require-role"

export async function requireManager() {
  return requireRole("ADMIN", "MANAGER")
}
