"use client"

import { useRouter, usePathname, useSearchParams } from "next/navigation"
import { useCallback } from "react"
import { Search, ChevronLeft, ChevronRight, MapPin } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { EmptyState } from "@/components/shared/empty-state"
import { getRoleBadgeColor, getStatusBadgeColor } from "@/lib/auth/permissions"
import { formatDate } from "@/lib/utils/format"
import type { UserListItem } from "@/lib/services/users.service"
import type { UserRole, UserStatus } from "@/types/user"
import { Users } from "lucide-react"
import { UserRowActions } from "@/components/features/admin/users/user-row-actions"

interface UsersTableProps {
  users: UserListItem[]
  total: number
  totalPages: number
  currentPage: number
  currentUserId: string
}

export function UsersTable({
  users,
  total,
  totalPages,
  currentPage,
  currentUserId,
}: UsersTableProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const updateParams = useCallback(
    (updates: Record<string, string | undefined>) => {
      const params = new URLSearchParams(searchParams.toString())
      Object.entries(updates).forEach(([key, value]) => {
        if (value === undefined || value === "ALL" || value === "") {
          params.delete(key)
        } else {
          params.set(key, value)
        }
      })
      // Reset to page 1 on filter change
      if (!("page" in updates)) params.delete("page")
      router.push(`${pathname}?${params.toString()}`)
    },
    [router, pathname, searchParams]
  )

  const search = searchParams.get("search") ?? ""
  const role = searchParams.get("role") ?? "ALL"
  const status = searchParams.get("status") ?? "ALL"

  function getInitials(name: string | null, email: string) {
    if (name) {
      return name
        .split(" ")
        .map((n: string) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    }
    return email[0].toUpperCase()
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
          <Input
            placeholder="Search by name or email…"
            className="pl-9"
            defaultValue={search}
            onChange={(e) => updateParams({ search: e.target.value || undefined })}
          />
        </div>

        <Select
          value={role}
          onValueChange={(v) => updateParams({ role: v })}
        >
          <SelectTrigger className="w-full sm:w-36">
            <SelectValue placeholder="Role" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Roles</SelectItem>
            <SelectItem value="ADMIN">Admin</SelectItem>
            <SelectItem value="MANAGER">Manager</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={status}
          onValueChange={(v) => updateParams({ status: v })}
        >
          <SelectTrigger className="w-full sm:w-36">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Statuses</SelectItem>
            <SelectItem value="ACTIVE">Active</SelectItem>
            <SelectItem value="INACTIVE">Inactive</SelectItem>
            <SelectItem value="BANNED">Banned</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden overflow-x-auto">
        {users.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No users found"
            description="No users match your current filters. Try adjusting your search."
            className="py-12"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-stone-50 hover:bg-stone-50">
                <TableHead className="text-stone-600">User</TableHead>
                <TableHead className="text-stone-600">Role</TableHead>
                <TableHead className="text-stone-600">Status</TableHead>
                <TableHead className="text-stone-600 hidden md:table-cell">
                  Assigned Spot
                </TableHead>
                <TableHead className="text-stone-600 hidden lg:table-cell">
                  Joined
                </TableHead>
                <TableHead className="text-right text-stone-600">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user: UserListItem) => (
                <TableRow
                  key={user.id}
                  className="hover:bg-stone-50 transition-colors"
                >
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="h-8 w-8 shrink-0">
                        <AvatarFallback className="bg-stone-100 text-stone-600 text-xs font-semibold">
                          {getInitials(user.name, user.email)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-stone-900 truncate">
                          {user.name ?? "—"}
                        </p>
                        <p className="text-xs text-stone-500 truncate">
                          {user.email}
                        </p>
                      </div>
                    </div>
                  </TableCell>

                  <TableCell>
                    <Badge
                      variant="outline"
                      className={`text-xs rounded-full ${getRoleBadgeColor(user.role as UserRole)}`}
                    >
                      {user.role}
                    </Badge>
                  </TableCell>

                  <TableCell>
                    <Badge
                      variant="outline"
                      className={`text-xs rounded-full ${getStatusBadgeColor(user.status as UserStatus)}`}
                    >
                      {user.status}
                    </Badge>
                  </TableCell>

                  <TableCell className="hidden md:table-cell">
                    {user.managedSpots.length > 0 ? (
                      <div className="flex items-center gap-1.5 text-sm text-stone-600">
                        <MapPin className="h-3.5 w-3.5 text-stone-400 shrink-0" />
                        <span className="truncate max-w-[160px]">
                          {user.managedSpots[0].name}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-stone-400">—</span>
                    )}
                  </TableCell>

                  <TableCell className="hidden lg:table-cell text-sm text-stone-500">
                    {formatDate(user.createdAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <UserRowActions
                      id={user.id}
                      label={user.name ?? user.email}
                      isSelf={user.id === currentUserId}
                      managedSpotNames={user.managedSpots.map((s) => s.name)}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-stone-500">
          <p>
            Showing {Math.min((currentPage - 1) * 20 + 1, total)}–
            {Math.min(currentPage * 20, total)} of {total} users
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="rounded-lg"
              disabled={currentPage <= 1}
              onClick={() =>
                updateParams({ page: String(currentPage - 1) })
              }
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-xs font-medium text-stone-700">
              {currentPage} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              className="rounded-lg"
              disabled={currentPage >= totalPages}
              onClick={() =>
                updateParams({ page: String(currentPage + 1) })
              }
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
