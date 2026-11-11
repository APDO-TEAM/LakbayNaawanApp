import type { Metadata } from "next"
import { getUsers, type EstablishmentType } from "@/lib/services/users.service"
import { requireAdmin } from "@/lib/auth/require-admin"
import { PageHeader } from "@/components/shared/page-header"
import { UsersTable } from "./users-table"

export const metadata: Metadata = {
  title: "Accounts Management",
  description: "Manage tourist, manager, and admin accounts.",
}

interface UsersPageProps {
  searchParams: Promise<{
    search?: string
    role?: string
    status?: string
    type?: string
    page?: string
  }>
}

export default async function UsersPage({ searchParams }: UsersPageProps) {
  const session = await requireAdmin()
  const params = await searchParams
  const page = Number(params.page ?? "1")

  const { users, total, totalPages } = await getUsers({
    search: params.search,
    role: (params.role as "ALL" | undefined) ?? "ALL",
    status: (params.status as "ALL" | undefined) ?? "ALL",
    establishmentType: (params.type as EstablishmentType | undefined) ?? "ALL",
    page,
    pageSize: 20,
  })

  return (
    <div>
      <PageHeader
        title="Accounts Management"
        description={`${total} registered account${total !== 1 ? "s" : ""}`}
      />
      <UsersTable
        users={users}
        total={total}
        totalPages={totalPages}
        currentPage={page}
        currentUserId={session.user.id}
      />
    </div>
  )
}
