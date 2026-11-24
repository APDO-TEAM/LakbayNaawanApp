import Link from "next/link"
import { redirect } from "next/navigation"
import { Building2, CheckCircle2, Mail, ShieldCheck, User, UserRound, XCircle } from "lucide-react"
import { auth } from "@/lib/auth/auth"
import { prisma } from "@/lib/db/prisma"
import { cn } from "@/lib/utils"
import { PageTitle } from "./account-settings"

const STATUS: Record<string, string> = { ACTIVE: "Active", INACTIVE: "Inactive", BANNED: "Suspended" }

/**
 * My Profile (#299), read-only, for the signed-in Admin or Manager: full name, login email, role and
 * account status; a Manager also sees the establishments assigned to them.
 */
export async function MyProfile({ panel }: { panel: "admin" | "manager" }) {
  const session = await auth()
  if (!session?.user?.id) redirect("/admin/login")
  if (session.user.role !== (panel === "admin" ? "ADMIN" : "MANAGER")) redirect(session.user.role === "ADMIN" ? "/admin/profile" : "/manager/profile")
  const id = session.user.id
  const user = await prisma.user.findUnique({ where: { id }, select: { name: true, email: true, role: true, status: true } })
  if (!user) redirect("/admin/login")
  const establishments = panel === "manager"
    ? (await Promise.all([
        prisma.touristSpot.findMany({ where: { managerId: id }, select: { id: true, name: true, status: true }, orderBy: { name: "asc" } }).then((r) => r.map((e) => ({ ...e, type: "Tourist Spot", href: "/manager/spot" }))),
        prisma.accommodation.findMany({ where: { managerId: id }, select: { id: true, name: true, status: true }, orderBy: { name: "asc" } }).then((r) => r.map((e) => ({ ...e, type: "Accommodation", href: "/manager/accommodations" }))),
        prisma.diningEstablishment.findMany({ where: { managerId: id }, select: { id: true, name: true }, orderBy: { name: "asc" } }).then((r) => r.map((e) => ({ ...e, status: "PUBLISHED", type: "Dining", href: "/manager/dining" }))),
      ])).flat()
    : []
  const role = user.role === "ADMIN" ? "Admin" : "Manager"
  const active = user.status === "ACTIVE"
  return (
    <div className="max-w-3xl space-y-5">
      <PageTitle icon={UserRound} title="My Profile" description="View your account details and assigned information." />
      <section aria-label="Account details" className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center gap-4 border-b border-stone-100 pb-5">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><User className="h-8 w-8" /></span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xl font-bold text-stone-900">{user.name ?? user.email}</p>
            <span className="mt-1 inline-block rounded-full bg-violet-100 px-3 py-0.5 text-sm font-semibold text-violet-700">{user.role === "ADMIN" ? "Administrator" : "Establishment Manager"}</span>
          </div>
          <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold", active ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700")}>
            {active ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}{STATUS[user.status] ?? user.status}
          </span>
        </div>
        <dl className="grid grid-cols-1 divide-y divide-stone-100 sm:grid-cols-2 sm:divide-y-0">
          <Row icon={User} label="Full Name" value={user.name ?? "—"} testId="account-name" />
          <Row icon={ShieldCheck} label="Role" value={role} testId="account-role" />
          <Row icon={Mail} label="Login Email" value={user.email} testId="account-email" />
          <Row icon={CheckCircle2} label="Account Status" value={STATUS[user.status] ?? user.status} testId="account-status" />
        </dl>
      </section>
      {panel === "manager" && (
        <section aria-label="Assigned Establishments" className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="mb-3 flex items-center gap-3 text-lg font-bold text-stone-900">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Building2 className="h-5 w-5" /></span>Assigned Establishments
          </h2>
          {establishments.length === 0 ? <p className="text-sm text-stone-500">No establishments are assigned to you yet.</p> : (
            <ul className="divide-y divide-stone-100">
              {establishments.map((e) => (
                <li key={`${e.type}-${e.id}`} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0"><Link href={e.href} className="block truncate font-semibold text-stone-900 hover:text-emerald-700">{e.name}</Link><p className="text-xs text-stone-500">{e.type}</p></div>
                  <span className="shrink-0 rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-600">{e.status === "PUBLISHED" ? "Published" : e.status === "ARCHIVED" ? "Archived" : "Draft"}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}

function Row({ icon: Icon, label, value, testId }: { icon: React.ComponentType<{ className?: string }>; label: string; value: React.ReactNode; testId: string }) {
  return (
    <div className="flex items-start gap-3 py-3">
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-stone-500" />
      <div className="min-w-0"><dt className="text-sm font-semibold text-stone-900">{label}</dt><dd data-testid={testId} className="break-words text-stone-700">{value}</dd></div>
    </div>
  )
}
