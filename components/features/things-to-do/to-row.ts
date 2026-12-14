import { offeringName } from "@/lib/services/activity-offerings.service"
import type { ApprovalStatus, ThingToDoRow } from "./thing-to-do-details"

interface OfferingLike {
  id: string
  name: string | null
  photoUrl: string | null
  photoUrls: string[]
  description: string | null
  accessInfo: string | null
  bestTimeToVisit: string | null
  visitorTips: string | null
  whatToBring: string | null
  safetyReminders: string | null
  approvalStatus: string
  rejectionReason: string | null
  createdAt: Date
  activity: { name: string; coverImage: string | null } | null
  createdBy?: { name: string | null; email: string } | null
}

/** Server → client row for both portals; older records' What to Bring + Safety Reminders read as Visitor Tips. */
export function toRow(o: OfferingLike, spotName: string): ThingToDoRow {
  const photos = o.photoUrls.length ? o.photoUrls : [o.photoUrl ?? o.activity?.coverImage].filter((u): u is string => !!u)
  return {
    id: o.id,
    name: offeringName(o),
    photoUrls: photos,
    description: o.description ?? "",
    accessInfo: o.accessInfo,
    bestTimeToVisit: o.bestTimeToVisit,
    visitorTips: o.visitorTips ?? ([o.whatToBring, o.safetyReminders].filter(Boolean).join("\n") || null),
    approvalStatus: o.approvalStatus as ApprovalStatus,
    rejectionReason: o.rejectionReason,
    spotName,
    submittedBy: o.createdBy ? `${o.createdBy.name ?? o.createdBy.email} (Manager)` : null,
    submittedAt: o.createdAt.toISOString(),
  }
}
