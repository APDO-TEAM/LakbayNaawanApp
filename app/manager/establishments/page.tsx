import type { Metadata } from "next"
import { requireManager } from "@/lib/auth/require-manager"
import { MyEstablishmentsView } from "@/components/features/manager/establishments/my-establishments-view"

export const metadata: Metadata = { title: "My Establishments" }

export default async function MyEstablishmentsPage() {
  const session = await requireManager()
  return <MyEstablishmentsView filter="all" email={session.user.email} />
}
