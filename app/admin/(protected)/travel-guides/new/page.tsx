import { redirect } from "next/navigation"

// Outside-Naawan travel guides were removed (Revision Report v3 §4.3).
export default function TravelGuidesRemoved() {
  redirect("/admin")
}
