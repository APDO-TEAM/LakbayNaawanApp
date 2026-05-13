import type { UserRole, UserStatus } from "@/types/user"

export function isAdmin(role: string): role is "ADMIN" {
  return role === "ADMIN"
}

export function isManager(role: string): role is "MANAGER" {
  return role === "MANAGER"
}

export function isTourist(role: string): role is "TOURIST" {
  return role === "TOURIST"
}

export function canAccessAdmin(role: string): boolean {
  return role === "ADMIN"
}

export function canAccessManager(role: string): boolean {
  return role === "ADMIN" || role === "MANAGER"
}

export function isActiveUser(status: string): boolean {
  return status === "ACTIVE"
}

export function getDefaultRedirectForRole(role: UserRole): string {
  switch (role) {
    case "ADMIN":
      return "/admin"
    case "MANAGER":
      return "/manager"
    default:
      return "/"
  }
}

export function getRoleBadgeColor(role: UserRole): string {
  switch (role) {
    case "ADMIN":
      return "bg-violet-100 text-violet-700 border-violet-200"
    case "MANAGER":
      return "bg-sky-100 text-sky-700 border-sky-200"
    default:
      return "bg-stone-100 text-stone-700 border-stone-200"
  }
}

export function getStatusBadgeColor(status: UserStatus): string {
  switch (status) {
    case "ACTIVE":
      return "bg-emerald-100 text-emerald-700 border-emerald-200"
    case "INACTIVE":
      return "bg-amber-100 text-amber-700 border-amber-200"
    case "BANNED":
      return "bg-red-100 text-red-700 border-red-200"
  }
}
