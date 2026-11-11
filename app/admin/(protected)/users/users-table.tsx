"use client"

import { useRouter, usePathname, useSearchParams } from "next/navigation"
import { useCallback } from "react"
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
import { EmptyState } from "@/components/shared/empty-state"
import { formatDate } from "@/lib/utils/format"
import type { UserListItem } from "@/lib/services/users.service"
import type { UserStatus } from "@/types/user"
import { Users } from "lucide-react"
import { UserRowActions } from "@/components/features/admin/users/user-row-actions"

const STATUS_BADGE: Record<UserStatus, string> = {
  ACTIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  INACTIVE: "bg-stone-50 text-stone-600 border-stone-200",
  BANNED: "bg-red-50 text-red-700 border-red-200",
}

const badge = "text-xs font-medium rounded-full px-2.5 py-0.5 whitespace-nowrap"

function titleCase(value: string) {
  return value.charAt(0) + value.slice(1).toLowerCase()
}

/** A manager's establishments grouped by type, in Tourist Spot → Dining → Accommodation order. */
function establishmentGroups(user: UserListItem) {
  return [
    { type: "Tourist Spot", items: user.managedSpots },
    { type: "Dining", items: user.managedDining },
    { type: "Accommodation", items: user.managedAccommodations },
  ].filter((g) => g.items.length > 0)
}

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
  const type = searchParams.get("type") ?? "ALL"

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <Input
          aria-label="Search"
          placeholder="Search by name or email…"
          className="flex-1 sm:max-w-sm"
          defaultValue={search}
          onChange={(e) => updateParams({ search: e.target.value || undefined })}
        />

        <Select
          value={role}
          onValueChange={(v) => updateParams({ role: v })}
        >
          <SelectTrigger aria-label="Role" className="w-full sm:w-36">
            <SelectValue placeholder="Role" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Roles</SelectItem>
            <SelectItem value="ADMIN">Admin</SelectItem>
            <SelectItem value="MANAGER">Manager</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={type}
          onValueChange={(v) => updateParams({ type: v })}
        >
          <SelectTrigger aria-label="Establishment Type" className="w-full sm:w-56">
            <SelectValue placeholder="Establishment Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Establishment Types</SelectItem>
            <SelectItem value="TOURIST_SPOT">Tourist Spot</SelectItem>
            <SelectItem value="DINING">Dining</SelectItem>
            <SelectItem value="ACCOMMODATION">Accommodation</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={status}
          onValueChange={(v) => updateParams({ status: v })}
        >
          <SelectTrigger aria-label="Status" className="w-full sm:w-40">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Statuses</SelectItem>
            <SelectItem value="ACTIVE">Active</SelectItem>
            <SelectItem value="INACTIVE">Inactive</SelectItem>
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
                <TableHead className="text-stone-600">Establishment Type</TableHead>
                <TableHead className="text-stone-600">Assigned Establishment(s)</TableHead>
                <TableHead className="text-stone-600">Status</TableHead>
                <TableHead className="text-stone-600">Joined</TableHead>
                <TableHead className="text-right text-stone-600">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user: UserListItem) => {
                const groups = establishmentGroups(user)
                const establishments = groups.flatMap((g) => g.items)
                return (
                  <TableRow key={user.id} className="align-top hover:bg-stone-50 transition-colors">
                    <TableCell className="py-3">
                      <p className="text-sm font-medium text-stone-900">{user.name ?? "—"}</p>
                      <p className="text-xs text-stone-500">{user.email}</p>
                    </TableCell>

                    <TableCell className="py-3">
                      <Badge variant="outline" className={`${badge} border-stone-200 text-stone-700`}>
                        {titleCase(user.role)}
                      </Badge>
                    </TableCell>

                    <TableCell className="py-3">
                      {groups.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {groups.map((g) => (
                            <Badge key={g.type} variant="outline" className={`${badge} border-emerald-200 bg-emerald-50 text-emerald-800`}>
                              {g.type}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <span className="text-sm text-stone-400">—</span>
                      )}
                    </TableCell>

                    <TableCell className="py-3 whitespace-normal min-w-44 max-w-64">
                      {establishments.length > 0 ? (
                        <ul className="space-y-0.5 text-sm text-stone-700">
                          {establishments.map((e) => (
                            <li key={e.id}>{e.name}</li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-sm text-stone-400">—</span>
                      )}
                    </TableCell>

                    <TableCell className="py-3">
                      <Badge variant="outline" className={`${badge} ${STATUS_BADGE[user.status]}`}>
                        {titleCase(user.status)}
                      </Badge>
                    </TableCell>

                    <TableCell className="py-3 text-sm text-stone-500 whitespace-nowrap">
                      {formatDate(user.createdAt)}
                    </TableCell>
                    <TableCell className="py-2 text-right">
                      <UserRowActions
                        id={user.id}
                        label={user.name ?? user.email}
                        isSelf={user.id === currentUserId}
                        role={user.role}
                        status={user.status}
                      />
                    </TableCell>
                  </TableRow>
                )
              })}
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
              Previous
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
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
