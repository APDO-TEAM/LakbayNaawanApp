import { notFound, redirect } from "next/navigation"

// The per-type listing pages were removed (Revision Report v3 §6.1); old links
// open that type's management page.
const TARGETS: Record<string, string> = {
  "tourist-spots": "/manager/spot",
  dining: "/manager/dining",
  accommodations: "/manager/accommodations",
}

export default async function EstablishmentTypeRedirect({ params }: { params: Promise<{ type: string }> }) {
  const target = TARGETS[(await params).type]
  if (!target) notFound()
  redirect(target)
}
