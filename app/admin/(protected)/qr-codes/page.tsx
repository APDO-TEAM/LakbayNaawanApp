import { redirect } from "next/navigation"

// QR codes now live in each establishment's own page (Revision Report v4 §7)
export default function AdminQRCodesPage() {
  redirect("/admin/destinations")
}
