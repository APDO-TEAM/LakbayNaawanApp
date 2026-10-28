import { redirect } from "next/navigation"

// QR codes now live in each establishment's management page (Revision Report v4 §7)
export default function ManagerQRCodesPage() {
  redirect("/manager/establishments")
}
