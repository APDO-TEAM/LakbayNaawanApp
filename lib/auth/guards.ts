/**
 * Centralized server-side auth guards for LakbayNaawan.
 *
 * Usage:
 *   import { requireAdmin, requireManager, requireAuth, requireRole } from "@/lib/auth/guards"
 *
 * All helpers:
 *   - Are server-only (redirect() works only in RSC / Server Actions).
 *   - Never trust client-supplied role data.
 *   - Redirect to /admin/login when unauthenticated.
 *   - Redirect to /unauthorized when authenticated but wrong role.
 */

import { auth } from "@/lib/auth/auth"
import { redirect } from "next/navigation"
import type { UserRole } from "@/types/user"

// ── Require any authenticated user ────────────────────────────────────────────
export async function requireAuth() {
  const session = await auth()
  if (!session?.user) redirect("/admin/login")
  return session
}

// ── Require a specific set of roles ──────────────────────────────────────────
export async function requireRole(...roles: UserRole[]) {
  const session = await requireAuth()
  const role = session.user.role as UserRole
  if (!roles.includes(role)) redirect("/unauthorized")
  return session
}

// ── Require ADMIN role ────────────────────────────────────────────────────────
export async function requireAdmin() {
  return requireRole("ADMIN")
}

// ── Require ADMIN or MANAGER role ────────────────────────────────────────────
export async function requireManager() {
  return requireRole("ADMIN", "MANAGER")
}

// ── Get current user without redirecting ─────────────────────────────────────
export async function getCurrentUser() {
  const session = await auth()
  return session?.user ?? null
}

// ── Get current user or redirect to login ────────────────────────────────────
export async function getCurrentUserOrRedirect() {
  const session = await requireAuth()
  return session.user
}
